import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const shops = await prisma.shop.findMany({
    where: { isActive: true },
    select: {
      id: true,
      slug: true,
      name: true,
      tagline: true,
      city: true,
      address: true,
      phone: true,
      whatsappNumber: true,
      operatingHours: true,
      taxRatePercent: true,
      currency: true,
    },
    orderBy: { createdAt: "asc" },
  });
  return NextResponse.json({ shops });
}
