import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { finalizeVerifiedPayment, verifyRazorpayPaymentSignature } from "@/lib/razorpay";
import { generateQrDataUrl, buildQrReference } from "@/lib/tokens";

const verifySchema = z.object({
  razorpayOrderId: z.string().min(1),
  razorpayPaymentId: z.string().min(1),
  razorpaySignature: z.string().min(1),
  method: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = verifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid payment verification payload." }, { status: 400 });
    }

    const { razorpayOrderId, razorpayPaymentId, razorpaySignature, method } = parsed.data;

    // Never trust client-supplied status: always verify HMAC signature on backend
    const isValid = verifyRazorpayPaymentSignature(
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature
    );

    if (!isValid) {
      return NextResponse.json(
        { error: "Invalid payment signature. Verification rejected." },
        { status: 400 }
      );
    }

    const result = await finalizeVerifiedPayment({
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature,
      method,
      rawPayload: { verifiedVia: "CHECKOUT_CALLBACK" },
    });

    const qrReference = buildQrReference(result.orderId, result.tokenCode);
    const qrDataUrl = await generateQrDataUrl(qrReference);

    return NextResponse.json({
      ok: true,
      orderId: result.orderId,
      tokenCode: result.tokenCode,
      qrDataUrl,
      alreadyProcessed: result.alreadyProcessed,
    });
  } catch (err) {
    console.error("Verify payment error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Payment verification failed." },
      { status: 500 }
    );
  }
}
