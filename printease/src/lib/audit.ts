import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";

export async function recordAuditLog(params: {
  shopId?: string | null;
  userId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  details?: Record<string, unknown>;
}) {
  try {
    await prisma.auditLog.create({
      data: {
        shopId: params.shopId ?? null,
        userId: params.userId ?? null,
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId ?? null,
        ipAddress: params.ipAddress ?? null,
        userAgent: params.userAgent ?? null,
        details: (params.details ?? {}) as Prisma.InputJsonValue,
      },
    });
  } catch (err) {
    console.error("Failed to write audit log:", err);
  }
}

export async function recordNotification(params: {
  shopId: string;
  customerId?: string | null;
  orderId?: string | null;
  channel?: string;
  recipient: string;
  title: string;
  message: string;
  status?: string;
}) {
  try {
    await prisma.notification.create({
      data: {
        shopId: params.shopId,
        customerId: params.customerId ?? null,
        orderId: params.orderId ?? null,
        channel: params.channel ?? "WHATSAPP",
        recipient: params.recipient,
        title: params.title,
        message: params.message,
        status: params.status ?? "SENT",
        sentAt: new Date(),
      },
    });
  } catch (err) {
    console.error("Failed to record notification:", err);
  }
}
