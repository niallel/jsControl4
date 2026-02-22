import { C4Entity } from "./entity.js";
import type { JsonValue } from "./types.js";

/** Media-oriented wrapper for Control4 room items. */
export class C4Room extends C4Entity {
  /** @returns `true` if room is hidden, `false` if visible, or `null` when undefined. */
  async is_room_hidden(): Promise<boolean | null> {
    const value = await this.director.get_item_variable_value(this.item_id, "ROOM_HIDDEN");
    return value === null ? null : Number(value) !== 0;
  }

  /** @returns `true` if room is currently on, or `null` when undefined. */
  async is_on(): Promise<boolean | null> {
    const value = await this.director.get_item_variable_value(this.item_id, "POWER_STATE");
    return value === null ? null : Number(value) !== 0;
  }

  /** Turns room off. */
  async set_room_off(): Promise<void> {
    await this.director.send_post_request(`/api/v1/items/${this.item_id}/commands`, "ROOM_OFF", {});
  }

  /**
   * Sets room source using either audio-only or video+audio command.
   * @param source_id Control4 source device id.
   * @param audio_only When true uses `SELECT_AUDIO_DEVICE`, otherwise `SELECT_VIDEO_DEVICE`.
   */
  async _set_source(source_id: number, audio_only: boolean): Promise<void> {
    await this.director.send_post_request(
      `/api/v1/items/${this.item_id}/commands`,
      audio_only ? "SELECT_AUDIO_DEVICE" : "SELECT_VIDEO_DEVICE",
      { deviceid: source_id },
    );
  }

  /** Sets active audio source. */
  async set_audio_source(source_id: number): Promise<void> {
    await this._set_source(source_id, true);
  }

  /** Sets active video source and matching audio route. */
  async set_video_and_audio_source(source_id: number): Promise<void> {
    await this._set_source(source_id, false);
  }

  /** @returns Current room volume 0-100, or `null` when undefined. */
  async get_volume(): Promise<number | null> {
    const value = await this.director.get_item_variable_value(this.item_id, "CURRENT_VOLUME");
    return value === null ? null : Number(value);
  }

  /** @returns `true` if muted, or `null` when undefined. */
  async is_muted(): Promise<boolean | null> {
    const value = await this.director.get_item_variable_value(this.item_id, "IS_MUTED");
    return value === null ? null : Number(value) !== 0;
  }

  /** Mutes room audio. */
  async set_mute_on(): Promise<void> {
    await this.director.send_post_request(`/api/v1/items/${this.item_id}/commands`, "MUTE_ON", {});
  }

  /** Unmutes room audio. */
  async set_mute_off(): Promise<void> {
    await this.director.send_post_request(`/api/v1/items/${this.item_id}/commands`, "MUTE_OFF", {});
  }

  /** Toggles room mute state. */
  async toggle_mute(): Promise<void> {
    await this.director.send_post_request(`/api/v1/items/${this.item_id}/commands`, "MUTE_TOGGLE", {});
  }

  /** Sets room volume from 0-100. */
  async set_volume(volume: number): Promise<void> {
    await this.director.send_post_request(
      `/api/v1/items/${this.item_id}/commands`,
      "SET_VOLUME_LEVEL",
      { LEVEL: volume },
    );
  }

  /** Sends single volume-up pulse. */
  async set_increment_volume(): Promise<void> {
    await this.director.send_post_request(`/api/v1/items/${this.item_id}/commands`, "PULSE_VOL_UP", {});
  }

  /** Sends single volume-down pulse. */
  async set_decrement_volume(): Promise<void> {
    await this.director.send_post_request(`/api/v1/items/${this.item_id}/commands`, "PULSE_VOL_DOWN", {});
  }

  /** Sends PLAY command. */
  async set_play(): Promise<void> {
    await this.director.send_post_request(`/api/v1/items/${this.item_id}/commands`, "PLAY", {});
  }

  /** Sends PAUSE command. */
  async set_pause(): Promise<void> {
    await this.director.send_post_request(`/api/v1/items/${this.item_id}/commands`, "PAUSE", {});
  }

  /** Sends STOP command. */
  async set_stop(): Promise<void> {
    await this.director.send_post_request(`/api/v1/items/${this.item_id}/commands`, "STOP", {});
  }

  /** @returns Raw JSON dictionary of room audio devices. */
  async get_audio_devices(): Promise<Record<string, JsonValue>> {
    const data = await this.director.send_get_request(
      `/api/v1/locations/rooms/${this.item_id}/audio_devices`,
    );
    return JSON.parse(data) as Record<string, JsonValue>;
  }

  /** @returns Raw JSON dictionary of room video devices. */
  async get_video_devices(): Promise<Record<string, JsonValue>> {
    const data = await this.director.send_get_request(
      `/api/v1/locations/rooms/${this.item_id}/video_devices`,
    );
    return JSON.parse(data) as Record<string, JsonValue>;
  }
}
