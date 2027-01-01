import crypto from "crypto";
import { OrderStatus, PaymentStatus, Prisma } from "@prisma/client";
import { getEnv } from "./env";
import { prisma } from "./prisma";
import { issueUniqueOrderTokenTx } from "./tokens";
import { sendOrderPaidWhatsAppNotifications } from "./whatsapp";
import { recordAuditLog } from "./audit";

export function isRazorpayConfigured(): boolean {
  const env = getEnv();
  return Boolean(env.razorpayKeyId && env.razorpayKeySecret);
}

/**
 * Returns the HMAC secret used for Razorpay signatures.
 * In local test/dev mode without live Razorpay keys, uses a deterministic test secret.
 */
function getEffectiveRazorpaySecret(): string {
  const env = getEnv();
  return env.razorpayKeySecret || "printease-razorpay-test-secret";
}

export function createRazorpayTestSignature(razorpayOrderId: string, razorpayPaymentId: string): string {
  return crypto
    .createHmac("sha256", getEffectiveRazorpaySecret())
    .update(`${razorpayOrderId}|${razorpayPaymentId}`)
    .digest("hex");
}

export function verifyRazorpayPaymentSignature(
  razorpayOrderId: string,
  razorpayPaymentId: string,
  signature: string
): boolean {
  const expected = createRazorpayTestSignature(razorpayOrderId, razorpayPaymentId);
  const sigBuf = Buffer.from(signature);
  const expBuf = Buffer.from(expected);
  return sigBuf.length === expBuf.length && crypto.timingSafeEqual(sigBuf, expBuf);
}

export function verifyRazorpayWebhookSignature(rawBody: string, signature: string | null): boolean {
  const env = getEnv();
  const secret = env.razorpayWebhookSecret || getEffectiveRazorpaySecret();
  if (!signature) return false;
  const expected = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
  const sigBuf = Buffer.from(signature);
  const expBuf = Buffer.from(expected);
  return sigBuf.length === expBuf.length && crypto.timingSafeEqual(sigBuf, expBuf);
}

export async function createGatewayOrder(params: {
  amountInRupees: number;
  currency: string;
  receipt: string;
  notes?: Record<string, string>;
}): Promise<{ id: string; amount: number; currency: string; mode: "LIVE" | "TEST_SIMULATOR"; keyId: string }> {
  const env = getEnv();
  const amountPaise = Math.round(params.amountInRupees * 100);

  if (env.razorpayKeyId && env.razorpayKeySecret) {
    const auth = Buffer.from(`${env.razorpayKeyId}:${env.razorpayKeySecret}`).toString("base64");
    const res = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: `Basic ${auth}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency: params.currency,
        receipt: params.receipt,
        notes: params.notes ?? {},
      }),
    });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Razorpay create order failed: ${text}`);
    }
    const data = (await res.json()) as { id: string; amount: number; currency: string };
    return {
      id: data.id,
      amount: data.amount,
      currency: data.currency,
      mode: "LIVE",
      keyId: env.razorpayKeyId,
    };
  }

  // Test simulator order when Razorpay API credentials are unavailable
  return {
    id: `order_sim_${crypto.randomBytes(8).toString("hex")}`,
    amount: amountPaise,
    currency: params.currency,
    mode: "TEST_SIMULATOR",
    keyId: "rzp_test_simulator",
  };
}

export async function createGatewayRefund(params: {
  razorpayPaymentId: string;
  amountInRupees: number;
  reason: string;
}): Promise<{ refundId: string; status: "PROCESSED" | "PENDING" }> {
  const env = getEnv();
  if (env.razorpayKeyId && env.razorpayKeySecret && !params.razorpayPaymentId.startsWith("pay_sim_") && !params.razorpayPaymentId.startsWith("pay_demo_")) {
    const auth = Buffer.from(`${env.razorpayKeyId}:${env.razorpayKeySecret}`).toString("base64");
    const res = await fetch(`https://api.razorpay.com/v1/payments/${params.razorpayPaymentId}/refund`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${auth}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: Math.round(params.amountInRupees * 100),
        notes: { reason: params.reason },
      }),
    });
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Razorpay refund failed: ${errText}`);
    }
    const json = (await res.json()) as { id: string };
    return { refundId: json.id, status: "PROCESSED" };
  }

  return {
    refundId: `rfnd_sim_${crypto.randomBytes(8).toString("hex")}`,
    status: "PROCESSED",
  };
}

/**
 * Atomically marks a payment CAPTURED, transitions the order to PAID,
 * issues a unique token PE-YYYY-NNNNNN, and dispatches WhatsApp notifications.
 * Safe against duplicate calls (idempotent).
 */
export async function finalizeVerifiedPayment(params: {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature?: string;
  method?: string;
  rawPayload?: Record<string, unknown>;
}) {
  const result = await prisma.$transaction(async (tx) => {
    const payment = await tx.payment.findUnique({
      where: { razorpayOrderId: params.razorpayOrderId },
      include: { order: { include: { token: true } } },
    });

    if (!payment) {
      throw new Error(`Payment record not found for Razorpay order ${params.razorpayOrderId}`);
    }

    // Idempotent exit if already verified
    if (payment.status === PaymentStatus.CAPTURED && payment.order.token) {
      return {
        alreadyProcessed: true,
        orderId: payment.orderId,
        tokenCode: payment.order.token.tokenCode,
        payment,
      };
    }

    const updatedPayment = await tx.payment.update({
      where: { id: payment.id },
      data: {
        razorpayPaymentId: params.razorpayPaymentId,
        razorpaySignature: params.razorpaySignature ?? payment.razorpaySignature,
        method: params.method ?? payment.method ?? "UPI",
        status: PaymentStatus.CAPTURED,
        verifiedAt: new Date(),
        rawPayload: (params.rawPayload ?? {}) as Prisma.InputJsonValue,
      },
    });

    const token = await issueUniqueOrderTokenTx(tx, payment.order.shopId, payment.orderId);

    const prevStatus = payment.order.status;
    if (prevStatus === OrderStatus.PENDING_PAYMENT || prevStatus === OrderStatus.FAILED) {
      await tx.order.update({
        where: { id: payment.orderId },
        data: { status: OrderStatus.PAID },
      });

      await tx.orderStatusHistory.create({
        data: {
          orderId: payment.orderId,
          fromStatus: prevStatus,
          toStatus: OrderStatus.PAID,
          note: `Payment verified (${params.razorpayPaymentId}) · Token ${token.tokenCode} generated`,
        },
      });
    }

    // Extend uploaded files expiry permanently once paid
    await tx.uploadedFile.updateMany({
      where: { orderId: payment.orderId },
      data: { expiresAt: null },
    });

    return {
      alreadyProcessed: false,
      orderId: payment.orderId,
      shopId: payment.order.shopId,
      tokenCode: token.tokenCode,
      payment: updatedPayment,
    };
  });

  if (!result.alreadyProcessed) {
    await recordAuditLog({
      shopId: result.shopId,
      action: "PAYMENT_VERIFIED",
      entityType: "Order",
      entityId: result.orderId,
      details: {
        razorpayOrderId: params.razorpayOrderId,
        razorpayPaymentId: params.razorpayPaymentId,
        tokenCode: result.tokenCode,
      },
    });

    // Dispatch automated WhatsApp confirmations (non-blocking error handling)
    try {
      await sendOrderPaidWhatsAppNotifications(result.orderId);
    } catch (err) {
      console.error("WhatsApp post-payment notification error:", err);
    }
  }

  return result;
}
