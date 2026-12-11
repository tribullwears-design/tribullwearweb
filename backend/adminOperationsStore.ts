import { randomUUID } from "node:crypto";
import type { Collection, WithId } from "mongodb";
import { getDatabase } from "./database.js";

export const adminOperationModules = [
  "variants",
  "stock-alerts",
  "returns",
  "shipping",
  "payments",
  "abandoned-carts",
  "seo",
  "notifications",
] as const;

export type AdminOperationModule = typeof adminOperationModules[number];

export type AdminOperationRecord = {
  id: string;
  module: AdminOperationModule;
  title: string;
  reference: string;
  status: string;
  details: string;
  metadata: Record<string, string | number | boolean>;
  createdAt: string;
  updatedAt: string;
};

export class AdminOperationValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AdminOperationValidationError";
  }
}

let indexesPromise: Promise<void> | undefined;

async function getCollection(): Promise<Collection<AdminOperationRecord>> {
  const collection = (await getDatabase()).collection<AdminOperationRecord>("admin-operation-records");
  indexesPromise ||= Promise.all([
    collection.createIndex({ id: 1 }, { unique: true }),
    collection.createIndex({ module: 1, status: 1, updatedAt: -1 }),
  ]).then(() => undefined).catch((error: unknown) => {
    indexesPromise = undefined;
    throw error;
  });
  await indexesPromise;
  return collection;
}

export function isAdminOperationModule(value: string): value is AdminOperationModule {
  return adminOperationModules.includes(value as AdminOperationModule);
}

function cleanText(value: unknown, maximum: number) {
  return typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, maximum) : "";
}

export function validateAdminOperation(module: AdminOperationModule, value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new AdminOperationValidationError("Record details are required");
  }
  const input = value as Record<string, unknown>;
  const title = cleanText(input.title, 120);
  if (!title) throw new AdminOperationValidationError("Title is required");
  const reference = cleanText(input.reference, 120);
  const status = cleanText(input.status, 40);
  if (!status) throw new AdminOperationValidationError("Status is required");
  const details = cleanText(input.details, 2000);
  const metadataInput = input.metadata;
  if (metadataInput !== undefined && (!metadataInput || typeof metadataInput !== "object" || Array.isArray(metadataInput))) {
    throw new AdminOperationValidationError("Metadata is invalid");
  }
  const metadata: Record<string, string | number | boolean> = {};
  for (const [key, item] of Object.entries(metadataInput as Record<string, unknown> | undefined || {})) {
    if (!/^[a-zA-Z0-9_-]{1,40}$/.test(key)) continue;
    if (typeof item === "string") metadata[key] = item.slice(0, 500);
    else if (typeof item === "number" && Number.isFinite(item)) metadata[key] = item;
    else if (typeof item === "boolean") metadata[key] = item;
  }
  return { module, title, reference, status, details, metadata };
}

export async function listAdminOperations(module: AdminOperationModule) {
  const records = await (await getCollection()).find({ module }).sort({ updatedAt: -1 }).toArray();
  return records.map((record) => {
    const { _id, ...fields } = record as WithId<AdminOperationRecord>;
    return { ...fields, id: fields.id || _id.toString() };
  });
}

export async function createAdminOperation(module: AdminOperationModule, value: unknown) {
  const input = validateAdminOperation(module, value);
  const now = new Date().toISOString();
  const record: AdminOperationRecord = { id: randomUUID(), ...input, createdAt: now, updatedAt: now };
  await (await getCollection()).insertOne(record);
  return record;
}

export async function updateAdminOperation(module: AdminOperationModule, id: string, value: unknown) {
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(id)) throw new AdminOperationValidationError("Record identifier is invalid");
  const input = validateAdminOperation(module, value);
  return (await getCollection()).findOneAndUpdate(
    { id, module },
    { $set: { ...input, updatedAt: new Date().toISOString() } },
    { returnDocument: "after", projection: { _id: 0 } },
  );
}

export async function deleteAdminOperation(module: AdminOperationModule, id: string) {
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(id)) throw new AdminOperationValidationError("Record identifier is invalid");
  const result = await (await getCollection()).deleteOne({ id, module });
  return result.deletedCount > 0;
}
