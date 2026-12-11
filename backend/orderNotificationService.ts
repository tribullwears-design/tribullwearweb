import type { OrderDocument } from "./orderStore.js";
import { createPaidOrderNotification } from "./orderNotificationStore.js";

export async function publishPaidOrderNotification(order: OrderDocument) {
  try {
    await createPaidOrderNotification(order);
  } catch (error) {
    console.error("Paid order notification could not be saved.", {
      orderId: order.id,
      errorType: error instanceof Error ? error.name : "UnknownError",
    });
  }
}
