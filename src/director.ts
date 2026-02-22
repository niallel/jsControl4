import { ValueError, check_response_for_error } from "./error_handling.js";
import type { FetchLike, JsonValue, VarNameInput } from "./types.js";

/** Converts variable-name input into a comma-separated query string value. */
function normalize_var_name(var_name: VarNameInput): string {
  if (typeof var_name === "string") {
    return var_name;
  }

  if (Array.isArray(var_name)) {
    return var_name.join(",");
  }

  return Array.from(var_name).join(",");
}

/** Executes a fetch call with request timeout support. */
async function fetch_with_timeout(
  fetch_impl: FetchLike,
  input: string,
  init: RequestInit,
  timeout_ms = 10_000,
): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeout_ms);

  try {
    return await fetch_impl(input, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Wrapper for Control4 Director REST APIs.
 * Mirrors the public API exposed by `pyControl4.director.C4Director`.
 */
export class C4Director {
  /** Base URL for local director API calls. */
  base_url: string;
  /** Authorization headers used for requests. */
  headers: Record<string, string>;
  /** Director bearer token. */
  director_bearer_token: string;
  /** Optional custom fetch/session transport. */
  session_no_verify_ssl?: FetchLike;

  /**
   * @param ip Director/controller IP address.
   * @param director_bearer_token Director bearer token.
   * @param session_no_verify_ssl Optional custom fetch/session transport.
   */
  constructor(
    ip: string,
    director_bearer_token: string,
    session_no_verify_ssl?: FetchLike,
  ) {
    this.base_url = `https://${ip}`;
    this.headers = { Authorization: `Bearer ${director_bearer_token}` };
    this.director_bearer_token = director_bearer_token;
    this.session_no_verify_ssl = session_no_verify_ssl;
  }

  /** Returns configured fetch implementation. */
  private get_fetch_impl(): FetchLike {
    return this.session_no_verify_ssl ?? fetch;
  }

  /**
   * Sends authenticated GET request to director API.
   * @param uri Director URI path.
   * @returns Raw response text.
   */
  async send_get_request(uri: string): Promise<string> {
    const resp = await fetch_with_timeout(this.get_fetch_impl(), this.base_url + uri, {
      method: "GET",
      headers: this.headers,
    });

    const text = await resp.text();
    check_response_for_error(text);
    return text;
  }

  /**
   * Sends authenticated POST command to director API.
   * @param uri Director URI path.
   * @param command Control4 command string.
   * @param params Command parameter dictionary.
   * @param is_async Whether to send command asynchronously.
   * @returns Raw response text.
   */
  async send_post_request(
    uri: string,
    command: string,
    params: Record<string, JsonValue>,
    is_async = true,
  ): Promise<string> {
    const data_dict = {
      async: is_async,
      command,
      tParams: params,
    };

    const resp = await fetch_with_timeout(this.get_fetch_impl(), this.base_url + uri, {
      method: "POST",
      headers: {
        ...this.headers,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(data_dict),
    });

    const text = await resp.text();
    check_response_for_error(text);
    return text;
  }

  /** Gets all items for a Control4 category. */
  async get_all_items_by_category(
    category: string,
  ): Promise<Array<Record<string, JsonValue>>> {
    const data = await this.send_get_request(`/api/v1/categories/${category}`);
    return JSON.parse(data) as Array<Record<string, JsonValue>>;
  }

  /** Gets all items on the director. */
  async get_all_item_info(): Promise<Array<Record<string, JsonValue>>> {
    const data = await this.send_get_request("/api/v1/items");
    return JSON.parse(data) as Array<Record<string, JsonValue>>;
  }

  /** Gets one item's information payload. */
  async get_item_info(item_id: number): Promise<Array<Record<string, JsonValue>>> {
    const data = await this.send_get_request(`/api/v1/items/${item_id}`);
    return JSON.parse(data) as Array<Record<string, JsonValue>>;
  }

  /** Gets one item's setup payload. */
  async get_item_setup(item_id: number): Promise<Record<string, JsonValue>> {
    const data = await this.send_post_request(
      `/api/v1/items/${item_id}/commands`,
      "GET_SETUP",
      {},
      false,
    );
    return JSON.parse(data) as Record<string, JsonValue>;
  }

  /** Gets variable descriptors exposed by an item. */
  async get_item_variables(
    item_id: number,
  ): Promise<Array<Record<string, JsonValue>>> {
    const data = await this.send_get_request(`/api/v1/items/${item_id}/variables`);
    return JSON.parse(data) as Array<Record<string, JsonValue>>;
  }

  /**
   * Gets variable value for a specific item.
   * Returns `null` for Control4 `"Undefined"` values.
   */
  async get_item_variable_value(
    item_id: number,
    var_name: VarNameInput,
  ): Promise<JsonValue | null> {
    const encoded_var_name = normalize_var_name(var_name);

    const data = await this.send_get_request(
      `/api/v1/items/${item_id}/variables?varnames=${encoded_var_name}`,
    );

    if (data === "[]") {
      throw new ValueError(
        `Empty response received from Director! The variable ${encoded_var_name} doesn't seem to exist for item ${item_id}.`,
      );
    }

    const parsed = JSON.parse(data) as unknown;
    if (!Array.isArray(parsed) || parsed.length === 0) {
      throw new ValueError(
        `Invalid response format from Director for variable ${encoded_var_name}: ${data}`,
      );
    }

    const value = (parsed[0] as Record<string, JsonValue | "Undefined" | undefined>)
      .value;

    if (value === "Undefined") {
      return null;
    }

    return value ?? null;
  }

  /**
   * Gets variable values for all items exposing the requested var name(s).
   * Normalizes Control4 `"Undefined"` values to `null`.
   */
  async get_all_item_variable_value(
    var_name: VarNameInput,
  ): Promise<Array<Record<string, JsonValue | null>>> {
    const encoded_var_name = normalize_var_name(var_name);

    const data = await this.send_get_request(
      `/api/v1/items/variables?varnames=${encoded_var_name}`,
    );

    if (data === "[]") {
      throw new ValueError(
        `Empty response received from Director! The variable ${encoded_var_name} doesn't seem to exist for any items.`,
      );
    }

    const json_dict = JSON.parse(data) as Array<Record<string, JsonValue | string>>;

    for (const item of json_dict) {
      if (item.value === "Undefined") {
        item.value = null;
      }
    }

    return json_dict as Array<Record<string, JsonValue | null>>;
  }

  /** Gets commands available on an item. */
  async get_item_commands(
    item_id: number,
  ): Promise<Array<Record<string, JsonValue>>> {
    const data = await this.send_get_request(`/api/v1/items/${item_id}/commands`);
    return JSON.parse(data) as Array<Record<string, JsonValue>>;
  }

  /** Gets network payload for an item. */
  async get_item_network(
    item_id: number,
  ): Promise<Array<Record<string, JsonValue>>> {
    const data = await this.send_get_request(`/api/v1/items/${item_id}/network`);
    return JSON.parse(data) as Array<Record<string, JsonValue>>;
  }

  /** Gets binding payload for an item. */
  async get_item_bindings(
    item_id: number,
  ): Promise<Array<Record<string, JsonValue>>> {
    const data = await this.send_get_request(`/api/v1/items/${item_id}/bindings`);
    return JSON.parse(data) as Array<Record<string, JsonValue>>;
  }

  /** Gets UI configuration payload from director agent endpoint. */
  async get_ui_configuration(): Promise<Record<string, JsonValue>> {
    const data = await this.send_get_request("/api/v1/agents/ui_configuration");
    return JSON.parse(data) as Record<string, JsonValue>;
  }
}
