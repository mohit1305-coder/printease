import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getStaffSession, hasRole } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const session = await getStaffSession(req);
  if (!hasRole(session, ["ADMIN", "SUPER_ADMIN"])) {
    return NextResponse.json({ error: "Admin authorization required." }, { status: 403 });
  }

  const q = req.nextUrl.searchParams.get("q")?.trim() || "";
  const customers = await prisma.customer.findMany({
    where: {
      shopId: session!.shopId,
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { mobile: { contains: q } },
              { email: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    include: {
      _count: { select: { orders: true } },
      orders: {
        select: { totalAmount: true, status: true },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return NextResponse.json({
    customers: customers.map((c) => ({
      id: c.id,
      name: c.name,
      mobile: c.mobile,
      email: c.email,
      isVerified: c.isVerified,
      lastOrderAt: c.lastOrderAt,
      createdAt: c.createdAt,
      orderCount: c._count.orders,
      totalSpent: c.orders
        .filter((o) => o.status !== "PENDING_PAYMENT" && o.status !== "CANCELLED")
        .reduce((acc, o) => acc + Number(o.totalAmount), 0),
    })),
  });
}
