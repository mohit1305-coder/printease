import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isRazorpayConfigured } from "@/lib/razorpay";
import { isWhatsAppConfigured } from "@/lib/whatsapp";

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({
      status: "ok",
      database: "connected",
      integrations: {
        razorpay: isRazorpayConfigured() ? "live" : "test_simulator",
        whatsapp: isWhatsAppConfigured() ? "cloud_api" : "mock_simulator",
      },
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return NextResponse.json(
      {
        status: "degraded",
        database: "disconnected",
        error: err instanceof Error ? err.message : "Database check failed",
      },
      { status: 503 }
    );
  }
}
