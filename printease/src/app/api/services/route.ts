import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getStaffSession, hasRole } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

const createServiceSchema = z.object({
  categoryId: z.string().min(1),
  code: z.string().min(2).max(40).regex(/^[A-Z0-9_]+$/),
  name: z.string().min(2).max(100),
  description: z.string().max(400).optional(),
  pricingUnit: z.enum(["PER_PAGE", "PER_SET", "PER_FILE", "FLAT"]),
  basePrice: z.number().min(0),
  supportsColor: z.boolean().default(true),
  supportsPaper: z.boolean().default(true),
  supportsDouble: z.boolean().default(true),
  isAddon: z.boolean().default(false),
  isActive: z.boolean().default(true),
});

export async function GET(req: NextRequest) {
  const shopSlug = req.nextUrl.searchParams.get("shopSlug") || "printease-studio";
  const includeInactive = req.nextUrl.searchParams.get("includeInactive") === "true";

  const shop = await prisma.shop.findUnique({ where: { slug: shopSlug } });
  if (!shop) {
    return NextResponse.json({ error: "Shop not found" }, { status: 404 });
  }

  const [categories, services] = await Promise.all([
    prisma.serviceCategory.findMany({
      where: { shopId: shop.id, ...(includeInactive ? {} : { isActive: true }) },
      orderBy: { sortOrder: "asc" },
    }),
    prisma.service.findMany({
      where: { shopId: shop.id, ...(includeInactive ? {} : { isActive: true }) },
      include: { category: { select: { id: true, name: true, slug: true } } },
      orderBy: { sortOrder: "asc" },
    }),
  ]);

  return NextResponse.json({
    categories,
    services: services.map((s) => ({ ...s, basePrice: Number(s.basePrice) })),
  });
}

export async function POST(req: NextRequest) {
  const session = await getStaffSession(req);
  if (!hasRole(session, ["ADMIN", "SUPER_ADMIN"])) {
    return NextResponse.json({ error: "Admin authorization required." }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = createServiceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
    }

    const category = await prisma.serviceCategory.findFirst({
      where: { id: parsed.data.categoryId, shopId: session!.shopId },
    });
    if (!category) {
      return NextResponse.json({ error: "Category not found in this shop." }, { status: 404 });
    }

    const service = await prisma.service.create({
      data: {
        shopId: session!.shopId,
        ...parsed.data,
      },
      include: { category: { select: { id: true, name: true, slug: true } } },
    });

    await recordAuditLog({
      shopId: session!.shopId,
      userId: session!.sub,
      action: "SERVICE_CREATED",
      entityType: "Service",
      entityId: service.id,
      details: { code: service.code, name: service.name },
    });

    return NextResponse.json({ service: { ...service, basePrice: Number(service.basePrice) } }, { status: 201 });
  } catch (err) {
    console.error("Create service error:", err);
    return NextResponse.json({ error: "Failed to create service (code may already exist)." }, { status: 400 });
  }
}
