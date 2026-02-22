import { describe, expect, it, vi } from "vitest";
import { C4Director } from "../src/director.js";
import { ValueError } from "../src/error_handling.js";

describe("C4Director.get_item_variable_value", () => {
  const makeDirector = () => new C4Director("192.168.1.1", "test-token");

  it("returns integer value", async () => {
    const director = makeDirector();
    director.send_get_request = vi
      .fn()
      .mockResolvedValue('[{"id":100,"varName":"LIGHT_LEVEL","value":75}]');

    await expect(director.get_item_variable_value(100, "LIGHT_LEVEL")).resolves.toBe(75);
  });

  it("returns zero as zero", async () => {
    const director = makeDirector();
    director.send_get_request = vi
      .fn()
      .mockResolvedValue('[{"id":100,"varName":"LIGHT_LEVEL","value":0}]');

    const result = await director.get_item_variable_value(100, "LIGHT_LEVEL");
    expect(result).toBe(0);
    expect(result).not.toBeNull();
  });

  it("returns bool", async () => {
    const director = makeDirector();
    director.send_get_request = vi
      .fn()
      .mockResolvedValue('[{"id":100,"varName":"IS_ON","value":true}]');

    await expect(director.get_item_variable_value(100, "IS_ON")).resolves.toBe(true);
  });

  it("returns string", async () => {
    const director = makeDirector();
    director.send_get_request = vi
      .fn()
      .mockResolvedValue('[{"id":100,"varName":"PARTITION_STATE","value":"ARMED_AWAY"}]');

    await expect(director.get_item_variable_value(100, "PARTITION_STATE")).resolves.toBe(
      "ARMED_AWAY",
    );
  });

  it("returns null", async () => {
    const director = makeDirector();
    director.send_get_request = vi
      .fn()
      .mockResolvedValue('[{"id":100,"varName":"OPTIONAL_VAR","value":null}]');

    await expect(director.get_item_variable_value(100, "OPTIONAL_VAR")).resolves.toBeNull();
  });

  it("raises ValueError on empty list", async () => {
    const director = makeDirector();
    director.send_get_request = vi.fn().mockResolvedValue("[]");

    await expect(director.get_item_variable_value(100, "NONEXISTENT")).rejects.toBeInstanceOf(
      ValueError,
    );
  });

  it("raises ValueError on invalid format", async () => {
    const director = makeDirector();
    director.send_get_request = vi.fn().mockResolvedValue('{"value":1}');

    await expect(director.get_item_variable_value(100, "TEST")).rejects.toBeInstanceOf(
      ValueError,
    );
  });

  it("joins list var names", async () => {
    const director = makeDirector();
    const mock = vi.fn().mockResolvedValue('[{"id":100,"varName":"A","value":1}]');
    director.send_get_request = mock;

    await director.get_item_variable_value(100, ["A", "B"]);

    expect(mock).toHaveBeenCalledWith(expect.stringContaining("varnames=A,B"));
  });

  it("joins tuple-like var names", async () => {
    const director = makeDirector();
    const mock = vi.fn().mockResolvedValue('[{"id":100,"varName":"X","value":42}]');
    director.send_get_request = mock;

    await director.get_item_variable_value(100, ["X", "Y"] as const);

    expect(mock).toHaveBeenCalledWith(expect.stringContaining("varnames=X,Y"));
  });
});

describe("C4Director.get_all_item_variable_value", () => {
  const makeDirector = () => new C4Director("192.168.1.1", "test-token");

  it("normalizes Undefined to null", async () => {
    const director = makeDirector();
    director.send_get_request = vi.fn().mockResolvedValue(
      '[{"id":1,"varName":"HUMIDITY","value":"Undefined"},{"id":2,"varName":"HUMIDITY","value":45},{"id":3,"varName":"HUMIDITY","value":0}]',
    );

    const result = await director.get_all_item_variable_value("HUMIDITY");
    expect(result[0]?.value).toBeNull();
    expect(result[1]?.value).toBe(45);
    expect(result[2]?.value).toBe(0);
  });

  it("raises ValueError on empty list", async () => {
    const director = makeDirector();
    director.send_get_request = vi.fn().mockResolvedValue("[]");

    await expect(director.get_all_item_variable_value("NONEXISTENT")).rejects.toBeInstanceOf(
      ValueError,
    );
  });
});

describe("C4Director.get_all_item_info", () => {
  it("returns parsed list", async () => {
    const director = new C4Director("192.168.1.1", "test-token");
    director.send_get_request = vi.fn().mockResolvedValue('[{"id":1,"name":"Light"}]');

    const result = await director.get_all_item_info();

    expect(Array.isArray(result)).toBe(true);
    expect(result[0]?.id).toBe(1);
  });
});
