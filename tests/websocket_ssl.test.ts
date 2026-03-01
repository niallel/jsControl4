import { describe, expect, it, vi } from "vitest";

const { ioMock, socketMock } = vi.hoisted(() => {
  const socketMock = {
    on: vi.fn(),
    onAny: vi.fn(),
    emit: vi.fn(),
    connect: vi.fn(),
    disconnect: vi.fn(),
    removeAllListeners: vi.fn(),
    io: {
      on: vi.fn(),
      engine: { write: vi.fn() },
    },
  };

  return {
    ioMock: vi.fn(() => socketMock),
    socketMock,
  };
});

vi.mock("socket.io-client", () => ({
  default: ioMock,
}));

import { C4Websocket } from "../src/websocket.js";

describe("C4Websocket sio_connect SSL/session behavior", () => {
  it("uses secure websocket options with rejectUnauthorized=false", async () => {
    const ws = new C4Websocket("192.168.1.1");

    await ws.sio_connect("test-token");

    expect(ioMock).toHaveBeenCalledTimes(1);
    expect(ioMock).toHaveBeenCalledWith(
      "wss://192.168.1.1",
      expect.objectContaining({
        transports: ["websocket"],
        extraHeaders: { JWT: "test-token" },
        rejectUnauthorized: false,
      }),
    );
  });

  it("uses provided session fetch for subscription request", async () => {
    const sessionFetch = vi.fn().mockResolvedValue(
      new Response('{"subscriptionId":"sub-123"}', { status: 200 }),
    );

    const ws = new C4Websocket("192.168.1.1", sessionFetch);
    await ws.sio_connect("test-token");

    await (ws as unknown as { on_clientId: (id: string, token: string) => Promise<void> }).on_clientId(
      "client-abc",
      "test-token",
    );

    expect(sessionFetch).toHaveBeenCalledTimes(1);
    expect(sessionFetch.mock.calls[0]?.[0]).toContain(
      "https://192.168.1.1/api/v1/items/datatoui?",
    );
    expect(socketMock.emit).toHaveBeenCalledWith("startSubscription", "sub-123");
  });
});
