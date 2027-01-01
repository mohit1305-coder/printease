import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getStaffSession, hasRole } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const session = await getStaffSession(req);
  if (!hasRole(session, ["ADMIN", "SUPER_ADMIN"])) {
    return NextResponse.json({ error: "Admin authorization required." }, { status: 403 });
  }

  const [payments, refunds] = await Promise.all([
    prisma.payment.findMany({
      where: { order: { shopId: session!.shopId } },
      include: {
        order: {
          select: {
            id: true,
            orderNumber: true,
            customerName: true,
            customerMobile: true,
            status: true,
            token: { select: { tokenCode: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    prisma.refund.findMany({
      where: { order: { shopId: session!.shopId } },
      include: {
        order: { select: { orderNumber: true, customerName: true, token: { select: { tokenCode: true } } } },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
  ]);

  return NextResponse.json({
    payments: payments.map((p) => ({ ...p, amount: Number(p.amount) })),
    refunds: refunds.map((r) => ({ ...r, amount: Number(r.amount) })),
  });
}
