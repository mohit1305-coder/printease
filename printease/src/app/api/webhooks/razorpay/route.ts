import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { finalizeVerifiedPayment, verifyRazorpayWebhookSignature } from "@/lib/razorpay";

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const signature = req.headers.get("x-razorpay-signature");

  if (!verifyRazorpayWebhookSignature(rawBody, signature)) {
    return NextResponse.json({ error: "Invalid webhook signature." }, { status: 400 });
  }

  try {
    const payload = JSON.parse(rawBody) as {
      event?: string;
      payload?: {
        payment?: {
          entity?: {
            id?: string;
            order_id?: string;
            method?: string;
            status?: string;
          };
        };
      };
    };

    const eventType = payload.event || "unknown";
    const paymentEntity = payload.payload?.payment?.entity;
    const eventId =
      req.headers.get("x-razorpay-event-id") ||
      `${eventType}:${paymentEntity?.id || paymentEntity?.order_id || Date.now()}`;

    // Idempotency check in PaymentWebhooks
    const existingWebhook = await prisma.paymentWebhook.findUnique({ where: { eventId } });
    if (existingWebhook?.processed) {
      return NextResponse.json({ ok: true, duplicate: true });
    }

    const webhookLog = await prisma.paymentWebhook.upsert({
      where: { eventId },
      update: {},
      create: {
        provider: "RAZORPAY",
        eventId,
        eventType,
        signature,
        payload: payload as Prisma.InputJsonValue,
        processed: false,
      },
    });

    if (
      (eventType === "payment.captured" || eventType === "order.paid") &&
      paymentEntity?.order_id &&
      paymentEntity?.id
    ) {
      await finalizeVerifiedPayment({
        razorpayOrderId: paymentEntity.order_id,
        razorpayPaymentId: paymentEntity.id,
        method: paymentEntity.method?.toUpperCase(),
        rawPayload: payload as Record<string, unknown>,
      });
    }

    await prisma.paymentWebhook.update({
      where: { id: webhookLog.id },
      data: { processed: true, processedAt: new Date() },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Razorpay webhook error:", err);
    return NextResponse.json({ error: "Webhook processing failed." }, { status: 500 });
  }
}
