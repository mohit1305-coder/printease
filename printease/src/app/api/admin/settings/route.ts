import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getStaffSession, hasRole } from "@/lib/auth";
import { isRazorpayConfigured } from "@/lib/razorpay";
import { isWhatsAppConfigured } from "@/lib/whatsapp";
import { recordAuditLog } from "@/lib/audit";

const updateSchema = z.object({
  name: z.string().min(2).max(120).optional(),
  tagline: z.string().max(200).optional(),
  description: z.string().max(500).optional(),
  address: z.string().min(3).max(300).optional(),
  city: z.string().min(2).max(100).optional(),
  phone: z.string().min(7).max(30).optional(),
  whatsappNumber: z.string().min(7).max(30).optional(),
  ownerWhatsappNumber: z.string().min(7).max(30).optional(),
  email: z.string().email().optional(),
  gstNumber: z.string().max(30).nullable().optional(),
  taxRatePercent: z.number().min(0).max(28).optional(),
  operatingHours: z.string().max(200).optional(),
  whatsappWelcomeText: z.string().max(1000).nullable().optional(),
});

export async function GET(req: NextRequest) {
  const session = await getStaffSession(req);
  if (!hasRole(session, ["ADMIN", "SUPER_ADMIN"])) {
    return NextResponse.json({ error: "Admin authorization required." }, { status: 403 });
  }

  const shop = await prisma.shop.findUnique({ where: { id: session!.shopId } });
  if (!shop) {
    return NextResponse.json({ error: "Shop not found." }, { status: 404 });
  }

  return NextResponse.json({
    shop: {
      ...shop,
      taxRatePercent: Number(shop.taxRatePercent),
    },
    integrations: {
      razorpayConfigured: isRazorpayConfigured(),
      whatsappConfigured: isWhatsAppConfigured(),
    },
  });
}

export async function PATCH(req: NextRequest) {
  const session = await getStaffSession(req);
  if (!hasRole(session, ["ADMIN", "SUPER_ADMIN"])) {
    return NextResponse.json({ error: "Admin authorization required." }, { status: 403 });
  }

  const body = await req.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid shop settings." }, { status: 400 });
  }

  const updated = await prisma.shop.update({
    where: { id: session!.shopId },
    data: parsed.data,
  });

  await recordAuditLog({
    shopId: session!.shopId,
    userId: session!.sub,
    action: "SHOP_SETTINGS_UPDATED",
    entityType: "Shop",
    entityId: updated.id,
    details: parsed.data,
  });

  return NextResponse.json({
    shop: {
      ...updated,
      taxRatePercent: Number(updated.taxRatePercent),
    },
  });
}
