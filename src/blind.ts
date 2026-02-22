import { C4Entity } from "./entity.js";

/** Control wrapper for Control4 blind devices. */
export class C4Blind extends C4Entity {
  /** @returns Battery level, or `null` when undefined. */
  async get_battery_level(): Promise<number | null> {
    const value = await this.director.get_item_variable_value(this.item_id, "Battery Level");
    return value === null ? null : Number(value);
  }

  /** @returns `true` if moving toward close, or `null` when undefined. */
  async get_closing(): Promise<boolean | null> {
    const value = await this.director.get_item_variable_value(this.item_id, "Closing");
    return value === null ? null : Boolean(value);
  }

  /** @returns `true` if fully closed, or `null` when undefined. */
  async get_fully_closed(): Promise<boolean | null> {
    const value = await this.director.get_item_variable_value(this.item_id, "Fully Closed");
    return value === null ? null : Boolean(value);
  }

  /** @returns `true` if fully open, or `null` when undefined. */
  async get_fully_open(): Promise<boolean | null> {
    const value = await this.director.get_item_variable_value(this.item_id, "Fully Open");
    return value === null ? null : Boolean(value);
  }

  /** @returns Current level 0-100, or `null` when undefined. */
  async get_level(): Promise<number | null> {
    const value = await this.director.get_item_variable_value(this.item_id, "Level");
    return value === null ? null : Number(value);
  }

  /** @returns `true` if open, or `null` when undefined. */
  async get_open(): Promise<boolean | null> {
    const value = await this.director.get_item_variable_value(this.item_id, "Open");
    return value === null ? null : Boolean(value);
  }

  /** @returns `true` if moving toward open, or `null` when undefined. */
  async get_opening(): Promise<boolean | null> {
    const value = await this.director.get_item_variable_value(this.item_id, "Opening");
    return value === null ? null : Boolean(value);
  }

  /** @returns `true` if stopped, or `null` when undefined. */
  async get_stopped(): Promise<boolean | null> {
    const value = await this.director.get_item_variable_value(this.item_id, "Stopped");
    return value === null ? null : Boolean(value);
  }

  /** @returns Target level 0-100, or `null` when undefined. */
  async get_target_level(): Promise<number | null> {
    const value = await this.director.get_item_variable_value(this.item_id, "Target Level");
    return value === null ? null : Number(value);
  }

  /** Opens blind fully. */
  async open(): Promise<void> {
    await this.director.send_post_request(
      `/api/v1/items/${this.item_id}/commands`,
      "SET_LEVEL_TARGET:LEVEL_TARGET_OPEN",
      {},
    );
  }

  /** Closes blind fully. */
  async close(): Promise<void> {
    await this.director.send_post_request(
      `/api/v1/items/${this.item_id}/commands`,
      "SET_LEVEL_TARGET:LEVEL_TARGET_CLOSED",
      {},
    );
  }

  /** Sets desired blind target level (0-100). */
  async set_level_target(level: number): Promise<void> {
    await this.director.send_post_request(
      `/api/v1/items/${this.item_id}/commands`,
      "SET_LEVEL_TARGET",
      { LEVEL_TARGET: level },
    );
  }

  /** Stops blind motion. */
  async stop(): Promise<void> {
    await this.director.send_post_request(`/api/v1/items/${this.item_id}/commands`, "STOP", {});
  }

  /** Toggles blind open/closed state. */
  async toggle(): Promise<void> {
    await this.director.send_post_request(`/api/v1/items/${this.item_id}/commands`, "TOGGLE", {});
  }
}
