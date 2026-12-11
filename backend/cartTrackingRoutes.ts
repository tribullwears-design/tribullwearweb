import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { requireAdminPermission } from "./adminAuth.js";
import { getSessionCustomer } from "./authService.js";
import {
  AbandonedCartValidationError,
  listAbandonedCarts,
  syncCartSnapshot,
} from "./abandonedCartStore.js";

const syncLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: "draft-8",
  legacyHeaders: false,
});

export function createCartTrackingRouter() {
  const router = Router();

  router.post("/api/cart-tracking/sync", syncLimiter, async (req, res) => {
    try {
      const customer = await getSessionCustomer(req);
      const identity = customer?._id && customer.email
        ? { id: customer._id.toString(), name: customer.name, email: customer.email }
        : undefined;
      return res.json(await syncCartSnapshot(req.body, identity));
    } catch (error) {
      if (error instanceof AbandonedCartValidationError) {
        return res.status(400).json({ error: error.message });
      }
      console.error("Cart snapshot could not be synced.", {
        errorType: error instanceof Error ? error.name : "UnknownError",
      });
      return res.status(500).json({ error: "Unable to sync cart right now" });
    }
  });

  router.get("/api/admin/abandoned-carts", requireAdminPermission("orders", "view"), async (_req, res) => {
    try {
      res.set("Cache-Control", "no-store");
      const carts = await listAbandonedCarts();
      const actor = res.locals.adminActor as { role?: string } | undefined;
      if (actor?.role === "Manager" || actor?.role === "Staff") {
        return res.json(carts.map(({ customer: _customer, ...cart }) => cart));
      }
      return res.json(carts);
    } catch (error) {
      console.error("Abandoned carts could not be loaded.", {
        errorType: error instanceof Error ? error.name : "UnknownError",
      });
      return res.status(500).json({ error: "Unable to load abandoned carts" });
    }
  });

  return router;
}
