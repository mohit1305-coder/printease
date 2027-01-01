import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getStaffSession, hasRole } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

const ruleSchema = z.object({
  serviceId: z.string().min(1),
  name: z.string().min(2).max(120),
  colorMode: z.enum(["BW", "COLOR"]).nullable().optional(),
  paperSize: z.enum(["A4", "A3", "PHOTO_4X6", "PASSPORT", "CUSTOM"]).nullable().optional(),
  printSide: z.enum(["SINGLE", "DOUBLE"]).nullable().optional(),
  minPages: z.number().int().min(1).default(1),
  maxPages: z.number().int().min(1).nullable().optional(),
  unitPrice: z.number().min(0),
  doubleSideRate: z.number().min(1).max(2).default(1.8),
  isActive: z.boolean().default(true),
});

export async function GET(req: NextRequest) {
  const session = await getStaffSession(req);
  const shopSlug = req.nextUrl.searchParams.get("shopSlug");

  let shopId = session?.shopId;
  if (!shopId && shopSlug) {
    const shop = await prisma.shop.findUnique({ where: { slug: shopSlug } });
    shopId = shop?.id;
  }
  if (!shopId) {
    const defaultShop = await prisma.shop.findUnique({ where: { slug: "printease-studio" } });
    shopId = defaultShop?.id;
  }
  if (!shopId) {
    return NextResponse.json({ error: "Shop not found." }, { status: 404 });
  }

  const rules = await prisma.pricingRule.findMany({
    where: { shopId },
    include: { service: { select: { id: true, name: true, code: true } } },
    orderBy: [{ serviceId: "asc" }, { minPages: "asc" }],
  });

  return NextResponse.json({
    rules: rules.map((r) => ({
      ...r,
      unitPrice: Number(r.unitPrice),
      doubleSideRate: Number(r.doubleSideRate),
    })),
  });
}

export async function POST(req: NextRequest) {
  const session = await getStaffSession(req);
  if (!hasRole(session, ["ADMIN", "SUPER_ADMIN"])) {
    return NextResponse.json({ error: "Admin authorization required." }, { status: 403 });
  }

  const body = await req.json();
  const parsed = ruleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid pricing rule." }, { status: 400 });
  }

  const service = await prisma.service.findFirst({
    where: { id: parsed.data.serviceId, shopId: session!.shopId },
  });
  if (!service) {
    return NextResponse.json({ error: "Service not found." }, { status: 404 });
  }

  const rule = await prisma.pricingRule.create({
    data: {
      shopId: session!.shopId,
      serviceId: parsed.data.serviceId,
      name: parsed.data.name,
      colorMode: parsed.data.colorMode ?? null,
      paperSize: parsed.data.paperSize ?? null,
      printSide: parsed.data.printSide ?? null,
      minPages: parsed.data.minPages,
      maxPages: parsed.data.maxPages ?? null,
      unitPrice: parsed.data.unitPrice,
      doubleSideRate: parsed.data.doubleSideRate,
      isActive: parsed.data.isActive,
    },
    include: { service: { select: { id: true, name: true, code: true } } },
  });

  await recordAuditLog({
    shopId: session!.shopId,
    userId: session!.sub,
    action: "PRICING_RULE_CREATED",
    entityType: "PricingRule",
    entityId: rule.id,
    details: parsed.data,
  });

  return NextResponse.json(
    { rule: { ...rule, unitPrice: Number(rule.unitPrice), doubleSideRate: Number(rule.doubleSideRate) } },
    { status: 201 }
  );
}

export async function PATCH(req: NextRequest) {
  const session = await getStaffSession(req);
  if (!hasRole(session, ["ADMIN", "SUPER_ADMIN"])) {
    return NextResponse.json({ error: "Admin authorization required." }, { status: 403 });
  }

  const body = (await req.json()) as { id?: string; unitPrice?: number; doubleSideRate?: number; isActive?: boolean; name?: string };
  if (!body.id) {
    return NextResponse.json({ error: "Rule ID is required." }, { status: 400 });
  }

  const existing = await prisma.pricingRule.findFirst({
    where: { id: body.id, shopId: session!.shopId },
  });
  if (!existing) {
    return NextResponse.json({ error: "Pricing rule not found." }, { status: 404 });
  }

  const updated = await prisma.pricingRule.update({
    where: { id: body.id },
    data: {
      ...(body.name !== undefined ? { name: body.name } : {}),
      ...(body.unitPrice !== undefined ? { unitPrice: body.unitPrice } : {}),
      ...(body.doubleSideRate !== undefined ? { doubleSideRate: body.doubleSideRate } : {}),
      ...(body.isActive !== undefined ? { isActive: body.isActive } : {}),
    },
    include: { service: { select: { id: true, name: true, code: true } } },
  });

  await recordAuditLog({
    shopId: session!.shopId,
    userId: session!.sub,
    action: "PRICING_RULE_UPDATED",
    entityType: "PricingRule",
    entityId: updated.id,
    details: body,
  });

  return NextResponse.json({
    rule: { ...updated, unitPrice: Number(updated.unitPrice), doubleSideRate: Number(updated.doubleSideRate) },
  });
}

export async function DELETE(req: NextRequest) {
  const session = await getStaffSession(req);
  if (!hasRole(session, ["ADMIN", "SUPER_ADMIN"])) {
    return NextResponse.json({ error: "Admin authorization required." }, { status: 403 });
  }

  const id = req.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Rule ID is required." }, { status: 400 });
  }

  const existing = await prisma.pricingRule.findFirst({
    where: { id, shopId: session!.shopId },
  });
  if (!existing) {
    return NextResponse.json({ error: "Pricing rule not found." }, { status: 404 });
  }

  await prisma.pricingRule.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
