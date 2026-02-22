/** JSON-serializable value type used across Control4 payloads. */
export type JsonValue =
  | string
  | number
  | boolean
  | null
  | { [key: string]: JsonValue }
  | JsonValue[];

/**
 * Fetch-compatible function signature. This allows callers to inject a custom
 * transport/session implementation.
 */
export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

/** Accepted input formats for one or more Control4 variable names. */
export type VarNameInput = string | string[] | Set<string> | readonly string[];
