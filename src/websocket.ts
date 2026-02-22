import { io, type Socket } from "socket.io-client";
import { check_response_for_error } from "./error_handling.js";
import type { FetchLike } from "./types.js";

const NAMESPACE_URI = "/api/v1/items/datatoui";
const PROBE_MESSAGE = "2probe";
const STATUS_ACK_MESSAGE = "2";

/** Callback invoked for updates for a subscribed item id. */
export type ItemCallback = (
  item_id: number,
  message: unknown,
) => Promise<void> | void;
/** Callback invoked when websocket connects or disconnects. */
export type LifecycleCallback = () => Promise<void> | void;

type DatatouiResponse = {
  subscriptionId?: string;
};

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
 * Socket.io client for Control4 real-time updates.
 * Mirrors `pyControl4.websocket.C4Websocket` behavior.
 */
export class C4Websocket {
  /** HTTPS base URL used for subscription-id setup request. */
  base_url: string;
  /** WSS URL used for socket.io transport. */
  wss_url: string;
  /** Optional custom fetch/session transport. */
  session_no_verify_ssl?: FetchLike;
  /** Optional callback invoked on successful connection/reconnection. */
  connect_callback?: LifecycleCallback;
  /** Optional callback invoked when disconnected. */
  disconnect_callback?: LifecycleCallback;

  private _item_callbacks: Map<number, ItemCallback[]>;
  private _sio?: Socket;
  private _subscription_id?: string;
  private _connected = false;

  /**
   * @param ip Director/controller IP address.
   * @param session_no_verify_ssl Optional custom fetch/session transport.
   * @param connect_callback Optional connect callback.
   * @param disconnect_callback Optional disconnect callback.
   */
  constructor(
    ip: string,
    session_no_verify_ssl?: FetchLike,
    connect_callback?: LifecycleCallback,
    disconnect_callback?: LifecycleCallback,
  ) {
    this.base_url = `https://${ip}`;
    this.wss_url = `wss://${ip}`;
    this.session_no_verify_ssl = session_no_verify_ssl;
    this.connect_callback = connect_callback;
    this.disconnect_callback = disconnect_callback;

    this._item_callbacks = new Map<number, ItemCallback[]>();
  }

  /** Read-only snapshot of item callback registrations. */
  get item_callbacks(): ReadonlyMap<number, readonly ItemCallback[]> {
    return new Map(
      [...this._item_callbacks.entries()].map(([key, value]) => [key, [...value]]),
    );
  }

  /**
   * Registers callback for updates for one item id.
   * Duplicate callback references are ignored.
   */
  add_item_callback(item_id: number, callback: ItemCallback): void {
    const callbacks = this._item_callbacks.get(item_id) ?? [];

    if (!callbacks.includes(callback)) {
      callbacks.push(callback);
      this._item_callbacks.set(item_id, callbacks);
    }
  }

  /**
   * Removes callback registrations for an item.
   * If no callback is supplied, all callbacks for the item are removed.
   */
  remove_item_callback(item_id: number, callback?: ItemCallback): void {
    const callbacks = this._item_callbacks.get(item_id);
    if (!callbacks) {
      return;
    }

    if (!callback) {
      this._item_callbacks.delete(item_id);
      return;
    }

    const filtered = callbacks.filter((cb) => cb !== callback);
    if (filtered.length === 0) {
      this._item_callbacks.delete(item_id);
      return;
    }

    this._item_callbacks.set(item_id, filtered);
  }

  /**
   * Opens socket.io connection and starts subscription flow.
   * @param director_bearer_token Director bearer token.
   */
  async sio_connect(director_bearer_token: string): Promise<void> {
    await this.sio_disconnect();

    this._sio = io(this.wss_url, {
      transports: ["websocket"],
      extraHeaders: { JWT: director_bearer_token },
      rejectUnauthorized: false,
      autoConnect: false,
    });

    this._sio.on("connect", async () => {
      if (this.connect_callback) {
        await this.connect_callback();
      }
    });

    this._sio.on("disconnect", async () => {
      this._connected = false;
      this._subscription_id = undefined;
      if (this.disconnect_callback) {
        await this.disconnect_callback();
      }
    });

    this._sio.on("clientId", async (client_id: string) => {
      await this.on_clientId(client_id, director_bearer_token);
    });

    this._sio.onAny(async (event: string, message: unknown) => {
      if (event !== this._subscription_id) {
        return;
      }

      if (
        message !== null &&
        typeof message === "object" &&
        "status" in (message as Record<string, unknown>)
      ) {
        this._sio?.io.engine?.write(STATUS_ACK_MESSAGE);
        return;
      }

      await this._callback(message);
    });

    this._sio.io.on("open", () => {
      this._sio?.io.engine?.write(PROBE_MESSAGE);
    });

    this._sio.connect();
  }

  /** Disconnects the websocket client and clears state. */
  async sio_disconnect(): Promise<void> {
    if (!this._sio) {
      return;
    }

    this._sio.removeAllListeners();
    this._sio.disconnect();
    this._sio = undefined;
    this._connected = false;
    this._subscription_id = undefined;
  }

  /** Returns configured fetch implementation. */
  private get_fetch_impl(): FetchLike {
    return this.session_no_verify_ssl ?? fetch;
  }

  /** Handles `clientId` setup by requesting subscription id and starting subscription. */
  private async on_clientId(
    client_id: string,
    director_bearer_token: string,
  ): Promise<void> {
    this._sio?.io.engine?.write(PROBE_MESSAGE);

    if (this._connected || this._subscription_id) {
      return;
    }

    const params = new URLSearchParams({
      JWT: director_bearer_token,
      SubscriptionClient: client_id,
    });

    const resp = await fetch_with_timeout(
      this.get_fetch_impl(),
      `${this.base_url}${NAMESPACE_URI}?${params.toString()}`,
      { method: "GET" },
    );

    const text = await resp.text();
    check_response_for_error(text);

    const data = JSON.parse(text) as DatatouiResponse;
    if (!data.subscriptionId) {
      throw new Error("Failed to get subscription ID from Control4 Director");
    }

    this._connected = true;
    this._subscription_id = data.subscriptionId;
    this._sio?.emit("startSubscription", this._subscription_id);
  }

  /** Normalizes incoming payload into single-message processing calls. */
  private async _callback(message: unknown): Promise<void> {
    if (
      message !== null &&
      typeof message === "object" &&
      "status" in (message as Record<string, unknown>)
    ) {
      return;
    }

    if (Array.isArray(message)) {
      for (const item of message) {
        await this._process_message(item);
      }
      return;
    }

    await this._process_message(message);
  }

  /** Dispatches one message to callbacks registered for `iddevice`. */
  private async _process_message(message: unknown): Promise<void> {
    if (message === null || typeof message !== "object") {
      return;
    }

    const dict = message as Record<string, unknown>;
    const iddevice = dict.iddevice;

    if (typeof iddevice !== "number") {
      return;
    }

    const callbacks = this._item_callbacks.get(iddevice) ?? [];
    if (callbacks.length === 0) {
      return;
    }

    for (const callback of [...callbacks]) {
      try {
        await callback(iddevice, dict);
      } catch {
        // Keep dispatching remaining callbacks.
      }
    }
  }
}
