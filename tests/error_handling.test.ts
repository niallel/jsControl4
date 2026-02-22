import { describe, expect, it } from "vitest";
import {
  BadCredentials,
  BadToken,
  C4Exception,
  InvalidCategory,
  NotFound,
  Unauthorized,
  check_response_for_error,
} from "../src/error_handling.js";

describe("check_response_for_error happy paths", () => {
  it("JSON with no error keys does not throw", () => {
    expect(() => check_response_for_error('{"result":"ok"}')).not.toThrow();
  });

  it("XML with no error keys does not throw", () => {
    expect(() => check_response_for_error("<result>ok</result>")).not.toThrow();
  });
});

describe("C4ErrorResponse format", () => {
  it("raises BadCredentials for matching details", () => {
    const payload = JSON.stringify({
      C4ErrorResponse: {
        code: 401,
        details: "Permission denied Bad credentials",
        message: "Permission denied",
      },
    });

    expect(() => check_response_for_error(payload)).toThrow(BadCredentials);
  });

  it("raises Unauthorized for 401 without matching details", () => {
    const payload = JSON.stringify({
      C4ErrorResponse: { code: 401, details: "", message: "Permission denied" },
    });

    expect(() => check_response_for_error(payload)).toThrow(Unauthorized);
  });

  it("raises NotFound for 404", () => {
    const payload = JSON.stringify({ C4ErrorResponse: { code: 404, message: "Not found" } });

    expect(() => check_response_for_error(payload)).toThrow(NotFound);
  });

  it("falls back to base C4Exception for unknown code", () => {
    const payload = JSON.stringify({ C4ErrorResponse: { code: 999, message: "Unknown" } });

    try {
      check_response_for_error(payload);
      throw new Error("Expected an exception");
    } catch (err) {
      expect(err).toBeInstanceOf(C4Exception);
      expect(err?.constructor).toBe(C4Exception);
    }
  });
});

describe("flat/director formats", () => {
  it("flat 404 raises NotFound", () => {
    expect(() => check_response_for_error('{"code":404,"message":"Account not found"}')).toThrow(
      NotFound,
    );
  });

  it("flat 401 with details raises BadCredentials", () => {
    expect(() =>
      check_response_for_error(
        '{"code":401,"details":"Permission denied Bad credentials","message":"Permission denied"}',
      ),
    ).toThrow(BadCredentials);
  });

  it("director unauthorized + details raises BadToken", () => {
    expect(() =>
      check_response_for_error('{"error":"Unauthorized","details":"Expired or invalid token"}'),
    ).toThrow(BadToken);
  });

  it("director unauthorized without details raises Unauthorized", () => {
    expect(() => check_response_for_error('{"error":"Unauthorized"}')).toThrow(Unauthorized);
  });

  it("director invalid category raises InvalidCategory", () => {
    expect(() => check_response_for_error('{"error":"Invalid category"}')).toThrow(
      InvalidCategory,
    );
  });

  it("director unknown falls back to base C4Exception", () => {
    try {
      check_response_for_error('{"error":"Something else"}');
      throw new Error("Expected an exception");
    } catch (err) {
      expect(err).toBeInstanceOf(C4Exception);
      expect(err?.constructor).toBe(C4Exception);
    }
  });

  it("xml c4error 401 raises Unauthorized", () => {
    const xml =
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      "<C4ErrorResponse><code>401</code><details></details><message>Permission denied</message><subCode>0</subCode></C4ErrorResponse>";

    expect(() => check_response_for_error(xml)).toThrow(Unauthorized);
  });
});

describe("exception hierarchy and message", () => {
  it("matches expected inheritance", () => {
    expect(BadCredentials.prototype).toBeInstanceOf(Unauthorized);
    expect(BadToken.prototype).toBeInstanceOf(Unauthorized);
    expect(Unauthorized.prototype).toBeInstanceOf(C4Exception);
    expect(NotFound.prototype).toBeInstanceOf(C4Exception);
    expect(InvalidCategory.prototype).toBeInstanceOf(C4Exception);
    expect(C4Exception.prototype).toBeInstanceOf(Error);
  });

  it("stores message", () => {
    const exc = new C4Exception("some response text");
    expect(exc.message).toBe("some response text");
  });

  it("preserves response text on raised exception", () => {
    const payload = '{"error":"Invalid category"}';
    try {
      check_response_for_error(payload);
      throw new Error("Expected an exception");
    } catch (err) {
      expect(err).toBeInstanceOf(InvalidCategory);
      expect((err as Error).message).toBe(payload);
    }
  });
});
