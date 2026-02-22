import { C4Entity } from "./entity.js";
import type { C4Director } from "./director.js";
import type { JsonValue } from "./types.js";

/** Control wrapper for Control4 security panel devices. */
export class C4SecurityPanel extends C4Entity {
  /**
   * Computes a legacy arm-state label using the DISARMED/HOME/AWAY variables.
   * @returns Arm state string or `null` when unavailable.
   */
  async get_arm_state(): Promise<string | null> {
    const disarmed = await this.director.get_item_variable_value(this.item_id, "DISARMED_STATE");
    const armed_home = await this.director.get_item_variable_value(this.item_id, "HOME_STATE");
    const armed_away = await this.director.get_item_variable_value(this.item_id, "AWAY_STATE");

    try {
      if (disarmed !== null && Number(disarmed) === 1) {
        return "DISARMED";
      }
      if (armed_home !== null && Number(armed_home) === 1) {
        return "ARMED_HOME";
      }
      if (armed_away !== null && Number(armed_away) === 1) {
        return "ARMED_AWAY";
      }
    } catch {
      // Mirror python behavior: return null on parse/coercion failure.
    }

    return null;
  }

  /** @returns `true` when alarm is active, or `null` when undefined. */
  async get_alarm_state(): Promise<boolean | null> {
    const value = await this.director.get_item_variable_value(this.item_id, "ALARM_STATE");
    return value === null ? null : Boolean(value);
  }

  /** @returns Security panel display text. */
  async get_display_text(): Promise<string | null> {
    return (await this.director.get_item_variable_value(this.item_id, "DISPLAY_TEXT")) as
      | string
      | null;
  }

  /** @returns Current trouble text from the panel. */
  async get_trouble_text(): Promise<string | null> {
    return (await this.director.get_item_variable_value(this.item_id, "TROUBLE_TEXT")) as
      | string
      | null;
  }

  /** @returns Panel partition state string. */
  async get_partition_state(): Promise<string | null> {
    return (await this.director.get_item_variable_value(this.item_id, "PARTITION_STATE")) as
      | string
      | null;
  }

  /** @returns Total delay time in seconds, or `null` when undefined. */
  async get_delay_time_total(): Promise<number | null> {
    const value = await this.director.get_item_variable_value(this.item_id, "DELAY_TIME_TOTAL");
    return value === null ? null : Number(value);
  }

  /** @returns Remaining delay time in seconds, or `null` when undefined. */
  async get_delay_time_remaining(): Promise<number | null> {
    const value = await this.director.get_item_variable_value(this.item_id, "DELAY_TIME_REMAINING");
    return value === null ? null : Number(value);
  }

  /** @returns Number of open zones, or `null` when undefined. */
  async get_open_zone_count(): Promise<number | null> {
    const value = await this.director.get_item_variable_value(this.item_id, "OPEN_ZONE_COUNT");
    return value === null ? null : Number(value);
  }

  /** @returns Alarm type detail string. */
  async get_alarm_type(): Promise<string | null> {
    return (await this.director.get_item_variable_value(this.item_id, "ALARM_TYPE")) as
      | string
      | null;
  }

  /** @returns Armed type detail string. */
  async get_armed_type(): Promise<string | null> {
    return (await this.director.get_item_variable_value(this.item_id, "ARMED_TYPE")) as
      | string
      | null;
  }

  /** @returns Last emergency reason string. */
  async get_last_emergency(): Promise<string | null> {
    return (await this.director.get_item_variable_value(this.item_id, "LAST_EMERGENCY")) as
      | string
      | null;
  }

  /** @returns Last arm failure reason string. */
  async get_last_arm_failure(): Promise<string | null> {
    return (await this.director.get_item_variable_value(this.item_id, "LAST_ARM_FAILED")) as
      | string
      | null;
  }

  /** Arms panel with a user code and mode. */
  async set_arm(usercode: string, mode: string): Promise<void> {
    await this.director.send_post_request(
      `/api/v1/items/${this.item_id}/commands`,
      "PARTITION_ARM",
      { ArmType: mode, UserCode: String(usercode) },
    );
  }

  /** Disarms panel with user code. */
  async set_disarm(usercode: string): Promise<void> {
    await this.director.send_post_request(
      `/api/v1/items/${this.item_id}/commands`,
      "PARTITION_DISARM",
      { UserCode: String(usercode) },
    );
  }

  /**
   * Reads panel capabilities and returns available emergency triggers.
   * @returns List containing zero or more of Fire/Medical/Panic/Police.
   */
  async get_emergency_types(): Promise<string[]> {
    const data = await this.director.get_item_info(this.item_id);

    if (!Array.isArray(data) || data.length === 0) {
      return [];
    }

    const capabilities = (data[0].capabilities ?? {}) as Record<string, JsonValue>;
    const types: string[] = [];

    if (capabilities.has_fire) {
      types.push("Fire");
    }
    if (capabilities.has_medical) {
      types.push("Medical");
    }
    if (capabilities.has_panic) {
      types.push("Panic");
    }
    if (capabilities.has_police) {
      types.push("Police");
    }

    return types;
  }

  /** @returns List of supported arm types exposed by panel capabilities. */
  async get_arm_types(): Promise<string[]> {
    const data = await this.director.get_item_info(this.item_id);

    if (!Array.isArray(data) || data.length === 0) {
      return [];
    }

    const capabilities = (data[0].capabilities ?? {}) as Record<string, JsonValue>;
    const arm_types = capabilities.arm_types;

    if (typeof arm_types !== "string" || arm_types.length === 0) {
      return [];
    }

    return arm_types
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean);
  }

  /** Triggers an emergency type (for example `Fire`). */
  async trigger_emergency(emergency_type: string): Promise<void> {
    await this.director.send_post_request(
      `/api/v1/items/${this.item_id}/commands`,
      "EXECUTE_EMERGENCY",
      { EmergencyType: emergency_type },
    );
  }

  /** Sends one virtual keypad key press. */
  async send_key_press(key: string): Promise<void> {
    await this.director.send_post_request(
      `/api/v1/items/${this.item_id}/commands`,
      "KEY_PRESS",
      { KeyName: String(key) },
    );
  }
}

/** Lightweight wrapper for Control4 contact sensors. */
export class C4ContactSensor {
  /** Director connection used for API requests. */
  director: C4Director;
  /** Numeric Control4 item id. */
  item_id: number;

  /**
   * @param director Director connection instance.
   * @param item_id Contact sensor item id.
   */
  constructor(director: C4Director, item_id: number) {
    this.director = director;
    this.item_id = item_id;
  }

  /** @returns `true` when sensor is triggered, or `null` when undefined. */
  async get_contact_state(): Promise<boolean | null> {
    const value = await this.director.get_item_variable_value(this.item_id, "ContactState");
    return value === null ? null : Boolean(value);
  }
}
