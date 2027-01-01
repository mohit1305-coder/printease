import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { calculateOrderPricing } from "@/lib/pricing";

const calcSchema = z.object({
  shopSlug: z.string().min(1).default("printease-studio"),
  items: z
    .array(
      z.object({
        serviceId: z.string().min(1),
        fileId: z.string().optional(),
        fileName: z.string().optional(),
        colorMode: z.enum(["BW", "COLOR"]).default("BW"),
        paperSize: z.enum(["A4", "A3", "PHOTO_4X6", "PASSPORT", "CUSTOM"]).default("A4"),
        printSide: z.enum(["SINGLE", "DOUBLE"]).default("SINGLE"),
        pages: z.number().int().min(1).max(10000),
        copies: z.number().int().min(1).max(1000),
        addonIds: z.array(z.string()).optional(),
      })
    )
    .min(1),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = calcSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid pricing request." }, { status: 400 });
    }

    const shop = await prisma.shop.findUnique({
      where: { slug: parsed.data.shopSlug, isActive: true },
      include: {
        services: { where: { isActive: true } },
        pricingRules: { where: { isActive: true } },
      },
    });

    if (!shop) {
      return NextResponse.json({ error: "Shop not found." }, { status: 404 });
    }

    const breakdown = calculateOrderPricing(
      shop.services.map((s) => ({
        id: s.id,
        code: s.code,
        name: s.name,
        pricingUnit: s.pricingUnit,
        basePrice: Number(s.basePrice),
        isAddon: s.isAddon,
      })),
      shop.pricingRules.map((r) => ({
        id: r.id,
        serviceId: r.serviceId,
        name: r.name,
        colorMode: r.colorMode,
        paperSize: r.paperSize,
        printSide: r.printSide,
        minPages: r.minPages,
        maxPages: r.maxPages,
        unitPrice: Number(r.unitPrice),
        doubleSideRate: Number(r.doubleSideRate),
        isActive: r.isActive,
      })),
      parsed.data.items,
      Number(shop.taxRatePercent)
    );

    return NextResponse.json({ breakdown, currency: shop.currency });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Price calculation failed." },
      { status: 400 }
    );
  }
}
