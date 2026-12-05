import { Router } from "express";
import { requireAdminPermission } from "./adminAuth.js";
import type { AdminUserActor } from "./adminUserStore.js";
import { redactAdminOrderPersonalInformation } from "./adminPrivacy.js";
import { findOrderById, listOrders, orderStatuses, updateOrderStatus, type OrderStatus } from "./orderStore.js";

export function createAdminOrderRouter() {
  const router = Router();

  router.get("/api/orders", requireAdminPermission("orders", "view"), async (req, res) => {
    try {
      const orders = await listOrders(typeof req.query.status === "string" ? req.query.status : undefined);
      const actor = res.locals.adminActor as AdminUserActor;
      if (actor.role === "Manager" || actor.role === "Staff") {
        return res.json(orders.map(redactAdminOrderPersonalInformation));
      }
      return res.json(orders);
    } catch {
      return res.status(500).json({ error: "Unable to load orders" });
    }
  });

  router.get("/api/orders/:id/custom-designs/:itemIndex", requireAdminPermission("orders", "view"), async (req, res) => {
    try {
      const itemIndex = Number(req.params.itemIndex);
      if (!Number.isInteger(itemIndex) || itemIndex < 0) return res.status(400).json({ error: "Invalid custom design reference" });
      const order = await findOrderById(req.params.id);
      const customization = order?.items[itemIndex]?.customization;
      const design = customization?.designImage;
      if (!design) return res.status(404).json({ error: "Custom design not found" });
      const match = design.match(/^data:image\/webp;base64,([A-Za-z0-9+/]+={0,2})$/);
      if (!match) return res.status(500).json({ error: "Stored custom design is invalid" });
      res.setHeader("Content-Type", "image/webp");
      const disposition = req.query.download === "1" ? "attachment" : "inline";
      const fileName = customization.designFileName.replace(/[\u0000-\u001f\u007f"\\]/g, "_");
      res.setHeader("Content-Disposition", `${disposition}; filename="custom-design.webp"; filename*=UTF-8''${encodeURIComponent(fileName)}`);
      res.setHeader("Cache-Control", "no-store");
      return res.send(Buffer.from(match[1], "base64"));
    } catch (error) {
      console.error("Unable to load custom order artwork.", error);
      return res.status(500).json({ error: "Unable to load custom design" });
    }
  });

  router.patch("/api/orders/:id", requireAdminPermission("orders", "edit"), async (req, res) => {
    try {
      const status = req.body?.status;
      if (!orderStatuses.includes(status as OrderStatus)) {
        return res.status(400).json({ error: "Invalid order status" });
      }
      const order = await updateOrderStatus(req.params.id, status);
      if (!order) return res.status(404).json({ error: "Order not found" });
      const { customerId: _customerId, ...safeOrder } = order;
      return res.json(safeOrder);
    } catch {
      return res.status(500).json({ error: "Unable to update order" });
    }
  });

  return router;
}
