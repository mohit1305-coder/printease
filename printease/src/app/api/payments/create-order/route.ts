import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createGatewayOrder } from "@/lib/razorpay";

const schema = z.object({
  orderId: z.string().min(1),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Order ID is required." }, { status: 400 });
    }

    const order = await prisma.order.findUnique({
      where: { id: parsed.data.orderId },
      include: { shop: true, payments: true },
    });

    if (!order) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }
    if (order.status !== "PENDING_PAYMENT" && order.status !== "FAILED") {
      return NextResponse.json({ error: "Order is already paid or closed." }, { status: 400 });
    }

    // Reuse existing CREATED payment if present (idempotent retry)
    const existing = order.payments.find((p) => p.status === "CREATED");
    if (existing) {
      return NextResponse.json({
        razorpayOrderId: existing.razorpayOrderId,
        amount: Math.round(Number(existing.amount) * 100),
        currency: existing.currency,
        keyId: process.env.RAZORPAY_KEY_ID || "rzp_test_simulator",
        mode: existing.razorpayOrderId.startsWith("order_sim_") ? "TEST_SIMULATOR" : "LIVE",
        orderNumber: order.orderNumber,
        shopName: order.shop.name,
        customerName: order.customerName,
        customerMobile: order.customerMobile,
      });
    }

    const gatewayOrder = await createGatewayOrder({
      amountInRupees: Number(order.totalAmount),
      currency: order.currency,
      receipt: order.orderNumber,
      notes: {
        orderId: order.id,
        shopId: order.shopId,
      },
    });

    await prisma.payment.create({
      data: {
        orderId: order.id,
        provider: "RAZORPAY",
        razorpayOrderId: gatewayOrder.id,
        idempotencyKey: `pay_${order.id}_${crypto.randomUUID()}`,
        amount: order.totalAmount,
        currency: gatewayOrder.currency,
        status: "CREATED",
      },
    });

    return NextResponse.json({
      razorpayOrderId: gatewayOrder.id,
      amount: gatewayOrder.amount,
      currency: gatewayOrder.currency,
      keyId: gatewayOrder.keyId,
      mode: gatewayOrder.mode,
      orderNumber: order.orderNumber,
      shopName: order.shop.name,
      customerName: order.customerName,
      customerMobile: order.customerMobile,
    });
  } catch (err) {
    console.error("Create Razorpay order error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not initialize payment." },
      { status: 500 }
    );
  }
}
