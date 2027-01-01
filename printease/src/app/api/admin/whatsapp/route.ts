import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getStaffSession, hasRole } from "@/lib/auth";
import { isWhatsAppConfigured } from "@/lib/whatsapp";

export async function GET(req: NextRequest) {
  const session = await getStaffSession(req);
  if (!hasRole(session, ["ADMIN", "STAFF", "SUPER_ADMIN"])) {
    return NextResponse.json({ error: "Authorization required." }, { status: 403 });
  }

  const [shop, messages, sessions] = await Promise.all([
    prisma.shop.findUnique({
      where: { id: session!.shopId },
      select: {
        slug: true,
        name: true,
        whatsappNumber: true,
        ownerWhatsappNumber: true,
        whatsappWelcomeText: true,
      },
    }),
    prisma.whatsAppMessage.findMany({
      where: { shopId: session!.shopId },
      orderBy: { createdAt: "desc" },
      take: 60,
    }),
    prisma.orderSession.findMany({
      where: { shopId: session!.shopId },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
  ]);

  return NextResponse.json({
    shop,
    configured: isWhatsAppConfigured(),
    messages,
    sessions,
  });
}
