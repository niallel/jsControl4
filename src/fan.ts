import { C4Entity } from "./entity.js";

/** Control wrapper for Control4 fan devices. */
export class C4Fan extends C4Entity {
  /** @returns Power state, or `null` when undefined. */
  async get_state(): Promise<boolean | null> {
    const value = await this.director.get_item_variable_value(this.item_id, "IS_ON");
    return value === null ? null : Boolean(value);
  }

  /** @returns Current speed from 0-4, or `null` when undefined. */
  async get_speed(): Promise<number | null> {
    const value = await this.director.get_item_variable_value(this.item_id, "CURRENT_SPEED");
    return value === null ? null : Number(value);
  }

  /** Sets fan speed. Expected Control4 range is 0-4. */
  async set_speed(speed: number): Promise<void> {
    await this.director.send_post_request(
      `/api/v1/items/${this.item_id}/commands`,
      "SET_SPEED",
      { SPEED: speed },
    );
  }

  /** Sets preset fan speed used by the controller. */
  async set_preset(preset: number): Promise<void> {
    await this.director.send_post_request(
      `/api/v1/items/${this.item_id}/commands`,
      "DESIGNATE_PRESET",
      { PRESET: preset },
    );
  }
}
