import { EventEmitter } from "node:events";
import { describe, expect, it, vi } from "vitest";

class FakeSocket extends EventEmitter {
  send = vi.fn(
    (
      _msg: string,
      _port: number,
      _host: string,
      cb?: (err?: Error | null) => void,
    ) => {
      cb?.(null);
    },
  );

  bind = vi.fn(() => {
    this.emit("listening");
  });

  close = vi.fn();
  removeAllListeners = vi.fn(() => super.removeAllListeners());
}

const { createSocketMock, sockets } = vi.hoisted(() => {
  const sockets: FakeSocket[] = [];
  return {
    sockets,
    createSocketMock: vi.fn(() => {
      const socket = new FakeSocket();
      sockets.push(socket);
      return socket;
    }),
  };
});

vi.mock("node:dgram", () => ({
  default: {
    createSocket: createSocketMock,
  },
}));

import { discover_director_ip } from "../src/director_discovery.js";

describe("discover_director_ip", () => {
  it("returns source IP for matching c4:director + USN MAC suffix", async () => {
    const discoverPromise = discover_director_ip("control4_EA27AABBCCDDEEFF", {
      timeoutMs: 100,
    });

    const socket = sockets[0];
    if (!socket) {
      throw new Error("Expected mock socket to be created");
    }

    const response = [
      "HTTP/1.1 200 OK",
      "ST: c4:director",
      "USN: uuid:director-aabbccddeeff::c4:director",
      "",
      "",
    ].join("\r\n");

    socket.emit("message", Buffer.from(response), {
      address: "192.168.1.55",
    });

    await expect(discoverPromise).resolves.toBe("192.168.1.55");
    expect(socket.send).toHaveBeenCalledTimes(1);
    expect(socket.close).toHaveBeenCalledTimes(1);
  });
});
