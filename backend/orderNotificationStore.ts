import { randomUUID } from "node:crypto";
import type { Collection, WithId } from "mongodb";
import type { OrderDocument } from "./orderStore.js";
import { getDatabase } from "./database.js";

export type OrderNotificationDocument = {
  id: string;
  orderId: string;
  customerName: string;
  total: number;
  paymentMethod: string;
  createdAt: string;
  readBy: string[];
};

let indexesPromise: Promise<void> | undefined;

async function getCollection(): Promise<Collection<OrderNotificationDocument>> {
  const collection = (await getDatabase()).collection<OrderNotificationDocument>("order-notifications");
  indexesPromise ||= Promise.all([
    collection.createIndex({ id: 1 }, { unique: true }),
    collection.createIndex({ orderId: 1 }, { unique: true }),
    collection.createIndex({ createdAt: -1 }),
  ]).then(() => undefined).catch((error: unknown) => {
    indexesPromise = undefined;
    throw error;
  });
  await indexesPromise;
  return collection;
}

export async function createPaidOrderNotification(order: OrderDocument) {
  const notification: OrderNotificationDocument = {
    id: randomUUID(),
    orderId: order.id,
    customerName: order.customer.name,
    total: order.total,
    paymentMethod: order.payment.method,
    createdAt: new Date().toISOString(),
    readBy: [],
  };
  try {
    await (await getCollection()).insertOne(notification);
    return notification;
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === 11000) {
      return (await getCollection()).findOne({ orderId: notification.orderId }, { projection: { _id: 0 } });
    }
    throw error;
  }
}

export async function listOrderNotifications(adminId: string) {
  const collection = await getCollection();
  const [notifications, unreadCount] = await Promise.all([
    collection.find().sort({ createdAt: -1 }).limit(100).toArray(),
    collection.countDocuments({ readBy: { $ne: adminId } }),
  ]);
  return {
    notifications: notifications.map((notification) => {
      const { _id, id, orderId, customerName, total, paymentMethod, createdAt, readBy } = notification as WithId<OrderNotificationDocument>;
      return {
        id: id || _id.toString(),
        orderId,
        customerName,
        total,
        paymentMethod,
        createdAt,
        readBy,
      };
    }),
    unreadCount,
  };
}

export async function markOrderNotificationRead(id: string, adminId: string) {
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(id)) return false;
  const result = await (await getCollection()).updateOne({ id }, { $addToSet: { readBy: adminId } });
  return result.matchedCount > 0;
}

export async function markAllOrderNotificationsRead(adminId: string) {
  await (await getCollection()).updateMany(
    { readBy: { $ne: adminId } },
    { $addToSet: { readBy: adminId } },
  );
}
