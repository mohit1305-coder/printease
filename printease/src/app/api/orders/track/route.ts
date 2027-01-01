import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCustomerSession, normalizeMobile } from "@/lib/auth";
import { extractTokenFromQrOrInput, generateQrDataUrl } from "@/lib/tokens";

export async function GET(req: NextRequest) {
  const tokenParam = req.nextUrl.searchParams.get("token");
  const mobileParam = req.nextUrl.searchParams.get("mobile");

  if (!tokenParam) {
    return NextResponse.json({ error: "Token ID is required." }, { status: 400 });
  }

  const tokenCode = extractTokenFromQrOrInput(tokenParam);
  const tokenRecord = await prisma.orderToken.findUnique({
    where: { tokenCode },
    include: {
      order: {
        include: {
          shop: {
            select: {
              name: true,
              slug: true,
              address: true,
              city: true,
              phone: true,
              operatingHours: true,
            },
          },
          items: true,
          payments: { orderBy: { createdAt: "desc" }, take: 1 },
          statusHistory: { orderBy: { createdAt: "asc" } },
          pickupRecord: true,
        },
      },
    },
  });

  if (!tokenRecord) {
    return NextResponse.json({ error: "Order token not found." }, { status: 404 });
  }

  const customerSession = await getCustomerSession(req);
  const matchesSession =
    customerSession && customerSession.customerId === tokenRecord.order.customerId;
  const normalizedMobile = mobileParam ? normalizeMobile(mobileParam) : "";
  const matchesMobile =
    normalizedMobile.length >= 10 &&
    tokenRecord.order.customerMobile.endsWith(normalizedMobile.slice(-10));

  if (!matchesSession && !matchesMobile) {
    return NextResponse.json(
      { error: "Please provide the registered mobile number for this order token." },
      { status: 403 }
    );
  }

  const qrDataUrl = await generateQrDataUrl(tokenRecord.qrReference);

  return NextResponse.json({
    order: {
      id: tokenRecord.order.id,
      orderNumber: tokenRecord.order.orderNumber,
      status: tokenRecord.order.status,
      customerName: tokenRecord.order.customerName,
      totalPages: tokenRecord.order.totalPages,
      totalCopies: tokenRecord.order.totalCopies,
      subtotalAmount: Number(tokenRecord.order.subtotalAmount),
      taxAmount: Number(tokenRecord.order.taxAmount),
      totalAmount: Number(tokenRecord.order.totalAmount),
      currency: tokenRecord.order.currency,
      createdAt: tokenRecord.order.createdAt,
      shop: tokenRecord.order.shop,
      token: {
        tokenCode: tokenRecord.tokenCode,
        isRedeemed: tokenRecord.isRedeemed,
        redeemedAt: tokenRecord.redeemedAt,
        qrDataUrl,
      },
      items: tokenRecord.order.items.map((i) => ({
        ...i,
        unitPrice: Number(i.unitPrice),
        addonAmount: Number(i.addonAmount),
        lineTotal: Number(i.lineTotal),
      })),
      payment: tokenRecord.order.payments[0]
        ? {
            status: tokenRecord.order.payments[0].status,
            method: tokenRecord.order.payments[0].method,
            razorpayPaymentId: tokenRecord.order.payments[0].razorpayPaymentId,
            verifiedAt: tokenRecord.order.payments[0].verifiedAt,
          }
        : null,
      statusHistory: tokenRecord.order.statusHistory,
      pickupRecord: tokenRecord.order.pickupRecord,
    },
  });
}
