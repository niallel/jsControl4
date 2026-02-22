import { XMLParser } from "fast-xml-parser";

/** Base error thrown for Control4 API responses. */
export class C4Exception extends Error {
  /** Raw response text returned by the server. */
  message: string;

  /** @param message Raw server response text. */
  constructor(message: string) {
    super(message);
    this.message = message;
    this.name = "C4Exception";
  }
}

/** Error for HTTP/Control4 not-found responses. */
export class NotFound extends C4Exception {
  constructor(message: string) {
    super(message);
    this.name = "NotFound";
  }
}

/** Error for unauthorized responses. */
export class Unauthorized extends C4Exception {
  constructor(message: string) {
    super(message);
    this.name = "Unauthorized";
  }
}

/** Unauthorized subtype for bad username/password credentials. */
export class BadCredentials extends Unauthorized {
  constructor(message: string) {
    super(message);
    this.name = "BadCredentials";
  }
}

/** Unauthorized subtype for invalid or expired director bearer token. */
export class BadToken extends Unauthorized {
  constructor(message: string) {
    super(message);
    this.name = "BadToken";
  }
}

/** Error for invalid category values on director category endpoints. */
export class InvalidCategory extends C4Exception {
  constructor(message: string) {
    super(message);
    this.name = "InvalidCategory";
  }
}

/** Error used for Python parity when a value is missing or malformed. */
export class ValueError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ValueError";
  }
}

type ErrorInfo = {
  details?: unknown;
  code?: unknown;
  error?: unknown;
};

const ERROR_CODES: Record<string, new (message: string) => C4Exception> = {
  "401": Unauthorized,
  "404": NotFound,
};

const ERROR_DETAILS: Record<string, new (message: string) => C4Exception> = {
  "Permission denied Bad credentials": BadCredentials,
};

const DIRECTOR_ERRORS: Record<string, new (message: string) => C4Exception> = {
  Unauthorized,
  "Invalid category": InvalidCategory,
};

const DIRECTOR_ERROR_DETAILS: Record<string, new (message: string) => C4Exception> = {
  "Expired or invalid token": BadToken,
};

/** Detects whether a response payload is JSON or XML. */
function check_response_format(response_text: string): "XML" | "JSON" {
  return response_text.trimStart().startsWith("<") ? "XML" : "JSON";
}

/** Extracts known Control4 error fields from a parsed response object. */
function extract_error_info(dictionary: Record<string, unknown>): ErrorInfo | null {
  if ("C4ErrorResponse" in dictionary) {
    const c4 = (dictionary.C4ErrorResponse ?? {}) as Record<string, unknown>;
    return { details: c4.details, code: c4.code };
  }

  if ("code" in dictionary) {
    return { details: dictionary.details, code: dictionary.code };
  }

  if ("error" in dictionary) {
    return { details: dictionary.details, error: dictionary.error };
  }

  return null;
}

/** Raises the most specific mapped exception for parsed error fields. */
function raise_error(error_info: ErrorInfo, response_text: string): never {
  const details =
    typeof error_info.details === "string" ? error_info.details : undefined;

  if (details && details in ERROR_DETAILS) {
    throw new ERROR_DETAILS[details](response_text);
  }

  if (details && details in DIRECTOR_ERROR_DETAILS) {
    throw new DIRECTOR_ERROR_DETAILS[details](response_text);
  }

  if (error_info.code !== undefined && error_info.code !== null) {
    const code = String(error_info.code);
    const ErrorClass = ERROR_CODES[code] ?? C4Exception;
    throw new ErrorClass(response_text);
  }

  if (error_info.error !== undefined && error_info.error !== null) {
    const error = String(error_info.error);
    const ErrorClass = DIRECTOR_ERRORS[error] ?? C4Exception;
    throw new ErrorClass(response_text);
  }

  throw new C4Exception(response_text);
}

/**
 * Parses Control4 response text and throws when it contains known error payloads.
 * @param response_text JSON or XML response body.
 */
export function check_response_for_error(response_text: string): void {
  const format = check_response_format(response_text);

  let dictionary: Record<string, unknown>;
  if (format === "JSON") {
    dictionary = JSON.parse(response_text) as Record<string, unknown>;
  } else {
    const parser = new XMLParser({ ignoreAttributes: false, parseTagValue: true });
    dictionary = parser.parse(response_text) as Record<string, unknown>;
  }

  const error_info = extract_error_info(dictionary);
  if (error_info) {
    raise_error(error_info, response_text);
  }
}
