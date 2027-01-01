import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getStaffSession, hasRole } from "@/lib/auth";
import { createGatewayRefund } from "@/lib/razorpay";
import { recordAuditLog } from "@/lib/audit";

const refundSchema = z.object({
  orderId: z.string().min(1),
  amount: z.number().positive().optional(),
  reason: z.string().min(3).max(300),
});

export async function POST(req: NextRequest) {
  const session = await getStaffSession(req);
  if (!hasRole(session, ["ADMIN", "SUPER_ADMIN"])) {
    return NextResponse.json({ error: "Admin authorization required for refunds." }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = refundSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid refund request." }, { status: 400 });
    }

    const order = await prisma.order.findFirst({
      where: { id: parsed.data.orderId, shopId: session!.shopId },
      include: { payments: { where: { status: "CAPTURED" }, take: 1 } },
    });

    if (!order || order.payments.length === 0) {
      return NextResponse.json({ error: "No captured payment found for this order." }, { status: 404 });
    }

    const payment = order.payments[0];
    const refundAmount = parsed.data.amount ?? Number(payment.amount);
    if (refundAmount > Number(payment.amount)) {
      return NextResponse.json({ error: "Refund amount exceeds captured payment." }, { status: 400 });
    }

    const gw = await createGatewayRefund({
      razorpayPaymentId: payment.razorpayPaymentId || payment.razorpayOrderId,
      amountInRupees: refundAmount,
      reason: parsed.data.reason,
    });

    const refund = await prisma.$transaction(async (tx) => {
      const created = await tx.refund.create({
        data: {
          orderId: order.id,
          paymentId: payment.id,
          razorpayRefundId: gw.refundId,
          amount: refundAmount,
          reason: parsed.data.reason,
          status: gw.status,
          processedById: session!.sub,
          processedAt: gw.status === "PROCESSED" ? new Date() : null,
        },
      });

      await tx.payment.update({
        where: { id: payment.id },
        data: { status: gw.status === "PROCESSED" ? "REFUNDED" : "REFUND_PENDING" },
      });

      await tx.order.update({
        where: { id: order.id },
        data: { status: gw.status === "PROCESSED" ? "REFUNDED" : "REFUND_PENDING" },
      });

      await tx.orderStatusHistory.create({
        data: {
          orderId: order.id,
          fromStatus: order.status,
          toStatus: gw.status === "PROCESSED" ? "REFUNDED" : "REFUND_PENDING",
          note: `Refund of ₹${refundAmount} initiated (${parsed.data.reason})`,
          changedById: session!.sub,
        },
      });

      return created;
    });

    await recordAuditLog({
      shopId: session!.shopId,
      userId: session!.sub,
      action: "PAYMENT_REFUNDED",
      entityType: "Refund",
      entityId: refund.id,
      details: { orderId: order.id, amount: refundAmount, reason: parsed.data.reason },
    });

    return NextResponse.json({ refund: { ...refund, amount: Number(refund.amount) } });
  } catch (err) {
    console.error("Refund error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Refund processing failed." },
      { status: 500 }
    );
  }
}
