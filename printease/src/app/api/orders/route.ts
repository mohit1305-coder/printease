import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { OrderStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getCustomerSession, getStaffSession, hasRole, normalizeMobile } from "@/lib/auth";
import { calculateOrderPricing } from "@/lib/pricing";
import { createSignedDownloadUrl } from "@/lib/storage";
import { recordAuditLog } from "@/lib/audit";

const createOrderSchema = z.object({
  shopSlug: z.string().min(1).default("printease-studio"),
  customerName: z.string().min(2).max(100),
  customerMobile: z.string().min(10).max(15),
  customerEmail: z.string().email().optional().or(z.literal("")),
  sessionToken: z.string().optional(),
  notes: z.string().max(500).optional(),
  fileIds: z.array(z.string()).default([]),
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
        notes: z.string().max(300).optional(),
      })
    )
    .min(1),
});

export async function GET(req: NextRequest) {
  const staff = await getStaffSession(req);
  const customer = await getCustomerSession(req);

  const statusParam = req.nextUrl.searchParams.get("status");
  const search = req.nextUrl.searchParams.get("q")?.trim() || "";
  const page = Math.max(1, Number(req.nextUrl.searchParams.get("page") || "1"));
  const limit = Math.min(50, Math.max(1, Number(req.nextUrl.searchParams.get("limit") || "20")));

  if (hasRole(staff, ["ADMIN", "STAFF", "SUPER_ADMIN"])) {
    const where: Prisma.OrderWhereInput = {
      shopId: staff!.shopId,
      ...(statusParam && statusParam !== "ALL"
        ? { status: statusParam as OrderStatus }
        : {}),
      ...(staff!.role === "STAFF" && req.nextUrl.searchParams.get("assignedOnly") === "true" && staff!.employeeId
        ? { assignedStaffId: staff!.employeeId }
        : {}),
      ...(search
        ? {
            OR: [
              { orderNumber: { contains: search, mode: "insensitive" } },
              { customerName: { contains: search, mode: "insensitive" } },
              { customerMobile: { contains: search } },
              { token: { tokenCode: { contains: search, mode: "insensitive" } } },
            ],
          }
        : {}),
    };

    const [total, orders] = await Promise.all([
      prisma.order.count({ where }),
      prisma.order.findMany({
        where,
        include: {
          token: true,
          items: true,
          files: true,
          payments: { orderBy: { createdAt: "desc" }, take: 1 },
          assignedStaff: { include: { user: { select: { name: true } } } },
        },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    return NextResponse.json({
      orders: orders.map((o) => ({
        ...o,
        subtotalAmount: Number(o.subtotalAmount),
        taxAmount: Number(o.taxAmount),
        totalAmount: Number(o.totalAmount),
        items: o.items.map((i) => ({
          ...i,
          unitPrice: Number(i.unitPrice),
          addonAmount: Number(i.addonAmount),
          lineTotal: Number(i.lineTotal),
        })),
        files: o.files.map((f) => ({
          ...f,
          downloadUrl: createSignedDownloadUrl(f.id, 1800),
        })),
        payments: o.payments.map((p) => ({ ...p, amount: Number(p.amount) })),
      })),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  }

  if (customer) {
    const orders = await prisma.order.findMany({
      where: {
        customerId: customer.customerId,
        shopId: customer.shopId,
      },
      include: {
        shop: { select: { name: true, slug: true, address: true, phone: true } },
        token: true,
        items: true,
        files: true,
        payments: { orderBy: { createdAt: "desc" }, take: 1 },
        statusHistory: { orderBy: { createdAt: "asc" } },
      },
      orderBy: { createdAt: "desc" },
      take: 30,
    });

    return NextResponse.json({
      orders: orders.map((o) => ({
        ...o,
        subtotalAmount: Number(o.subtotalAmount),
        taxAmount: Number(o.taxAmount),
        totalAmount: Number(o.totalAmount),
        items: o.items.map((i) => ({
          ...i,
          unitPrice: Number(i.unitPrice),
          addonAmount: Number(i.addonAmount),
          lineTotal: Number(i.lineTotal),
        })),
        payments: o.payments.map((p) => ({ ...p, amount: Number(p.amount) })),
      })),
    });
  }

  return NextResponse.json({ error: "Authentication required." }, { status: 401 });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = createOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid order data." }, { status: 400 });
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

    const mobile = normalizeMobile(parsed.data.customerMobile);
    if (mobile.length < 10) {
      return NextResponse.json({ error: "Valid mobile number is required." }, { status: 400 });
    }

    // Check customer OTP session OR valid WhatsApp OrderSession
    const customerSession = await getCustomerSession(req);
    let isVerified = Boolean(customerSession && customerSession.mobile === mobile);

    if (!isVerified && parsed.data.sessionToken) {
      const waSession = await prisma.orderSession.findUnique({
        where: { sessionToken: parsed.data.sessionToken },
      });
      if (waSession && waSession.shopId === shop.id && waSession.expiresAt > new Date()) {
        isVerified = true;
      }
    }

    // Authoritative server-side pricing calculation
    const pricing = calculateOrderPricing(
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

    const order = await prisma.$transaction(async (tx) => {
      const customer = await tx.customer.upsert({
        where: { shopId_mobile: { shopId: shop.id, mobile } },
        update: {
          name: parsed.data.customerName.trim(),
          ...(parsed.data.customerEmail ? { email: parsed.data.customerEmail } : {}),
          ...(isVerified ? { isVerified: true } : {}),
          lastOrderAt: new Date(),
        },
        create: {
          shopId: shop.id,
          mobile,
          name: parsed.data.customerName.trim(),
          email: parsed.data.customerEmail || null,
          isVerified,
          lastOrderAt: new Date(),
        },
      });

      const orderNumber = `ORD-${new Date().getFullYear()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;

      const created = await tx.order.create({
        data: {
          orderNumber,
          shopId: shop.id,
          customerId: customer.id,
          status: "PENDING_PAYMENT",
          customerName: parsed.data.customerName.trim(),
          customerMobile: mobile,
          notes: parsed.data.notes?.trim() || null,
          totalPages: pricing.totalPages,
          totalCopies: pricing.totalCopies,
          subtotalAmount: pricing.subtotalAmount,
          taxAmount: pricing.taxAmount,
          totalAmount: pricing.totalAmount,
          currency: shop.currency,
          sessionToken: parsed.data.sessionToken ?? null,
          items: {
            create: pricing.items.map((item) => ({
              serviceId: item.serviceId,
              serviceName: item.serviceName,
              fileId: item.fileId ?? null,
              fileName: item.fileName ?? null,
              colorMode: item.colorMode,
              paperSize: item.paperSize,
              printSide: item.printSide,
              pages: item.pages,
              copies: item.copies,
              addonIds: item.addonIds ?? [],
              unitPrice: item.unitPrice,
              addonAmount: item.addonAmount,
              lineTotal: item.lineTotal,
              notes: item.notes ?? null,
            })),
          },
          statusHistory: {
            create: {
              fromStatus: null,
              toStatus: "PENDING_PAYMENT",
              note: "Order created, awaiting online payment",
            },
          },
        },
        include: { items: true },
      });

      const allFileIds = Array.from(
        new Set([
          ...parsed.data.fileIds,
          ...parsed.data.items.map((i) => i.fileId).filter((x): x is string => Boolean(x)),
        ])
      );

      if (allFileIds.length > 0) {
        await tx.uploadedFile.updateMany({
          where: { id: { in: allFileIds }, shopId: shop.id, orderId: null },
          data: { orderId: created.id },
        });
      }

      if (parsed.data.sessionToken) {
        await tx.orderSession.updateMany({
          where: { sessionToken: parsed.data.sessionToken, usedAt: null },
          data: { usedAt: new Date() },
        });
      }

      return created;
    });

    await recordAuditLog({
      shopId: shop.id,
      action: "ORDER_CREATED",
      entityType: "Order",
      entityId: order.id,
      details: { orderNumber: order.orderNumber, totalAmount: Number(order.totalAmount) },
    });

    return NextResponse.json(
      {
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
        },
        pricing,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Create order error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create order." },
      { status: 400 }
    );
  }
}
