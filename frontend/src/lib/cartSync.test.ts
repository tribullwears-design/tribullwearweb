import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  apiFetch: vi.fn(),
  apiUrl: vi.fn((path: string) => path),
}));

vi.mock("./api", () => mocks);

import { flushAbandonedCartSnapshot, syncAbandonedCartSnapshot } from "./cartSync";

const sessionId = "123e4567-e89b-42d3-a456-426614174000";
const storage = new Map<string, string>([
  ["tribull-cart-session-id", sessionId],
  ["tribull-cart", JSON.stringify({ "shirt-1": 2 })],
  ["tribull-cart-items", JSON.stringify({ "shirt-1": { productId: "shirt-1", name: "Classic Tee", size: "M" } })],
]);

describe("abandoned cart synchronization", () => {
  beforeEach(() => {
    storage.clear();
    storage.set("tribull-cart-session-id", sessionId);
    storage.set("tribull-cart", JSON.stringify({ "shirt-1": 2 }));
    storage.set("tribull-cart-items", JSON.stringify({ "shirt-1": { productId: "shirt-1", name: "Classic Tee", size: "M" } }));
    mocks.apiFetch.mockReset().mockResolvedValue(new Response(null, { status: 200 }));
    mocks.apiUrl.mockClear();
    vi.stubGlobal("window", {
      crypto: { randomUUID: () => sessionId },
      localStorage: { getItem: (key: string) => storage.get(key) || null },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("syncs guest cart contents without requiring sign-in", async () => {
    await syncAbandonedCartSnapshot();

    const [url, options] = mocks.apiFetch.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/cart-tracking/sync");
    expect(options.method).toBe("POST");
    expect(JSON.parse(String(options.body))).toEqual({
      sessionId,
      items: [{ productId: "shirt-1", quantity: 2, name: "Classic Tee", variant: "Size: M" }],
    });
  });

  it("queues the cart snapshot with sendBeacon when the visitor leaves", () => {
    const sendBeacon = vi.fn().mockReturnValue(true);
    vi.stubGlobal("navigator", { sendBeacon });

    flushAbandonedCartSnapshot();

    expect(sendBeacon).toHaveBeenCalledWith("/api/cart-tracking/sync", expect.objectContaining({
      type: "application/json",
    }));
    expect(mocks.apiFetch).not.toHaveBeenCalled();
  });

  it("uses a keepalive request when sendBeacon cannot queue the snapshot", () => {
    vi.stubGlobal("navigator", { sendBeacon: vi.fn().mockReturnValue(false) });
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    flushAbandonedCartSnapshot();

    expect(fetchMock).toHaveBeenCalledWith("/api/cart-tracking/sync", expect.objectContaining({
      method: "POST",
      credentials: "include",
      keepalive: true,
    }));
  });
});
