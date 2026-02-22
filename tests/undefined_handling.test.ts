import { describe, expect, it, vi } from "vitest";
import { C4Director } from "../src/director.js";
import { C4Light } from "../src/light.js";
import { C4Blind } from "../src/blind.js";

describe("Undefined variable handling", () => {
  it("get_item_variable_value normalizes Undefined to null", async () => {
    const director = new C4Director("192.168.1.1", "test-token");
    director.send_get_request = vi
      .fn()
      .mockResolvedValue('[{"id":123,"varName":"HUMIDITY","value":"Undefined"}]');

    await expect(director.get_item_variable_value(123, "HUMIDITY")).resolves.toBeNull();
  });

  it("get_all_item_variable_value normalizes Undefined in items", async () => {
    const director = new C4Director("192.168.1.1", "test-token");
    director.send_get_request = vi.fn().mockResolvedValue(
      '[{"id":100,"varName":"HUMIDITY","value":"Undefined"},{"id":100,"varName":"TEMPERATURE_F","value":72.5},{"id":200,"varName":"HUMIDITY","value":45}]',
    );

    const result = await director.get_all_item_variable_value("HUMIDITY,TEMPERATURE_F");

    expect(result[0]?.value).toBeNull();
    expect(result[1]?.value).toBe(72.5);
    expect(result[2]?.value).toBe(45);
  });

  it("light int getter propagates null for Undefined", async () => {
    const director = new C4Director("192.168.1.1", "test-token");
    const light = new C4Light(director, 100);
    director.send_get_request = vi
      .fn()
      .mockResolvedValue('[{"id":100,"varName":"LIGHT_LEVEL","value":"Undefined"}]');

    await expect(light.get_level()).resolves.toBeNull();
  });

  it("blind bool getter propagates null for Undefined", async () => {
    const director = new C4Director("192.168.1.1", "test-token");
    const blind = new C4Blind(director, 200);
    director.send_get_request = vi
      .fn()
      .mockResolvedValue('[{"id":200,"varName":"Fully Open","value":"Undefined"}]');

    await expect(blind.get_fully_open()).resolves.toBeNull();
  });
});
