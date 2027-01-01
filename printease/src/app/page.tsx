import React from "react";
import { prisma } from "@/lib/prisma";
import { ShopStorefront } from "@/components/customer/ShopStorefront";

export const dynamic = "force-dynamic";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ session?: string }>;
}) {
  const { session: sessionToken } = await searchParams;

  const [shop, allShops] = await Promise.all([
    prisma.shop.findFirst({
      where: { slug: "printease-studio", isActive: true },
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
    return (
      <div className="flex min-h-screen items-center justify-center p-8 text-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">PrintEase Database Not Seeded</h1>
          <p className="mt-2 text-sm text-slate-600">
            Run <code className="rounded bg-slate-100 px-2 py-1">npm run db:setup</code> to initialize shops and services.
          </p>
        </div>
      </div>
    );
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
