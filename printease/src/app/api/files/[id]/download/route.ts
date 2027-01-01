import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCustomerSession, getStaffSession, hasRole } from "@/lib/auth";
import { getStorageProvider, verifySignedDownloadParams } from "@/lib/storage";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const file = await prisma.uploadedFile.findUnique({
    where: { id },
    include: { order: true },
  });

  if (!file) {
    return NextResponse.json({ error: "File not found." }, { status: 404 });
  }

  const exp = req.nextUrl.searchParams.get("exp");
  const sig = req.nextUrl.searchParams.get("sig");
  const downloadMode = req.nextUrl.searchParams.get("download") === "1";

  const hasValidSignedUrl = verifySignedDownloadParams(id, exp, sig);
  const staff = await getStaffSession(req);
  const customer = await getCustomerSession(req);

  const isAuthorizedStaff =
    hasRole(staff, ["ADMIN", "STAFF", "SUPER_ADMIN"]) && staff?.shopId === file.shopId;
  const isAuthorizedCustomer =
    customer && file.order && file.order.customerId === customer.customerId;

  if (!hasValidSignedUrl && !isAuthorizedStaff && !isAuthorizedCustomer) {
    return NextResponse.json({ error: "Unauthorized file access." }, { status: 403 });
  }

  try {
    const storage = getStorageProvider();
    const buffer = await storage.getObject(file.storageKey);

    const disposition = downloadMode ? "attachment" : "inline";
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": file.mimeType || "application/octet-stream",
        "Content-Disposition": `${disposition}; filename="${file.displayName.replace(/"/g, "")}"`,
        "Cache-Control": "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return NextResponse.json({ error: "File binary missing in private storage." }, { status: 404 });
  }
}
