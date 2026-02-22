import { check_response_for_error } from "./error_handling.js";
import type { FetchLike, JsonValue } from "./types.js";

/** Control4 account authentication endpoint. */
export const AUTHENTICATION_ENDPOINT =
  "https://apis.control4.com/authentication/v1/rest";

/** Endpoint used to exchange account token for director token. */
export const CONTROLLER_AUTHORIZATION_ENDPOINT =
  "https://apis.control4.com/authentication/v1/rest/authorization";

/** Endpoint used to list controllers for the authenticated account. */
export const GET_CONTROLLERS_ENDPOINT =
  "https://apis.control4.com/account/v3/rest/accounts";

/** Fixed application key used by the upstream pyControl4 flow. */
export const APPLICATION_KEY = "78f6791373d61bea49fdb9fb8897f1f3af193f11";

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
 * Handles Control4 cloud-account authentication and token exchange.
 * Mirrors the `pyControl4.account.C4Account` API.
 */
export class C4Account {
  /** Control4 account username/email. */
  username: string;
  /** Control4 account password. */
  password: string;
  /** Optional custom fetch/session implementation. */
  session?: FetchLike;
  /** Cached account bearer token after `get_account_bearer_token`. */
  account_bearer_token?: string;

  /**
   * @param username Control4 account username.
   * @param password Control4 account password.
   * @param session Optional custom fetch/session transport.
   */
  constructor(username: string, password: string, session?: FetchLike) {
    this.username = username;
    this.password = password;
    this.session = session;
  }

  /** Returns configured fetch implementation. */
  private get_fetch_impl(): FetchLike {
    return this.session ?? fetch;
  }

  /**
   * Sends account authentication request.
   * @returns Raw response text.
   */
  async _send_account_auth_request(): Promise<string> {
    const data_dict = {
      clientInfo: {
        device: {
          deviceName: "pyControl4",
          deviceUUID: "0000000000000000",
          make: "pyControl4",
          model: "pyControl4",
          os: "Android",
          osVersion: "10",
        },
        userInfo: {
          applicationKey: APPLICATION_KEY,
          password: this.password,
          userName: this.username,
        },
      },
    };

    const resp = await fetch_with_timeout(this.get_fetch_impl(), AUTHENTICATION_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data_dict),
    });

    const text = await resp.text();
    check_response_for_error(text);
    return text;
  }

  /**
   * Sends account-authenticated GET request.
   * @param uri Full URI to request.
   * @returns Raw response text.
   */
  async _send_account_get_request(uri: string): Promise<string> {
    if (!this.account_bearer_token) {
      throw new Error(
        "The account bearer token is missing. Is your username/password correct?",
      );
    }

    const resp = await fetch_with_timeout(this.get_fetch_impl(), uri, {
      method: "GET",
      headers: { Authorization: `Bearer ${this.account_bearer_token}` },
    });

    const text = await resp.text();
    check_response_for_error(text);
    return text;
  }

  /**
   * Sends request to obtain a director-scoped bearer token.
   * @param controller_common_name Controller common name.
   * @returns Raw response text.
   */
  async _send_controller_auth_request(controller_common_name: string): Promise<string> {
    if (!this.account_bearer_token) {
      throw new Error(
        "The account bearer token is missing. Is your username/password correct?",
      );
    }

    const data_dict = {
      serviceInfo: {
        commonName: controller_common_name,
        services: "director",
      },
    };

    const resp = await fetch_with_timeout(
      this.get_fetch_impl(),
      CONTROLLER_AUTHORIZATION_ENDPOINT,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.account_bearer_token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data_dict),
      },
    );

    const text = await resp.text();
    check_response_for_error(text);
    return text;
  }

  /**
   * Authenticates account credentials and caches the account bearer token.
   * @returns Account bearer token.
   */
  async get_account_bearer_token(): Promise<string> {
    const data = await this._send_account_auth_request();
    const json_dict = JSON.parse(data) as {
      authToken?: { token?: string };
    };

    const token = json_dict.authToken?.token;
    if (!token) {
      throw new Error(
        `Did not receive an account bearer token. Is your username/password correct?${data}`,
      );
    }

    this.account_bearer_token = token;
    return token;
  }

  /**
   * Gets controllers registered to the authenticated account.
   * @returns Account controller payload.
   */
  async get_account_controllers(): Promise<Record<string, JsonValue>> {
    const data = await this._send_account_get_request(GET_CONTROLLERS_ENDPOINT);
    const json_dict = JSON.parse(data) as { account?: Record<string, JsonValue> };

    if (!json_dict.account) {
      throw new Error(
        `Did not receive account information from the Control4 API. Response: ${data}`,
      );
    }

    return json_dict.account;
  }

  /**
   * Gets details for one controller.
   * @param controller_href Controller `href` value from account API.
   */
  async get_controller_info(controller_href: string): Promise<Record<string, JsonValue>> {
    const data = await this._send_account_get_request(controller_href);
    return JSON.parse(data) as Record<string, JsonValue>;
  }

  /**
   * Gets controller OS version string.
   * @param controller_href Controller `href` value from account API.
   */
  async get_controller_os_version(controller_href: string): Promise<string> {
    const data = await this._send_account_get_request(`${controller_href}/controller`);
    const json_dict = JSON.parse(data) as { osVersion?: string };

    if (!json_dict.osVersion) {
      throw new Error(
        `Did not receive OS version from the Control4 API. Response: ${data}`,
      );
    }

    return json_dict.osVersion;
  }

  /**
   * Exchanges account token for director bearer token.
   * @param controller_common_name Controller common name.
   * @returns Director token and validity duration in seconds.
   */
  async get_director_bearer_token(
    controller_common_name: string,
  ): Promise<{ token: string; validSeconds: number }> {
    const data = await this._send_controller_auth_request(controller_common_name);

    const json_dict = JSON.parse(data) as {
      authToken?: { token?: string; validSeconds?: number };
    };

    const token = json_dict.authToken?.token;
    const validSeconds = json_dict.authToken?.validSeconds;

    if (!token || validSeconds === undefined) {
      throw new Error(
        `Did not receive a director bearer token from the Control4 API. Response: ${data}`,
      );
    }

    return { token, validSeconds };
  }
}
