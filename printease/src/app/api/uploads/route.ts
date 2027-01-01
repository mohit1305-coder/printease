import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getClientIp } from "@/lib/auth";
import { getEnv } from "@/lib/env";
import { detectPageCount, sanitizeFilename, validateFileType } from "@/lib/pdf";
import { checkRateLimit } from "@/lib/rate-limit";
import { createSignedDownloadUrl, getStorageProvider, scanFileBuffer } from "@/lib/storage";

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const rl = checkRateLimit(`upload:${ip}`, 40, 10 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Upload rate limit exceeded. Please wait." }, { status: 429 });
  }

  try {
    const formData = await req.formData();
    const shopSlug = String(formData.get("shopSlug") || "printease-studio");
    const sessionToken = formData.get("sessionToken") ? String(formData.get("sessionToken")) : null;

    const shop = await prisma.shop.findUnique({ where: { slug: shopSlug, isActive: true } });
    if (!shop) {
      return NextResponse.json({ error: "Shop not found." }, { status: 404 });
    }

    const fileEntries = formData.getAll("files");
    if (fileEntries.length === 0) {
      return NextResponse.json({ error: "No files uploaded." }, { status: 400 });
    }

    const env = getEnv();
    const storage = getStorageProvider();
    const uploaded = [];

    for (const entry of fileEntries) {
      if (!(entry instanceof File)) continue;

      if (entry.size <= 0) {
        return NextResponse.json({ error: `File "${entry.name}" is empty.` }, { status: 400 });
      }
      if (entry.size > env.maxUploadBytes) {
        return NextResponse.json(
          { error: `File "${entry.name}" exceeds maximum size of ${Math.round(env.maxUploadBytes / 1024 / 1024)} MB.` },
          { status: 400 }
        );
      }

      const arrayBuf = await entry.arrayBuffer();
      const buffer = Buffer.from(arrayBuf);
      const safeName = sanitizeFilename(entry.name);

      const validation = validateFileType(safeName, entry.type, buffer);
      if (!validation.valid) {
        return NextResponse.json({ error: validation.reason }, { status: 400 });
      }

      const scan = await scanFileBuffer(buffer, safeName);
      if (!scan.clean) {
        return NextResponse.json(
          { error: `Security check blocked "${safeName}" (${scan.threatName || "Malware detected"}).` },
          { status: 400 }
        );
      }

      const detectedPages = await detectPageCount(buffer, validation.ext);
      const checksum = crypto.createHash("sha256").update(buffer).digest("hex");
      const storageKey = `${shop.id}/${new Date().toISOString().slice(0, 10)}/${crypto.randomUUID()}${validation.ext}`;

      await storage.putObject(storageKey, buffer);

      const record = await prisma.uploadedFile.create({
        data: {
          shopId: shop.id,
          sessionToken,
          originalName: entry.name.slice(0, 200),
          displayName: safeName,
          storageKey,
          storageDriver: env.storageProvider,
          mimeType: entry.type || "application/octet-stream",
          sizeBytes: entry.size,
          detectedPages,
          scanStatus: "CLEAN",
          checksum,
          expiresAt: new Date(Date.now() + env.tempUploadTtlHours * 3600 * 1000),
        },
      });

      uploaded.push({
        id: record.id,
        displayName: record.displayName,
        originalName: record.originalName,
        mimeType: record.mimeType,
        sizeBytes: record.sizeBytes,
        detectedPages: record.detectedPages,
        scanStatus: record.scanStatus,
        previewUrl: createSignedDownloadUrl(record.id, 1800),
      });
    }

    return NextResponse.json({ files: uploaded }, { status: 201 });
  } catch (err) {
    console.error("File upload error:", err);
    return NextResponse.json({ error: "File upload failed." }, { status: 500 });
  }
}
