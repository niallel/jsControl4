import { C4Entity } from "./entity.js";

/** Control wrapper for Control4 relay devices (for example, locks). */
export class C4Relay extends C4Entity {
  /** @returns Relay state as an integer, or `null` when undefined. */
  async get_relay_state(): Promise<number | null> {
    const value = await this.director.get_item_variable_value(this.item_id, "RelayState");
    return value === null ? null : Number(value);
  }

  /** @returns Relay verification state, or `null` when undefined. */
  async get_relay_state_verified(): Promise<boolean | null> {
    const value = await this.director.get_item_variable_value(this.item_id, "StateVerified");
    return value === null ? null : Boolean(value);
  }

  /** Sends `OPEN` command to the relay. */
  async open(): Promise<void> {
    await this.director.send_post_request(`/api/v1/items/${this.item_id}/commands`, "OPEN", {});
  }

  /** Sends `CLOSE` command to the relay. */
  async close(): Promise<void> {
    await this.director.send_post_request(`/api/v1/items/${this.item_id}/commands`, "CLOSE", {});
  }

  /** Sends `TOGGLE` command to the relay. */
  async toggle(): Promise<void> {
    await this.director.send_post_request(`/api/v1/items/${this.item_id}/commands`, "TOGGLE", {});
  }
}
