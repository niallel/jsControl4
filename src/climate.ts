import { C4Entity } from "./entity.js";

/** Splits comma-separated mode strings into arrays. */
function split_modes(value: string | null): string[] | null {
  if (value === null) {
    return null;
  }

  return value
    .split(",")
    .map((mode) => mode.trim())
    .filter(Boolean);
}

/** Control wrapper for Control4 climate devices. */
export class C4Climate extends C4Entity {
  /** @returns HVAC runtime state string, or `null` when undefined. */
  async get_hvac_state(): Promise<string | null> {
    return (await this.director.get_item_variable_value(this.item_id, "HVAC_STATE")) as string | null;
  }

  /** @returns Fan runtime state string, or `null` when undefined. */
  async get_fan_state(): Promise<string | null> {
    return (await this.director.get_item_variable_value(this.item_id, "FAN_STATE")) as string | null;
  }

  /** @returns Active HVAC mode, or `null` when undefined. */
  async get_hvac_mode(): Promise<string | null> {
    return (await this.director.get_item_variable_value(this.item_id, "HVAC_MODE")) as string | null;
  }

  /** @returns Supported HVAC modes, or `null` when undefined. */
  async get_hvac_modes(): Promise<string[] | null> {
    return split_modes(
      (await this.director.get_item_variable_value(this.item_id, "HVAC_MODES_LIST")) as
        | string
        | null,
    );
  }

  /** @returns Active fan mode, or `null` when undefined. */
  async get_fan_mode(): Promise<string | null> {
    return (await this.director.get_item_variable_value(this.item_id, "FAN_MODE")) as string | null;
  }

  /** @returns Supported fan modes, or `null` when undefined. */
  async get_fan_modes(): Promise<string[] | null> {
    return split_modes(
      (await this.director.get_item_variable_value(this.item_id, "FAN_MODES_LIST")) as
        | string
        | null,
    );
  }

  /** @returns Hold mode, or `null` when undefined. */
  async get_hold_mode(): Promise<string | null> {
    return (await this.director.get_item_variable_value(this.item_id, "HOLD_MODE")) as string | null;
  }

  /** @returns Supported hold modes, or `null` when undefined. */
  async get_hold_modes(): Promise<string[] | null> {
    return split_modes(
      (await this.director.get_item_variable_value(this.item_id, "HOLD_MODES_LIST")) as
        | string
        | null,
    );
  }

  /** @returns Cool setpoint in Fahrenheit, or `null` when undefined. */
  async get_cool_setpoint_f(): Promise<number | null> {
    const value = await this.director.get_item_variable_value(this.item_id, "COOL_SETPOINT_F");
    return value === null ? null : Number(value);
  }

  /** @returns Cool setpoint in Celsius, or `null` when undefined. */
  async get_cool_setpoint_c(): Promise<number | null> {
    const value = await this.director.get_item_variable_value(this.item_id, "COOL_SETPOINT_C");
    return value === null ? null : Number(value);
  }

  /** @returns Heat setpoint in Fahrenheit, or `null` when undefined. */
  async get_heat_setpoint_f(): Promise<number | null> {
    const value = await this.director.get_item_variable_value(this.item_id, "HEAT_SETPOINT_F");
    return value === null ? null : Number(value);
  }

  /** @returns Heat setpoint in Celsius, or `null` when undefined. */
  async get_heat_setpoint_c(): Promise<number | null> {
    const value = await this.director.get_item_variable_value(this.item_id, "HEAT_SETPOINT_C");
    return value === null ? null : Number(value);
  }

  /** @returns Humidity value, or `null` when undefined. */
  async get_humidity(): Promise<number | null> {
    const value = await this.director.get_item_variable_value(this.item_id, "HUMIDITY");
    return value === null ? null : Number(value);
  }

  /** @returns Current temperature in Fahrenheit, or `null` when undefined. */
  async get_current_temperature_f(): Promise<number | null> {
    const value = await this.director.get_item_variable_value(this.item_id, "TEMPERATURE_F");
    return value === null ? null : Number(value);
  }

  /** @returns Current temperature in Celsius, or `null` when undefined. */
  async get_current_temperature_c(): Promise<number | null> {
    const value = await this.director.get_item_variable_value(this.item_id, "TEMPERATURE_C");
    return value === null ? null : Number(value);
  }

  /** Sets cooling setpoint in Fahrenheit. */
  async set_cool_setpoint_f(temp: number): Promise<void> {
    await this.director.send_post_request(
      `/api/v1/items/${this.item_id}/commands`,
      "SET_SETPOINT_COOL",
      { FAHRENHEIT: temp },
    );
  }

  /** Sets cooling setpoint in Celsius. */
  async set_cool_setpoint_c(temp: number): Promise<void> {
    await this.director.send_post_request(
      `/api/v1/items/${this.item_id}/commands`,
      "SET_SETPOINT_COOL",
      { CELSIUS: temp },
    );
  }

  /** Sets heating setpoint in Fahrenheit. */
  async set_heat_setpoint_f(temp: number): Promise<void> {
    await this.director.send_post_request(
      `/api/v1/items/${this.item_id}/commands`,
      "SET_SETPOINT_HEAT",
      { FAHRENHEIT: temp },
    );
  }

  /** Sets heating setpoint in Celsius. */
  async set_heat_setpoint_c(temp: number): Promise<void> {
    await this.director.send_post_request(
      `/api/v1/items/${this.item_id}/commands`,
      "SET_SETPOINT_HEAT",
      { CELSIUS: temp },
    );
  }

  /** Sets HVAC operating mode (for example heat/cool/auto). */
  async set_hvac_mode(mode: string): Promise<void> {
    await this.director.send_post_request(
      `/api/v1/items/${this.item_id}/commands`,
      "SET_MODE_HVAC",
      { MODE: mode },
    );
  }

  /** Sets fan mode (for example auto/on). */
  async set_fan_mode(mode: string): Promise<void> {
    await this.director.send_post_request(
      `/api/v1/items/${this.item_id}/commands`,
      "SET_MODE_FAN",
      { MODE: mode },
    );
  }

  /** Applies named preset on the thermostat. */
  async set_preset(preset: string): Promise<void> {
    await this.director.send_post_request(
      `/api/v1/items/${this.item_id}/commands`,
      "SET_PRESET",
      { NAME: preset },
    );
  }

  /** Sets hold mode. */
  async set_hold_mode(mode: string): Promise<void> {
    await this.director.send_post_request(
      `/api/v1/items/${this.item_id}/commands`,
      "SET_MODE_HOLD",
      { MODE: mode },
    );
  }
}
