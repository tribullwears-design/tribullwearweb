import type { Collection, WithId } from "mongodb";
import { getDatabase } from "./database.js";

const retentionDays = 30;
const abandonmentDelayMs = 60 * 60 * 1000;

export type AbandonedCartItem = {
  productId: string;
  name?: string;
  quantity: number;
  variant?: string;
};

export type AbandonedCartDocument = {
  sessionId: string;
  items: AbandonedCartItem[];
  customer?: { id: string; name: string; email: string };
  status: "active" | "cleared" | "recovered";
  createdAt: Date;
  lastActivityAt: Date;
  expiresAt: Date;
};

export class AbandonedCartValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AbandonedCartValidationError";
  }
}

let indexesPromise: Promise<void> | undefined;

async function getCollection(): Promise<Collection<AbandonedCartDocument>> {
  const collection = (await getDatabase()).collection<AbandonedCartDocument>("abandoned-carts");
  indexesPromise ||= Promise.all([
    collection.createIndex({ sessionId: 1 }, { unique: true }),
    collection.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    collection.createIndex({ status: 1, lastActivityAt: -1 }),
  ]).then(() => undefined).catch((error: unknown) => {
    indexesPromise = undefined;
    throw error;
  });
  await indexesPromise;
  return collection;
}

function cleanText(value: unknown, maximum: number) {
  return typeof value === "string"
    ? value.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, maximum)
    : "";
}

export function validateCartSnapshot(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new AbandonedCartValidationError("Cart snapshot is required");
  }
  const input = value as Record<string, unknown>;
  const sessionId = typeof input.sessionId === "string" ? input.sessionId : "";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(sessionId)) {
    throw new AbandonedCartValidationError("Cart session is invalid");
  }
  if (!Array.isArray(input.items) || input.items.length > 50) {
    throw new AbandonedCartValidationError("Cart items are invalid");
  }
  const items = input.items.map((entry) => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      throw new AbandonedCartValidationError("Cart item is invalid");
    }
    const item = entry as Record<string, unknown>;
    const productId = cleanText(item.productId, 128);
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(productId)) {
      throw new AbandonedCartValidationError("Cart product is invalid");
    }
    if (!Number.isSafeInteger(item.quantity) || Number(item.quantity) < 1 || Number(item.quantity) > 99) {
      throw new AbandonedCartValidationError("Cart quantity is invalid");
    }
    const name = cleanText(item.name, 120);
    const variant = cleanText(item.variant, 100);
    return {
      productId,
      ...(name ? { name } : {}),
      quantity: Number(item.quantity),
      ...(variant ? { variant } : {}),
    };
  });
  return { sessionId, items };
}

export async function syncCartSnapshot(
  input: unknown,
  customer?: { id: string; name: string; email: string },
  now = new Date(),
) {
  const snapshot = validateCartSnapshot(input);
  const collection = await getCollection();
  const expiresAt = new Date(now.getTime() + retentionDays * 24 * 60 * 60 * 1000);

  if (!snapshot.items.length) {
    await collection.updateOne(
      { sessionId: snapshot.sessionId, status: "active" },
      { $set: { status: "cleared", lastActivityAt: now, expiresAt } },
    );
    return { synced: true };
  }

  await collection.updateOne(
    { sessionId: snapshot.sessionId },
    {
      $set: {
        items: snapshot.items,
        status: "active",
        lastActivityAt: now,
        expiresAt,
        ...(customer ? { customer } : {}),
      },
      $setOnInsert: { createdAt: now },
    },
    { upsert: true },
  );
  return { synced: true };
}

export async function listAbandonedCarts(now = new Date()) {
  const abandonedBefore = new Date(now.getTime() - abandonmentDelayMs);
  const carts = await (await getCollection())
    .find({ status: "active", lastActivityAt: { $lte: abandonedBefore }, expiresAt: { $gt: now } })
    .sort({ lastActivityAt: -1 })
    .limit(500)
    .toArray();
  return carts.map((cart) => {
    const { _id, sessionId: _sessionId, ...fields } = cart as WithId<AbandonedCartDocument>;
    return { ...fields, id: _id.toString() };
  });
}
