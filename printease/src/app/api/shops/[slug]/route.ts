import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const sessionToken = req.nextUrl.searchParams.get("session");

  const shop = await prisma.shop.findUnique({
    where: { slug, isActive: true },
    include: {
      categories: {
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
      },
      services: {
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
      },
      pricingRules: {
        where: { isActive: true },
      },
    },
  });

  if (!shop) {
    return NextResponse.json({ error: "Shop not found" }, { status: 404 });
  }

  let orderSession = null;
  if (sessionToken) {
    const found = await prisma.orderSession.findUnique({
      where: { sessionToken },
    });
    if (found && found.shopId === shop.id && found.expiresAt > new Date()) {
      orderSession = {
        sessionToken: found.sessionToken,
        mobile: found.mobile,
        customerName: found.customerName,
        expiresAt: found.expiresAt,
      };
    }
  }

  return NextResponse.json({
    shop: {
      id: shop.id,
      slug: shop.slug,
      name: shop.name,
      tagline: shop.tagline,
      description: shop.description,
      address: shop.address,
      city: shop.city,
      phone: shop.phone,
      whatsappNumber: shop.whatsappNumber,
      email: shop.email,
      taxRatePercent: Number(shop.taxRatePercent),
      currency: shop.currency,
      operatingHours: shop.operatingHours,
    },
    categories: shop.categories,
    services: shop.services.map((s) => ({
      ...s,
      basePrice: Number(s.basePrice),
    })),
    pricingRules: shop.pricingRules.map((r) => ({
      ...r,
      unitPrice: Number(r.unitPrice),
      doubleSideRate: Number(r.doubleSideRate),
    })),
    orderSession,
  });
}
