import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getStaffSession, hasRole } from "@/lib/auth";
import { hashPassword } from "@/lib/password";
import { recordAuditLog } from "@/lib/audit";

const createSchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email(),
  password: z.string().min(6).max(64),
  phone: z.string().max(20).optional(),
  designation: z.string().min(2).max(80).default("Print Operator"),
  roleName: z.enum(["STAFF", "ADMIN"]).default("STAFF"),
});

export async function GET(req: NextRequest) {
  const session = await getStaffSession(req);
  if (!hasRole(session, ["ADMIN", "SUPER_ADMIN"])) {
    return NextResponse.json({ error: "Admin authorization required." }, { status: 403 });
  }

  const employees = await prisma.employee.findMany({
    where: { shopId: session!.shopId },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          isActive: true,
          role: { select: { name: true } },
        },
      },
      _count: { select: { assignedOrders: true, pickupRecords: true } },
    },
    orderBy: { createdAt: "asc" },
  });

  return NextResponse.json({ employees });
}

export async function POST(req: NextRequest) {
  const session = await getStaffSession(req);
  if (!hasRole(session, ["ADMIN", "SUPER_ADMIN"])) {
    return NextResponse.json({ error: "Admin authorization required." }, { status: 403 });
  }

  const body = await req.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid employee payload." }, { status: 400 });
  }

  const existingUser = await prisma.user.findUnique({
    where: { email: parsed.data.email.toLowerCase().trim() },
  });
  if (existingUser) {
    return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
  }

  const role = await prisma.role.findUnique({ where: { name: parsed.data.roleName } });
  if (!role) {
    return NextResponse.json({ error: "Role missing." }, { status: 500 });
  }

  const count = await prisma.employee.count({ where: { shopId: session!.shopId } });
  const employeeCode = `EMP-${String(count + 1).padStart(3, "0")}`;

  const created = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        name: parsed.data.name.trim(),
        email: parsed.data.email.toLowerCase().trim(),
        mobile: parsed.data.phone || null,
        passwordHash: hashPassword(parsed.data.password),
        roleId: role.id,
        shopId: session!.shopId,
      },
    });

    return tx.employee.create({
      data: {
        shopId: session!.shopId,
        userId: user.id,
        employeeCode,
        designation: parsed.data.designation,
        phone: parsed.data.phone || null,
      },
      include: {
        user: {
          select: { id: true, name: true, email: true, isActive: true, role: { select: { name: true } } },
        },
      },
    });
  });

  await recordAuditLog({
    shopId: session!.shopId,
    userId: session!.sub,
    action: "EMPLOYEE_CREATED",
    entityType: "Employee",
    entityId: created.id,
    details: { email: parsed.data.email, role: parsed.data.roleName },
  });

  return NextResponse.json({ employee: created }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const session = await getStaffSession(req);
  if (!hasRole(session, ["ADMIN", "SUPER_ADMIN"])) {
    return NextResponse.json({ error: "Admin authorization required." }, { status: 403 });
  }

  const body = (await req.json()) as { employeeId?: string; isActive?: boolean; designation?: string };
  if (!body.employeeId) {
    return NextResponse.json({ error: "employeeId is required." }, { status: 400 });
  }

  const emp = await prisma.employee.findFirst({
    where: { id: body.employeeId, shopId: session!.shopId },
  });
  if (!emp) {
    return NextResponse.json({ error: "Employee not found." }, { status: 404 });
  }

  const updated = await prisma.$transaction(async (tx) => {
    if (body.isActive !== undefined) {
      await tx.user.update({ where: { id: emp.userId }, data: { isActive: body.isActive } });
    }
    return tx.employee.update({
      where: { id: emp.id },
      data: {
        ...(body.isActive !== undefined ? { isActive: body.isActive } : {}),
        ...(body.designation ? { designation: body.designation } : {}),
      },
      include: {
        user: { select: { id: true, name: true, email: true, isActive: true, role: { select: { name: true } } } },
      },
    });
  });

  return NextResponse.json({ employee: updated });
}
