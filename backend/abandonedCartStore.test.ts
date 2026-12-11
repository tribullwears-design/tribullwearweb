import { describe, expect, it } from "vitest";
import { AbandonedCartValidationError, validateCartSnapshot } from "./abandonedCartStore.js";

const sessionId = "123e4567-e89b-42d3-a456-426614174000";

describe("validateCartSnapshot", () => {
  it("accepts minimal cart item data without trusting submitted price fields", () => {
    expect(validateCartSnapshot({
      sessionId,
      items: [{ productId: "tee-1", quantity: 2, variant: "Size: M / Colour: Black", price: 999 }],
    })).toEqual({
      sessionId,
      items: [{ productId: "tee-1", quantity: 2, variant: "Size: M / Colour: Black" }],
    });
  });

  it.each([
    [{ sessionId: "not-a-uuid", items: [] }, "session"],
    [{ sessionId, items: [{ productId: "tee-1", quantity: 0 }] }, "quantity"],
    [{ sessionId, items: Array.from({ length: 51 }, () => ({ productId: "tee-1", quantity: 1 })) }, "Cart items"],
  ])("rejects malformed or oversized cart snapshots", (value, message) => {
    expect(() => validateCartSnapshot(value)).toThrow(message);
    expect(() => validateCartSnapshot(value)).toThrow(AbandonedCartValidationError);
  });
});
