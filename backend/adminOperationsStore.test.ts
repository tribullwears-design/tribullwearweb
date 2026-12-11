import { describe, expect, it } from "vitest";
import { AdminOperationValidationError, validateAdminOperation } from "./adminOperationsStore.js";

describe("validateAdminOperation", () => {
  it("requires a product, size, color, and SKU for a variant", () => {
    const input = {
      title: "Classic Tee · M / Black",
      reference: "classic-tee",
      status: "Active",
      details: "",
      metadata: { productId: "classic-tee", size: "M", color: "Black", sku: "TEE-M-BLK" },
    };

    expect(validateAdminOperation("variants", input)).toMatchObject({
      module: "variants",
      metadata: { productId: "classic-tee", size: "M", color: "Black", sku: "TEE-M-BLK" },
    });
    expect(() => validateAdminOperation("variants", { ...input, metadata: { productId: "classic-tee" } }))
      .toThrow(AdminOperationValidationError);
  });

  it("rejects fields and statuses that do not belong to a module", () => {
    const input = {
      title: "Shipment · order-1",
      reference: "order-1",
      status: "Refunded",
      details: "",
      metadata: { orderId: "order-1", courier: "Courier", trackingId: "track-1" },
    };

    expect(() => validateAdminOperation("shipping", input)).toThrow("Status is invalid");
    expect(() => validateAdminOperation("shipping", {
      ...input,
      status: "Dispatched",
      metadata: { ...input.metadata, refundAmount: 100 },
    })).toThrow("Unsupported shipping field");
  });

  it("validates SEO length and requires a secure canonical URL", () => {
    const input = {
      title: "SEO · Classic Tee",
      reference: "classic-tee",
      status: "Draft",
      details: "",
      metadata: {
        productId: "classic-tee",
        metaTitle: "Classic Tee",
        metaDescription: "A classic fit tee.",
        canonicalUrl: "http://example.test/product/classic-tee",
      },
    };

    expect(() => validateAdminOperation("seo", input)).toThrow("HTTPS");
    expect(() => validateAdminOperation("seo", {
      ...input,
      metadata: { ...input.metadata, canonicalUrl: "", metaTitle: "x".repeat(71) },
    })).toThrow("70 characters");
  });
});
