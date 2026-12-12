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
  "suppliers",
  "gst-tax",
  "activity-logs",
  "bulk-import-export",
  "backup-restore",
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

export class AdminOperationConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AdminOperationConflictError";
  }
}

let indexesPromise: Promise<void> | undefined;

async function getCollection(): Promise<Collection<AdminOperationRecord>> {
  const collection = (await getDatabase()).collection<AdminOperationRecord>("admin-operation-records");
  indexesPromise ||= Promise.all([
    collection.createIndex({ id: 1 }, { unique: true }),
    collection.createIndex({ module: 1, status: 1, updatedAt: -1 }),
    collection.createIndex(
      { module: 1, reference: 1, "metadata.size": 1, "metadata.color": 1 },
      {
        unique: true,
        partialFilterExpression: {
          module: "variants",
          "metadata.size": { $type: "string" },
          "metadata.color": { $type: "string" },
        },
      },
    ),
    collection.createIndex(
      { "metadata.sku": 1 },
      { unique: true, partialFilterExpression: { module: "variants", "metadata.sku": { $type: "string" } } },
    ),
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

const moduleStatuses: Record<AdminOperationModule, readonly string[]> = {
  variants: ["Active", "Draft", "Out of stock"],
  "stock-alerts": [],
  returns: ["Requested", "Approved", "Rejected", "Received", "Refunded", "Exchanged"],
  shipping: ["Pending", "Packed", "Dispatched", "In transit", "Delivered", "Returned"],
  payments: ["Refund requested", "Refund approved", "Refunded", "Rejected"],
  "abandoned-carts": [],
  seo: ["Draft", "Published", "Needs review"],
  notifications: ["Draft", "Paused"],
  suppliers: ["Active", "Inactive", "On hold"],
  "gst-tax": ["Active", "Inactive"],
  "activity-logs": ["Created", "Updated", "Deleted", "Signed in", "Exported"],
  "bulk-import-export": ["Completed", "Failed", "Pending"],
  "backup-restore": ["Completed", "Failed", "Scheduled"],
};

const moduleMetadataKeys: Record<AdminOperationModule, readonly string[]> = {
  variants: ["productId", "productName", "size", "color", "sku", "barcode"],
  "stock-alerts": [],
  returns: ["orderId", "customer", "customerName", "type", "requestedSize", "reason"],
  shipping: ["orderId", "customerName", "courier", "trackingId", "shippingCharge"],
  payments: ["orderId", "customerName", "paymentId", "method", "refundAmount", "reason"],
  "abandoned-carts": [],
  seo: ["productId", "productName", "metaTitle", "metaDescription", "canonicalUrl"],
  notifications: ["channel", "audience", "template", "sendTime"],
  suppliers: ["contactName", "email", "phone", "gstNumber", "address", "paymentTerms"],
  "gst-tax": ["taxName", "taxRate", "hsnCode", "gstIn", "state", "effectiveFrom"],
  "activity-logs": ["actor", "action", "entityType", "entityId", "ipAddress"],
  "bulk-import-export": ["operation", "fileName", "recordCount", "format"],
  "backup-restore": ["operation", "fileName", "collectionCount", "recordCount"],
};

const requiredMetadataKeys: Partial<Record<AdminOperationModule, readonly string[]>> = {
  variants: ["productId", "size", "color", "sku"],
  returns: ["orderId", "customer", "type", "reason"],
  shipping: ["orderId", "courier", "trackingId"],
  payments: ["orderId", "refundAmount", "reason"],
  seo: ["productId", "metaTitle", "metaDescription"],
  notifications: ["channel", "audience", "template"],
  suppliers: ["contactName", "phone"],
  "gst-tax": ["taxName", "taxRate"],
  "activity-logs": ["actor", "action", "entityType"],
  "bulk-import-export": ["operation", "fileName", "format"],
  "backup-restore": ["operation", "fileName"],
};

export function validateAdminOperation(module: AdminOperationModule, value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new AdminOperationValidationError("Record details are required");
  }
  const input = value as Record<string, unknown>;
  const title = cleanText(input.title, 120);
  if (!title) throw new AdminOperationValidationError("Title is required");
  const reference = cleanText(input.reference, 120);
  const status = cleanText(input.status, 40);
  if (!moduleStatuses[module].includes(status)) throw new AdminOperationValidationError("Status is invalid for this module");
  const details = cleanText(input.details, 2000);
  const metadataInput = input.metadata;
  if (metadataInput !== undefined && (!metadataInput || typeof metadataInput !== "object" || Array.isArray(metadataInput))) {
    throw new AdminOperationValidationError("Metadata is invalid");
  }
  const metadata: Record<string, string | number | boolean> = {};
  for (const [key, item] of Object.entries(metadataInput as Record<string, unknown> | undefined || {})) {
    if (!moduleMetadataKeys[module].includes(key)) throw new AdminOperationValidationError(`Unsupported ${module} field`);
    if (typeof item === "string") metadata[key] = cleanText(item, key === "metaDescription" ? 180 : 500);
    else if (typeof item === "number" && Number.isFinite(item)) metadata[key] = item;
    else if (typeof item === "boolean") metadata[key] = item;
    else throw new AdminOperationValidationError(`${key} is invalid`);
  }
  for (const key of requiredMetadataKeys[module] || []) {
    if (metadata[key] === undefined || metadata[key] === "") throw new AdminOperationValidationError(`${key} is required`);
  }
  for (const key of ["shippingCharge", "refundAmount"]) {
    if (metadata[key] !== undefined && (typeof metadata[key] !== "number" || metadata[key] < 0)) {
      throw new AdminOperationValidationError(`${key} must be a non-negative number`);
    }
  }
  if (typeof metadata.metaTitle === "string" && metadata.metaTitle.length > 70) {
    throw new AdminOperationValidationError("Meta title must be 70 characters or fewer");
  }
  if (typeof metadata.canonicalUrl === "string" && metadata.canonicalUrl) {
    try {
      if (new URL(metadata.canonicalUrl).protocol !== "https:") throw new Error();
    } catch {
      throw new AdminOperationValidationError("Canonical URL must be a valid HTTPS URL");
    }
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
  try {
    await (await getCollection()).insertOne(record);
  } catch (error) {
    if (module === "variants" && error && typeof error === "object" && "code" in error && error.code === 11000) {
      throw new AdminOperationConflictError("This product variant or SKU already exists");
    }
    throw error;
  }
  return record;
}

export async function updateAdminOperation(module: AdminOperationModule, id: string, value: unknown) {
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(id)) throw new AdminOperationValidationError("Record identifier is invalid");
  const input = validateAdminOperation(module, value);
  try {
    return await (await getCollection()).findOneAndUpdate(
      { id, module },
      { $set: { ...input, updatedAt: new Date().toISOString() } },
      { returnDocument: "after", projection: { _id: 0 } },
    );
  } catch (error) {
    if (module === "variants" && error && typeof error === "object" && "code" in error && error.code === 11000) {
      throw new AdminOperationConflictError("This product variant or SKU already exists");
    }
    throw error;
  }
}

export async function deleteAdminOperation(module: AdminOperationModule, id: string) {
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(id)) throw new AdminOperationValidationError("Record identifier is invalid");
  const result = await (await getCollection()).deleteOne({ id, module });
  return result.deletedCount > 0;
}
