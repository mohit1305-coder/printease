import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { generateOtpCode, getClientIp, hashOtp, normalizeMobile } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { sendWhatsAppMessage } from "@/lib/whatsapp";

const schema = z.object({
  shopSlug: z.string().min(1).default("printease-studio"),
  mobile: z.string().min(10).max(15),
});

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  try {
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Enter a valid mobile number." }, { status: 400 });
    }

    const mobile = normalizeMobile(parsed.data.mobile);
    if (mobile.length < 10) {
      return NextResponse.json({ error: "Mobile number must have at least 10 digits." }, { status: 400 });
    }

    const rl = checkRateLimit(`otp:${ip}:${mobile}`, 5, 10 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `OTP rate limit reached. Try again in ${rl.retryAfterSeconds}s.` },
        { status: 429 }
      );
    }

    const shop = await prisma.shop.findUnique({ where: { slug: parsed.data.shopSlug } });
    if (!shop) {
      return NextResponse.json({ error: "Shop not found." }, { status: 404 });
    }

    const otp = generateOtpCode();
    const otpHash = hashOtp(mobile, otp);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    await prisma.otpVerification.create({
      data: {
        shopId: shop.id,
        mobile,
        otpHash,
        expiresAt,
      },
    });

    await sendWhatsAppMessage({
      shopId: shop.id,
      fromNumber: shop.whatsappNumber,
      toNumber: mobile,
      templateName: "customer_otp",
      body: `Your ${shop.name} verification OTP is ${otp}. Valid for 10 minutes. Do not share it with anyone.`,
      metadata: { purpose: "OTP_VERIFICATION" },
    });

    return NextResponse.json({
      ok: true,
      mobile,
      message: "OTP dispatched via WhatsApp.",
      // Exposed only in non-production environments for local/automated testing
      ...(process.env.NODE_ENV !== "production" ? { devOtp: otp } : {}),
    });
  } catch (err) {
    console.error("OTP request error:", err);
    return NextResponse.json({ error: "Could not send OTP." }, { status: 500 });
  }
}
