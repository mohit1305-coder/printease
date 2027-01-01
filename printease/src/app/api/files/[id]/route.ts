import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { sanitizeFilename } from "@/lib/pdf";
import { getStorageProvider } from "@/lib/storage";

const patchSchema = z.object({
  displayName: z.string().min(1).max(180).optional(),
  manualPages: z.number().int().min(1).max(10000).optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const file = await prisma.uploadedFile.findUnique({ where: { id } });
  if (!file) {
    return NextResponse.json({ error: "File not found." }, { status: 404 });
  }

  // Do not allow mutating files already locked onto a paid order
  if (file.orderId) {
    const order = await prisma.order.findUnique({ where: { id: file.orderId } });
    if (order && order.status !== "PENDING_PAYMENT") {
      return NextResponse.json({ error: "Cannot edit files on a confirmed order." }, { status: 403 });
    }
  }

  const body = await req.json();
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid file update." }, { status: 400 });
  }

  const updated = await prisma.uploadedFile.update({
    where: { id },
    data: {
      ...(parsed.data.displayName ? { displayName: sanitizeFilename(parsed.data.displayName) } : {}),
      ...(parsed.data.manualPages ? { manualPages: parsed.data.manualPages } : {}),
    },
  });

  return NextResponse.json({ file: updated });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const file = await prisma.uploadedFile.findUnique({ where: { id } });
  if (!file) {
    return NextResponse.json({ error: "File not found." }, { status: 404 });
  }

  if (file.orderId) {
    return NextResponse.json({ error: "Cannot delete file attached to an order." }, { status: 403 });
  }

  const storage = getStorageProvider();
  await storage.deleteObject(file.storageKey);
  await prisma.uploadedFile.delete({ where: { id } });

  return NextResponse.json({ ok: true });
}
