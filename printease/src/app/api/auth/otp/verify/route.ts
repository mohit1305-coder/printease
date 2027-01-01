import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  createCustomerSessionToken,
  CUSTOMER_COOKIE_NAME,
  getClientIp,
  hashOtp,
  normalizeMobile,
} from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";

const schema = z.object({
  shopSlug: z.string().min(1).default("printease-studio"),
  mobile: z.string().min(10).max(15),
  otp: z.string().length(6),
  name: z.string().min(1).max(100).optional(),
});

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const rl = checkRateLimit(`otp_verify:${ip}`, 20, 10 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many verification attempts." }, { status: 429 });
  }

  try {
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Provide a valid 6-digit OTP and mobile number." }, { status: 400 });
    }

    const mobile = normalizeMobile(parsed.data.mobile);
    const shop = await prisma.shop.findUnique({ where: { slug: parsed.data.shopSlug } });
    if (!shop) {
      return NextResponse.json({ error: "Shop not found." }, { status: 404 });
    }

    const latestOtp = await prisma.otpVerification.findFirst({
      where: {
        shopId: shop.id,
        mobile,
        verifiedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: "desc" },
    });

    if (!latestOtp) {
      return NextResponse.json({ error: "OTP expired or not requested." }, { status: 400 });
    }

    if (latestOtp.attempts >= 5) {
      return NextResponse.json({ error: "Maximum OTP attempts exceeded. Request a new OTP." }, { status: 429 });
    }

    const expectedHash = hashOtp(mobile, parsed.data.otp);
    const match = crypto.timingSafeEqual(Buffer.from(latestOtp.otpHash), Buffer.from(expectedHash));

    if (!match) {
      await prisma.otpVerification.update({
        where: { id: latestOtp.id },
        data: { attempts: { increment: 1 } },
      });
      return NextResponse.json({ error: "Incorrect OTP code." }, { status: 401 });
    }

    await prisma.otpVerification.update({
      where: { id: latestOtp.id },
      data: { verifiedAt: new Date() },
    });

    const customer = await prisma.customer.upsert({
      where: { shopId_mobile: { shopId: shop.id, mobile } },
      update: {
        isVerified: true,
        ...(parsed.data.name ? { name: parsed.data.name.trim() } : {}),
      },
      create: {
        shopId: shop.id,
        mobile,
        name: parsed.data.name?.trim() || "Guest Customer",
        isVerified: true,
      },
    });

    const sessionToken = createCustomerSessionToken({
      customerId: customer.id,
      shopId: shop.id,
      mobile: customer.mobile,
      name: customer.name,
    });

    const res = NextResponse.json({
      ok: true,
      customer: {
        id: customer.id,
        name: customer.name,
        mobile: customer.mobile,
        shopId: shop.id,
      },
    });

    res.cookies.set(CUSTOMER_COOKIE_NAME, sessionToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 72 * 3600,
    });

    return res;
  } catch (err) {
    console.error("OTP verify error:", err);
    return NextResponse.json({ error: "OTP verification failed." }, { status: 500 });
  }
}
