import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { OrderStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getCustomerSession, getStaffSession, hasRole } from "@/lib/auth";
import { createSignedDownloadUrl } from "@/lib/storage";
import { sendOrderStatusWhatsAppNotification } from "@/lib/whatsapp";
import { recordAuditLog } from "@/lib/audit";

const patchSchema = z.object({
  status: z.enum([
    "RECEIVED",
    "PRINTING",
    "QUALITY_CHECK",
    "READY_FOR_PICKUP",
    "CANCELLED",
  ]),
  note: z.string().max(300).optional(),
  assignedStaffId: z.string().optional(),
});

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const staff = await getStaffSession(req);
  const customer = await getCustomerSession(req);

  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      shop: true,
      token: true,
      items: true,
      files: true,
      payments: { orderBy: { createdAt: "desc" } },
      statusHistory: { orderBy: { createdAt: "asc" } },
      pickupRecord: { include: { employee: { include: { user: { select: { name: true } } } } } },
      refunds: true,
    },
  });

  if (!order) {
    return NextResponse.json({ error: "Order not found." }, { status: 404 });
  }

  const isStaff = hasRole(staff, ["ADMIN", "STAFF", "SUPER_ADMIN"]) && staff?.shopId === order.shopId;
  const isOwnerCustomer = customer && customer.customerId === order.customerId;

  if (!isStaff && !isOwnerCustomer) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 403 });
  }

  return NextResponse.json({
    order: {
      ...order,
      subtotalAmount: Number(order.subtotalAmount),
      taxAmount: Number(order.taxAmount),
      totalAmount: Number(order.totalAmount),
      items: order.items.map((i) => ({
        ...i,
        unitPrice: Number(i.unitPrice),
        addonAmount: Number(i.addonAmount),
        lineTotal: Number(i.lineTotal),
      })),
      files: order.files.map((f) => ({
        ...f,
        downloadUrl: createSignedDownloadUrl(f.id, 1800),
      })),
      payments: order.payments.map((p) => ({ ...p, amount: Number(p.amount) })),
      refunds: order.refunds.map((r) => ({ ...r, amount: Number(r.amount) })),
    },
  });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const staff = await getStaffSession(req);
  if (!hasRole(staff, ["ADMIN", "STAFF", "SUPER_ADMIN"])) {
    return NextResponse.json({ error: "Staff or Admin login required." }, { status: 403 });
  }

  const { id } = await context.params;
  const order = await prisma.order.findFirst({
    where: { id, shopId: staff!.shopId },
  });
  if (!order) {
    return NextResponse.json({ error: "Order not found." }, { status: 404 });
  }

  if (order.status === "PENDING_PAYMENT") {
    return NextResponse.json(
      { error: "Cannot move unpaid order into printing workflow before payment verification." },
      { status: 400 }
    );
  }

  const body = await req.json();
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid status update payload." }, { status: 400 });
  }

  const updated = await prisma.$transaction(async (tx) => {
    const nextOrder = await tx.order.update({
      where: { id },
      data: {
        status: parsed.data.status as OrderStatus,
        ...(parsed.data.assignedStaffId ? { assignedStaffId: parsed.data.assignedStaffId } : {}),
      },
    });

    await tx.orderStatusHistory.create({
      data: {
        orderId: id,
        fromStatus: order.status,
        toStatus: parsed.data.status as OrderStatus,
        note: parsed.data.note || `Updated to ${parsed.data.status}`,
        changedById: staff!.sub,
      },
    });

    return nextOrder;
  });

  await recordAuditLog({
    shopId: staff!.shopId,
    userId: staff!.sub,
    action: "ORDER_STATUS_UPDATED",
    entityType: "Order",
    entityId: id,
    details: { fromStatus: order.status, toStatus: parsed.data.status },
  });

  try {
    await sendOrderStatusWhatsAppNotification(id, parsed.data.status);
  } catch (err) {
    console.error("Status WhatsApp notification error:", err);
  }

  return NextResponse.json({ order: updated });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const customer = await getCustomerSession(req);
  const staff = await getStaffSession(req);

  const order = await prisma.order.findUnique({ where: { id } });
  if (!order) {
    return NextResponse.json({ error: "Order not found." }, { status: 404 });
  }

  const isAdmin = hasRole(staff, ["ADMIN", "SUPER_ADMIN"]) && staff?.shopId === order.shopId;
  const isOwnerCustomer = customer && customer.customerId === order.customerId;

  if (!isAdmin && !isOwnerCustomer) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 403 });
  }

  if (order.status !== "PENDING_PAYMENT") {
    return NextResponse.json(
      { error: "Only unpaid orders can be cancelled directly. Use refunds for paid orders." },
      { status: 400 }
    );
  }

  const cancelled = await prisma.$transaction(async (tx) => {
    const next = await tx.order.update({
      where: { id },
      data: { status: "CANCELLED" },
    });
    await tx.orderStatusHistory.create({
      data: {
        orderId: id,
        fromStatus: order.status,
        toStatus: "CANCELLED",
        note: isAdmin ? "Cancelled by shop admin" : "Cancelled by customer before payment",
      },
    });
    return next;
  });

  return NextResponse.json({ ok: true, order: cancelled });
}
