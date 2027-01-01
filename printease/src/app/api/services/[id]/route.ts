import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getStaffSession, hasRole } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

const updateSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  description: z.string().max(400).optional(),
  categoryId: z.string().optional(),
  pricingUnit: z.enum(["PER_PAGE", "PER_SET", "PER_FILE", "FLAT"]).optional(),
  basePrice: z.number().min(0).optional(),
  supportsColor: z.boolean().optional(),
  supportsPaper: z.boolean().optional(),
  supportsDouble: z.boolean().optional(),
  isAddon: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getStaffSession(req);
  if (!hasRole(session, ["ADMIN", "SUPER_ADMIN"])) {
    return NextResponse.json({ error: "Admin authorization required." }, { status: 403 });
  }

  const { id } = await context.params;
  const existing = await prisma.service.findFirst({
    where: { id, shopId: session!.shopId },
  });
  if (!existing) {
    return NextResponse.json({ error: "Service not found." }, { status: 404 });
  }

  try {
    const body = await req.json();
    const parsed = updateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid service update data." }, { status: 400 });
    }

    const updated = await prisma.service.update({
      where: { id },
      data: parsed.data,
      include: { category: { select: { id: true, name: true, slug: true } } },
    });

    await recordAuditLog({
      shopId: session!.shopId,
      userId: session!.sub,
      action: "SERVICE_UPDATED",
      entityType: "Service",
      entityId: id,
      details: parsed.data,
    });

    return NextResponse.json({ service: { ...updated, basePrice: Number(updated.basePrice) } });
  } catch (err) {
    console.error("Update service error:", err);
    return NextResponse.json({ error: "Failed to update service." }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getStaffSession(req);
  if (!hasRole(session, ["ADMIN", "SUPER_ADMIN"])) {
    return NextResponse.json({ error: "Admin authorization required." }, { status: 403 });
  }

  const { id } = await context.params;
  const existing = await prisma.service.findFirst({
    where: { id, shopId: session!.shopId },
  });
  if (!existing) {
    return NextResponse.json({ error: "Service not found." }, { status: 404 });
  }

  const usedCount = await prisma.orderItem.count({ where: { serviceId: id } });
  if (usedCount > 0) {
    // Soft-disable if referenced by historical orders
    await prisma.service.update({ where: { id }, data: { isActive: false } });
    return NextResponse.json({ ok: true, softDisabled: true });
  }

  await prisma.service.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
