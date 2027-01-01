import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getStaffSession, hasRole } from "@/lib/auth";
import { extractTokenFromQrOrInput } from "@/lib/tokens";

export async function POST(req: NextRequest) {
  const session = await getStaffSession(req);
  if (!hasRole(session, ["ADMIN", "STAFF", "SUPER_ADMIN"])) {
    return NextResponse.json({ error: "Authorized staff login required." }, { status: 403 });
  }

  try {
    const body = (await req.json()) as { tokenInput?: string };
    if (!body.tokenInput) {
      return NextResponse.json({ error: "Enter a token ID or scan a QR code." }, { status: 400 });
    }

    const tokenCode = extractTokenFromQrOrInput(body.tokenInput);
    const token = await prisma.orderToken.findUnique({
      where: { tokenCode },
      include: {
        order: {
          include: {
            items: true,
            files: { select: { id: true, displayName: true, detectedPages: true, manualPages: true } },
            payments: { where: { status: "CAPTURED" }, take: 1 },
            pickupRecord: { include: { employee: { include: { user: { select: { name: true } } } } } },
          },
        },
      },
    });

    if (!token || token.order.shopId !== session!.shopId) {
      return NextResponse.json({ error: `Token "${tokenCode}" not found for this shop.` }, { status: 404 });
    }

    const isPaid = token.order.payments.length > 0 && token.order.status !== "PENDING_PAYMENT";
    const isReady = token.order.status === "READY_FOR_PICKUP";
    const isAlreadyDelivered = token.isRedeemed || token.order.status === "DELIVERED";

    return NextResponse.json({
      verification: {
        tokenCode: token.tokenCode,
        orderId: token.order.id,
        orderNumber: token.order.orderNumber,
        customerName: token.order.customerName,
        customerMobile: token.order.customerMobile,
        status: token.order.status,
        totalPages: token.order.totalPages,
        totalCopies: token.order.totalCopies,
        totalAmount: Number(token.order.totalAmount),
        isPaid,
        isReady,
        isAlreadyDelivered,
        canDeliver: isPaid && isReady && !isAlreadyDelivered,
        pickupRecord: token.order.pickupRecord,
        items: token.order.items.map((i) => ({
          id: i.id,
          serviceName: i.serviceName,
          fileName: i.fileName,
          colorMode: i.colorMode,
          paperSize: i.paperSize,
          printSide: i.printSide,
          pages: i.pages,
          copies: i.copies,
        })),
      },
    });
  } catch (err) {
    console.error("Pickup verify error:", err);
    return NextResponse.json({ error: "Token verification failed." }, { status: 500 });
  }
}
