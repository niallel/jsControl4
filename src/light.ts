import { C4Entity } from "./entity.js";

/** Control wrapper for Control4 light devices. */
export class C4Light extends C4Entity {
  /** @returns Light level from 0-100, or `null` when undefined. */
  async get_level(): Promise<number | null> {
    const value = await this.director.get_item_variable_value(this.item_id, "LIGHT_LEVEL");
    return value === null ? null : Number(value);
  }

  /** @returns `true` when on, `false` when off, or `null` when undefined. */
  async get_state(): Promise<boolean | null> {
    const value = await this.director.get_item_variable_value(this.item_id, "LIGHT_STATE");
    return value === null ? null : Boolean(value);
  }

  /** Sets the light level (or switch on/off state for non-dimmers). */
  async set_level(level: number): Promise<void> {
    await this.director.send_post_request(
      `/api/v1/items/${this.item_id}/commands`,
      "SET_LEVEL",
      { LEVEL: level },
    );
  }

  /** Ramps to a target level over a duration in milliseconds. */
  async ramp_to_level(level: number, time: number): Promise<void> {
    await this.director.send_post_request(
      `/api/v1/items/${this.item_id}/commands`,
      "RAMP_TO_LEVEL",
      { LEVEL: level, TIME: time },
    );
  }

  /**
   * Sets target color in CIE xy coordinates.
   * @param x X coordinate.
   * @param y Y coordinate.
   * @param rate Optional transition rate.
   */
  async set_color_xy(x: number, y: number, rate?: number): Promise<void> {
    const params: Record<string, number> = {
      LIGHT_COLOR_TARGET_X: Number(x),
      LIGHT_COLOR_TARGET_Y: Number(y),
      LIGHT_COLOR_TARGET_MODE: 0,
    };

    if (rate !== undefined) {
      params.RATE = Number(rate);
    }

    await this.director.send_post_request(
      `/api/v1/items/${this.item_id}/commands`,
      "SET_COLOR_TARGET",
      params,
    );
  }

  /**
   * Sets target color temperature in Kelvin.
   * @param kelvin Color temperature.
   * @param rate Optional transition rate.
   */
  async set_color_temperature(kelvin: number, rate?: number): Promise<void> {
    const params: Record<string, number> = {
      LIGHT_COLOR_TARGET_COLOR_CORRELATED_TEMPERATURE: Number(kelvin),
      LIGHT_COLOR_TARGET_MODE: 1,
    };

    if (rate !== undefined) {
      params.RATE = Number(rate);
    }

    await this.director.send_post_request(
      `/api/v1/items/${this.item_id}/commands`,
      "SET_COLOR_TARGET",
      params,
    );
  }
}
