import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getStaffSession, hasRole } from "@/lib/auth";

function csvEscape(value: string | number | null | undefined): string {
  const str = String(value ?? "");
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function GET(req: NextRequest) {
  const session = await getStaffSession(req);
  if (!hasRole(session, ["ADMIN", "SUPER_ADMIN"])) {
    return NextResponse.json({ error: "Admin authorization required." }, { status: 403 });
  }

  const orders = await prisma.order.findMany({
    where: { shopId: session!.shopId },
    include: {
      token: true,
      items: true,
      payments: { orderBy: { createdAt: "desc" }, take: 1 },
    },
    orderBy: { createdAt: "desc" },
    take: 1000,
  });

  const headers = [
    "Token ID",
    "Order Number",
    "Customer Name",
    "Customer Mobile",
    "Status",
    "Services",
    "Total Pages",
    "Total Copies",
    "Amount (INR)",
    "Payment Status",
    "Created At",
  ];

  const rows = orders.map((o) => [
    csvEscape(o.token?.tokenCode || "PENDING"),
    csvEscape(o.orderNumber),
    csvEscape(o.customerName),
    csvEscape(o.customerMobile),
    csvEscape(o.status),
    csvEscape(o.items.map((i) => i.serviceName).join(" | ")),
    csvEscape(o.totalPages),
    csvEscape(o.totalCopies),
    csvEscape(Number(o.totalAmount).toFixed(2)),
    csvEscape(o.payments[0]?.status || "UNPAID"),
    csvEscape(o.createdAt.toISOString()),
  ]);

  const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="printease-orders-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
