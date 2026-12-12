import { apiFetch, apiUrl } from "./api";

type CartSnapshotItem = {
  productId: string;
  quantity: number;
  name?: string;
  variant?: string;
};

const sessionStorageKey = "tribull-cart-session-id";

function createSessionId() {
  if (typeof window.crypto.randomUUID === "function") return window.crypto.randomUUID();
  const bytes = window.crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function getSessionId() {
  const existing = window.localStorage.getItem(sessionStorageKey);
  if (existing && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(existing)) {
    return existing;
  }
  const sessionId = createSessionId();
  window.localStorage.setItem(sessionStorageKey, sessionId);
  return sessionId;
}

function parseStorageRecord(key: string) {
  const serialized = window.localStorage.getItem(key);
  if (!serialized) return {};
  try {
    const value: unknown = JSON.parse(serialized);
    return value && typeof value === "object" && !Array.isArray(value)
      ? value as Record<string, unknown>
      : {};
  } catch (error) {
    console.warn(`Cart tracking skipped invalid ${key} data.`, error);
    return {};
  }
}

function getSnapshotItems(): CartSnapshotItem[] {
  const cart = parseStorageRecord("tribull-cart");
  const itemDetails = parseStorageRecord("tribull-cart-items");
  return Object.entries(cart).flatMap(([cartKey, rawQuantity]) => {
    const quantity = Number(rawQuantity);
    if (!Number.isSafeInteger(quantity) || quantity <= 0 || quantity > 99) return [];
    const metadata = itemDetails[cartKey] && typeof itemDetails[cartKey] === "object"
      ? itemDetails[cartKey] as Record<string, unknown>
      : {};
    const productId = typeof metadata.productId === "string" ? metadata.productId : cartKey;
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(productId)) return [];
    const size = typeof metadata.size === "string" ? metadata.size.trim() : "";
    const color = typeof metadata.color === "string" ? metadata.color.trim() : "";
    const variant = typeof metadata.variant === "string"
      ? metadata.variant
      : [size && `Size: ${size}`, color && `Colour: ${color}`].filter(Boolean).join(" / ");
    const name = typeof metadata.name === "string" ? metadata.name.trim().slice(0, 120) : "";
    return [{
      productId,
      quantity,
      ...(name ? { name } : {}),
      ...(variant ? { variant: variant.slice(0, 100) } : {}),
    }];
  }).slice(0, 50);
}

function getSnapshotPayload() {
  return JSON.stringify({ sessionId: getSessionId(), items: getSnapshotItems() });
}

export async function syncAbandonedCartSnapshot() {
  if (typeof window === "undefined") return;
  try {
    const response = await apiFetch("/api/cart-tracking/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: getSnapshotPayload(),
    });
    if (!response.ok) {
      console.warn("Cart snapshot sync failed.", { status: response.status });
    }
  } catch (error) {
    console.warn("Cart snapshot could not reach the server.", error);
  }
}

export function flushAbandonedCartSnapshot() {
  if (typeof window === "undefined") return;
  try {
    const body = getSnapshotPayload();
    const url = apiUrl("/api/cart-tracking/sync");
    const beaconBody = new Blob([body], { type: "application/json" });
    if (navigator.sendBeacon?.(url, beaconBody)) return;

    void fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      keepalive: true,
      body,
    }).then((response) => {
      if (!response.ok) console.warn("Cart snapshot exit sync failed.", { status: response.status });
    }).catch((error: unknown) => {
      console.warn("Cart snapshot exit sync could not reach the server.", error);
    });
  } catch (error) {
    console.warn("Cart snapshot could not be queued before leaving the site.", error);
  }
}
