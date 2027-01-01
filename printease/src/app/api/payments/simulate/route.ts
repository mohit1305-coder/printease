import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  createRazorpayTestSignature,
  finalizeVerifiedPayment,
  isRazorpayConfigured,
  verifyRazorpayPaymentSignature,
} from "@/lib/razorpay";
import { buildQrReference, generateQrDataUrl } from "@/lib/tokens";

const schema = z.object({
  razorpayOrderId: z.string().startsWith("order_sim_"),
  method: z.enum(["UPI", "GPAY", "PHONEPE", "CARD", "NETBANKING"]).default("UPI"),
});

/**
 * Development-only Razorpay Test Simulator settlement route.
 * Explicitly disabled when production mode is active or live Razorpay keys are configured.
 */
export async function POST(req: NextRequest) {
  if (process.env.NODE_ENV === "production" || isRazorpayConfigured()) {
    return NextResponse.json(
      { error: "Payment simulation is disabled in production or live Razorpay mode." },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid test simulator payload." }, { status: 400 });
    }

    const razorpayPaymentId = `pay_sim_${crypto.randomBytes(8).toString("hex")}`;
    const razorpaySignature = createRazorpayTestSignature(
      parsed.data.razorpayOrderId,
      razorpayPaymentId
    );

    // Run through the exact same HMAC verification & atomic finalization pipeline
    if (!verifyRazorpayPaymentSignature(parsed.data.razorpayOrderId, razorpayPaymentId, razorpaySignature)) {
      return NextResponse.json({ error: "Signature verification failed." }, { status: 500 });
    }

    const result = await finalizeVerifiedPayment({
      razorpayOrderId: parsed.data.razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature,
      method: parsed.data.method,
      rawPayload: { verifiedVia: "TEST_SIMULATOR", method: parsed.data.method },
    });

    const qrDataUrl = await generateQrDataUrl(buildQrReference(result.orderId, result.tokenCode));

    return NextResponse.json({
      ok: true,
      mode: "TEST_SIMULATOR",
      orderId: result.orderId,
      tokenCode: result.tokenCode,
      razorpayPaymentId,
      qrDataUrl,
    });
  } catch (err) {
    console.error("Test simulator payment error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Test payment failed." },
      { status: 500 }
    );
  }
}
