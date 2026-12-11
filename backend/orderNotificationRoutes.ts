import { Router } from "express";
import { requireAdminPermission } from "./adminAuth.js";
import {
  listOrderNotifications,
  markAllOrderNotificationsRead,
  markOrderNotificationRead,
} from "./orderNotificationStore.js";

type AdminActor = { id?: string; role?: string };

function getActor(res: import("express").Response) {
  return res.locals.adminActor as AdminActor | undefined;
}

export function createOrderNotificationRouter() {
  const router = Router();

  router.get("/api/admin/order-notifications", requireAdminPermission("orders", "view"), async (_req, res) => {
    const adminId = getActor(res)?.id;
    if (!adminId) return res.status(403).json({ error: "Admin identity is unavailable" });
    try {
      const { notifications, unreadCount } = await listOrderNotifications(adminId);
      let visibleNotifications = notifications.map(({ readBy, ...notification }) => ({
        ...notification,
        isRead: readBy.includes(adminId),
      }));
      if (getActor(res)?.role === "Manager" || getActor(res)?.role === "Staff") {
        visibleNotifications = visibleNotifications.map((notification) => ({
          ...notification,
          customerName: "Customer",
        }));
      }
      res.set("Cache-Control", "no-store");
      return res.json({ notifications: visibleNotifications, unreadCount });
    } catch (error) {
      console.error("Admin order notifications could not be loaded.", {
        errorType: error instanceof Error ? error.name : "UnknownError",
      });
      return res.status(500).json({ error: "Unable to load order notifications" });
    }
  });

  router.post("/api/admin/order-notifications/read-all", requireAdminPermission("orders", "view"), async (_req, res) => {
    const adminId = getActor(res)?.id;
    if (!adminId) return res.status(403).json({ error: "Admin identity is unavailable" });
    try {
      await markAllOrderNotificationsRead(adminId);
      return res.json({ updated: true });
    } catch (error) {
      console.error("Admin order notifications could not be marked read.", {
        errorType: error instanceof Error ? error.name : "UnknownError",
      });
      return res.status(500).json({ error: "Unable to update notifications" });
    }
  });

  router.post("/api/admin/order-notifications/:id/read", requireAdminPermission("orders", "view"), async (req, res) => {
    const adminId = getActor(res)?.id;
    if (!adminId) return res.status(403).json({ error: "Admin identity is unavailable" });
    try {
      if (!await markOrderNotificationRead(req.params.id, adminId)) {
        return res.status(404).json({ error: "Notification not found" });
      }
      return res.json({ updated: true });
    } catch (error) {
      console.error("Admin order notification could not be marked read.", {
        errorType: error instanceof Error ? error.name : "UnknownError",
      });
      return res.status(500).json({ error: "Unable to update notification" });
    }
  });

  return router;
}
