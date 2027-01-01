import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getClientIp, getStaffSession, hasRole } from "@/lib/auth";
import { extractTokenFromQrOrInput } from "@/lib/tokens";
import { sendOrderStatusWhatsAppNotification } from "@/lib/whatsapp";
import { recordAuditLog } from "@/lib/audit";

const deliverSchema = z.object({
  tokenInput: z.string().min(4),
  verifiedVia: z.enum(["TOKEN_ENTRY", "QR_SCAN"]).default("TOKEN_ENTRY"),
  notes: z.string().max(300).optional(),
});

export async function POST(req: NextRequest) {
  const session = await getStaffSession(req);
  if (!hasRole(session, ["ADMIN", "STAFF", "SUPER_ADMIN"])) {
    return NextResponse.json({ error: "Authorized staff login required." }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = deliverSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid delivery payload." }, { status: 400 });
    }

    const tokenCode = extractTokenFromQrOrInput(parsed.data.tokenInput);

    // Ensure the logged-in staff/admin has an Employee record
    let employee = await prisma.employee.findUnique({ where: { userId: session!.sub } });
    if (!employee) {
      employee = await prisma.employee.create({
        data: {
          shopId: session!.shopId,
          userId: session!.sub,
          employeeCode: `EMP-${Date.now().toString().slice(-4)}`,
          designation: session!.role === "ADMIN" ? "Shop Owner" : "Staff",
        },
      });
    }

    const delivered = await prisma.$transaction(async (tx) => {
      const token = await tx.orderToken.findUnique({
        where: { tokenCode },
        include: {
          order: {
            include: { payments: { where: { status: "CAPTURED" }, take: 1 } },
          },
        },
      });

      if (!token || token.order.shopId !== session!.shopId) {
        throw new Error("Token not found in this shop.");
      }
      if (token.isRedeemed || token.order.status === "DELIVERED") {
        throw new Error("This token has already been redeemed and cannot be used twice.");
      }
      if (token.order.payments.length === 0 || token.order.status === "PENDING_PAYMENT") {
        throw new Error("Delivery blocked: order has not been paid.");
      }
      if (token.order.status !== "READY_FOR_PICKUP") {
        throw new Error(`Order must be READY_FOR_PICKUP before handover (current: ${token.order.status}).`);
      }

      await tx.orderToken.update({
        where: { id: token.id },
        data: { isRedeemed: true, redeemedAt: new Date() },
      });

      const record = await tx.pickupRecord.create({
        data: {
          orderId: token.order.id,
          employeeId: employee.id,
          tokenCode: token.tokenCode,
          verifiedVia: parsed.data.verifiedVia,
          notes: parsed.data.notes ?? null,
        },
      });

      await tx.order.update({
        where: { id: token.order.id },
        data: { status: "DELIVERED" },
      });

      await tx.orderStatusHistory.create({
        data: {
          orderId: token.order.id,
          fromStatus: token.order.status,
          toStatus: "DELIVERED",
          note: `Handed over at shop counter by ${session!.name} (${parsed.data.verifiedVia})`,
          changedById: session!.sub,
        },
      });

      return { orderId: token.order.id, tokenCode: token.tokenCode, record };
    });

    await recordAuditLog({
      shopId: session!.shopId,
      userId: session!.sub,
      action: "ORDER_DELIVERED",
      entityType: "PickupRecord",
      entityId: delivered.record.id,
      ipAddress: getClientIp(req),
      details: { orderId: delivered.orderId, tokenCode: delivered.tokenCode },
    });

    try {
      await sendOrderStatusWhatsAppNotification(delivered.orderId, "DELIVERED");
    } catch (err) {
      console.error("Delivery WhatsApp notify error:", err);
    }

    return NextResponse.json({ ok: true, delivered });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Delivery confirmation failed." },
      { status: 400 }
    );
  }
}
