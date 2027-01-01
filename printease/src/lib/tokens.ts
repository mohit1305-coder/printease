import crypto from "crypto";
import QRCode from "qrcode";
import { Prisma } from "@prisma/client";
import { getEnv } from "./env";

/**
 * Generates an opaque, non-PII QR reference signed with HMAC-SHA256.
 */
export function buildQrReference(orderId: string, tokenCode: string): string {
  const { qrSigningSecret } = getEnv();
  const sig = crypto
    .createHmac("sha256", qrSigningSecret)
    .update(`${orderId}:${tokenCode}`)
    .digest("hex")
    .slice(0, 16);
  return `PEQR:${tokenCode}:${sig}`;
}

export function extractTokenFromQrOrInput(input: string): string {
  const trimmed = input.trim().toUpperCase();
  if (trimmed.startsWith("PEQR:")) {
    const parts = trimmed.split(":");
    return parts[1] || trimmed;
  }
  return trimmed;
}

export async function generateQrDataUrl(qrReference: string): Promise<string> {
  return QRCode.toDataURL(qrReference, {
    width: 220,
    margin: 2,
    color: { dark: "#0f172a", light: "#ffffff" },
  });
}

/**
 * Atomically issues a unique token (e.g., PE-2026-000123) inside an active Prisma transaction.
 * Guarantees uniqueness across concurrent payment verifications.
 */
export async function issueUniqueOrderTokenTx(
  tx: Prisma.TransactionClient,
  shopId: string,
  orderId: string
) {
  const existing = await tx.orderToken.findUnique({ where: { orderId } });
  if (existing) {
    return existing;
  }

  const year = new Date().getFullYear();
  const seq = await tx.tokenSequence.upsert({
    where: { shopId_year: { shopId, year } },
    update: { lastValue: { increment: 1 } },
    create: { shopId, year, lastValue: 1 },
  });

  const padded = String(seq.lastValue).padStart(6, "0");
  const tokenCode = `PE-${year}-${padded}`;
  const qrReference = buildQrReference(orderId, tokenCode);

  return tx.orderToken.create({
    data: {
      orderId,
      tokenCode,
      qrReference,
    },
  });
}
