import React from "react";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { ShopStorefront } from "@/components/customer/ShopStorefront";

export const dynamic = "force-dynamic";

export default async function ShopPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ session?: string }>;
}) {
  const { slug } = await params;
  const { session: sessionToken } = await searchParams;

  const [shop, allShops] = await Promise.all([
    prisma.shop.findUnique({
      where: { slug, isActive: true },
      include: {
        categories: { where: { isActive: true }, orderBy: { sortOrder: "asc" } },
        services: { where: { isActive: true }, orderBy: { sortOrder: "asc" } },
        pricingRules: {
          where: { isActive: true },
          include: { service: { select: { name: true, code: true } } },
        },
      },
    }),
    prisma.shop.findMany({
      where: { isActive: true },
      select: { slug: true, name: true, city: true },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  if (!shop) {
    notFound();
  }

  let initialSession = null;
  if (sessionToken) {
    const found = await prisma.orderSession.findUnique({ where: { sessionToken } });
    if (found && found.shopId === shop.id && found.expiresAt > new Date()) {
      initialSession = {
        sessionToken: found.sessionToken,
        mobile: found.mobile,
        customerName: found.customerName,
      };
    }
  }

  return (
    <ShopStorefront
      shop={{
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
        operatingHours: shop.operatingHours,
        taxRatePercent: Number(shop.taxRatePercent),
      }}
      categories={shop.categories}
      services={shop.services.map((s) => ({ ...s, basePrice: Number(s.basePrice) }))}
      pricingRules={shop.pricingRules.map((r) => ({
        ...r,
        unitPrice: Number(r.unitPrice),
        doubleSideRate: Number(r.doubleSideRate),
      }))}
      allShops={allShops}
      initialSession={initialSession}
    />
  );
}
