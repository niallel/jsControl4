import dgram from "node:dgram";

const DEFAULT_TIMEOUT_MS = 5000;
const DEFAULT_MULTICAST_HOST = "239.255.255.250";
const DEFAULT_PORT = 1900;

const M_SEARCH_PACKET = [
  "M-SEARCH * HTTP/1.1",
  `HOST: ${DEFAULT_MULTICAST_HOST}:${DEFAULT_PORT}`,
  'MAN: "ssdp:discover"',
  "MX: 2",
  "ST: c4:director",
  "",
  "",
].join("\r\n");

/**
 * Options for SSDP director discovery.
 */
export type DiscoverDirectorIpOptions = {
  /** Overall discovery timeout in milliseconds. Values <= 0 default to 5000. */
  timeoutMs?: number;
  /** Optional abort signal to stop discovery early. */
  signal?: AbortSignal;
};

/**
 * Extracts last 12 characters from controller common name for MAC matching.
 * Returns `null` when name is absent or shorter than 12 characters.
 */
function extractMacFilter(name?: string): string | null {
  if (!name || name.length < 12) {
    return null;
  }
  return name.slice(-12).toLowerCase();
}

/**
 * Checks whether an SSDP response matches Control4 director requirements.
 * Mirrors the C implementation: requires `ST: c4:director`, and when `macFilter`
 * is set, requires that filter to appear in the `USN:` line.
 */
function matchesDirectorResponse(payload: string, macFilter: string | null): boolean {
  const lower = payload.toLowerCase();

  if (!/(^|\r?\n)st\s*:\s*c4:director(\r?\n|$)/i.test(lower)) {
    return false;
  }

  if (!macFilter) {
    return true;
  }

  const usnMatch = lower.match(/(^|\r?\n)usn\s*:\s*([^\r\n]*)/i);
  if (!usnMatch) {
    return false;
  }

  return usnMatch[2]?.includes(macFilter) ?? false;
}

/**
 * Discovers a Control4 director IP via SSDP.
 *
 * Matching behavior mirrors the provided C implementation:
 * - Sends `M-SEARCH` with `ST: c4:director`.
 * - If `directorCommonName` is provided and has at least 12 chars, discovery
 *   filters by the last 12 chars (MAC suffix) against `USN:` in responses.
 *
 * @param directorCommonName Controller common name (for MAC suffix filtering).
 * @param options Discovery options.
 * @returns Director IP address when found, otherwise `null` on timeout/no match.
 */
export async function discover_director_ip(
  directorCommonName?: string,
  options?: DiscoverDirectorIpOptions,
): Promise<string | null> {
  const timeoutMs =
    options?.timeoutMs && options.timeoutMs > 0
      ? options.timeoutMs
      : DEFAULT_TIMEOUT_MS;

  const macFilter = extractMacFilter(directorCommonName);
  const socket = dgram.createSocket({ type: "udp4", reuseAddr: true });

  return await new Promise<string | null>((resolve, reject) => {
    let settled = false;

    const finish = (value: string | null, err?: Error): void => {
      if (settled) {
        return;
      }
      settled = true;

      clearTimeout(deadlineTimer);
      if (options?.signal) {
        options.signal.removeEventListener("abort", onAbort);
      }

      socket.removeAllListeners();
      socket.close();

      if (err) {
        reject(err);
      } else {
        resolve(value);
      }
    };

    const onAbort = (): void => {
      finish(null, new Error("Director discovery aborted"));
    };

    const deadlineTimer = setTimeout(() => finish(null), timeoutMs);

    socket.on("error", (err) => finish(null, err));

    socket.on("message", (msg, rinfo) => {
      const payload = msg.toString("utf8");
      if (matchesDirectorResponse(payload, macFilter)) {
        finish(rinfo.address);
      }
    });

    socket.on("listening", () => {
      socket.send(
        M_SEARCH_PACKET,
        DEFAULT_PORT,
        DEFAULT_MULTICAST_HOST,
        (err?: Error | null) => {
          if (err) {
            finish(null, err ?? undefined);
          }
        },
      );
    });

    if (options?.signal) {
      if (options.signal.aborted) {
        finish(null, new Error("Director discovery aborted"));
        return;
      }
      options.signal.addEventListener("abort", onAbort, { once: true });
    }

    socket.bind(0);
  });
}

