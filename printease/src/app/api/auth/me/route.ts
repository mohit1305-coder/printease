import { NextRequest, NextResponse } from "next/server";
import { getCustomerSession, getStaffSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  const staff = await getStaffSession(req);
  const customer = await getCustomerSession(req);

  let shop = null;
  if (staff?.shopId) {
    shop = await prisma.shop.findUnique({
      where: { id: staff.shopId },
      select: { id: true, slug: true, name: true },
    });
  }

  return NextResponse.json({
    staff: staff ? { ...staff, shopSlug: shop?.slug, shopName: shop?.name } : null,
    customer,
  });
}
