import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { generateQrDataUrl } from "@/lib/tokens";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  // Support lookup by orderId OR tokenCode
  const order = await prisma.order.findFirst({
    where: {
      OR: [{ id }, { token: { tokenCode: id.toUpperCase() } }],
    },
    include: {
      shop: true,
      token: true,
      items: true,
      payments: { where: { status: "CAPTURED" }, take: 1 },
    },
  });

  if (!order || !order.token) {
    return NextResponse.json({ error: "Confirmed order receipt not found." }, { status: 404 });
  }

  const qrDataUrl = await generateQrDataUrl(order.token.qrReference);

  return NextResponse.json({
    receipt: {
      shopName: order.shop.name,
      shopAddress: `${order.shop.address}, ${order.shop.city}`,
      shopPhone: order.shop.phone,
      gstNumber: order.shop.gstNumber,
      customerName: order.customerName,
      tokenCode: order.token.tokenCode,
      orderNumber: order.orderNumber,
      orderDate: order.createdAt,
      status: order.status,
      subtotalAmount: Number(order.subtotalAmount),
      taxAmount: Number(order.taxAmount),
      totalAmount: Number(order.totalAmount),
      currency: order.currency,
      paymentStatus: order.payments[0]?.status || "CAPTURED",
      transactionId: order.payments[0]?.razorpayPaymentId || null,
      paymentMethod: order.payments[0]?.method || "ONLINE",
      qrDataUrl,
      collectionInstructions: `Present token ${order.token.tokenCode} or scan this QR code at the ${order.shop.name} pickup counter.`,
      items: order.items.map((i) => ({
        serviceName: i.serviceName,
        fileName: i.fileName,
        colorMode: i.colorMode,
        paperSize: i.paperSize,
        printSide: i.printSide,
        pages: i.pages,
        copies: i.copies,
        lineTotal: Number(i.lineTotal),
      })),
    },
  });
}
