import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getStaffSession, hasRole } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const session = await getStaffSession(req);
  if (!hasRole(session, ["ADMIN", "STAFF", "SUPER_ADMIN"])) {
    return NextResponse.json({ error: "Authorization required." }, { status: 403 });
  }

  const shopId = session!.shopId;
  const isAdmin = hasRole(session, ["ADMIN", "SUPER_ADMIN"]);

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 86400_000);

  const [orders, totalCustomers, recentItems] = await Promise.all([
    prisma.order.findMany({
      where: { shopId },
      select: {
        id: true,
        status: true,
        totalAmount: true,
        createdAt: true,
      },
    }),
    prisma.customer.count({ where: { shopId } }),
    prisma.orderItem.findMany({
      where: { order: { shopId, createdAt: { gte: thirtyDaysAgo } } },
      select: { serviceName: true, lineTotal: true, copies: true },
    }),
  ]);

  const statusCounts: Record<string, number> = {};
  let todayOrders = 0;
  let todayRevenue = 0;
  let monthlyRevenue = 0;
  let totalRevenue = 0;

  const paidStatuses = new Set(["PAID", "RECEIVED", "PRINTING", "QUALITY_CHECK", "READY_FOR_PICKUP", "DELIVERED"]);

  for (const o of orders) {
    statusCounts[o.status] = (statusCounts[o.status] || 0) + 1;
    const amt = Number(o.totalAmount);
    const isToday = o.createdAt >= startOfToday;
    const isMonth = o.createdAt >= startOfMonth;
    if (isToday) todayOrders += 1;
    if (paidStatuses.has(o.status)) {
      totalRevenue += amt;
      if (isToday) todayRevenue += amt;
      if (isMonth) monthlyRevenue += amt;
    }
  }

  // Last 7 days daily revenue series
  const weeklyMap = new Map<string, { label: string; revenue: number; orders: number }>();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 86400_000);
    const key = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString("en-IN", { weekday: "short" });
    weeklyMap.set(key, { label, revenue: 0, orders: 0 });
  }
  for (const o of orders) {
    const key = o.createdAt.toISOString().slice(0, 10);
    const entry = weeklyMap.get(key);
    if (entry) {
      entry.orders += 1;
      if (paidStatuses.has(o.status)) {
        entry.revenue += Number(o.totalAmount);
      }
    }
  }

  // Popular services
  const serviceTotals = new Map<string, { name: string; count: number; revenue: number }>();
  for (const item of recentItems) {
    const cur = serviceTotals.get(item.serviceName) ?? { name: item.serviceName, count: 0, revenue: 0 };
    cur.count += item.copies;
    cur.revenue += Number(item.lineTotal);
    serviceTotals.set(item.serviceName, cur);
  }
  const popularServices = Array.from(serviceTotals.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  return NextResponse.json({
    kpis: {
      totalOrders: orders.length,
      todayOrders,
      pendingOrders: statusCounts["PENDING_PAYMENT"] || 0,
      paidOrders: statusCounts["PAID"] || 0,
      printingOrders: (statusCounts["PRINTING"] || 0) + (statusCounts["RECEIVED"] || 0) + (statusCounts["QUALITY_CHECK"] || 0),
      readyForPickup: statusCounts["READY_FOR_PICKUP"] || 0,
      deliveredOrders: statusCounts["DELIVERED"] || 0,
      totalCustomers,
      // Financial metrics restricted to ADMIN role
      ...(isAdmin
        ? {
            todayRevenue: Math.round(todayRevenue * 100) / 100,
            monthlyRevenue: Math.round(monthlyRevenue * 100) / 100,
            totalRevenue: Math.round(totalRevenue * 100) / 100,
          }
        : {}),
    },
    statusDistribution: Object.entries(statusCounts).map(([status, count]) => ({ status, count })),
    weeklyChart: Array.from(weeklyMap.values()).map((w) => ({
      ...w,
      revenue: isAdmin ? Math.round(w.revenue * 100) / 100 : 0,
    })),
    popularServices: popularServices.map((s) => ({
      ...s,
      revenue: isAdmin ? Math.round(s.revenue * 100) / 100 : 0,
    })),
  });
}
