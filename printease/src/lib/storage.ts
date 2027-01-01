import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import { getEnv } from "./env";
import { prisma } from "./prisma";

export interface MalwareScanResult {
  clean: boolean;
  engine: string;
  threatName?: string;
}

/**
 * Malware scanning interface. Checks EICAR test signature locally and can
 * be wired to ClamAV daemon / cloud AV webhook via AV_SCAN_ENDPOINT.
 */
export async function scanFileBuffer(buffer: Buffer, filename: string): Promise<MalwareScanResult> {
  const eicarSignature = "X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*";
  if (buffer.includes(eicarSignature)) {
    return { clean: false, engine: "PrintEase-Guard", threatName: "EICAR-Test-Signature" };
  }

  const endpoint = process.env.AV_SCAN_ENDPOINT;
  if (endpoint) {
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/octet-stream", "X-Filename": filename },
        body: new Uint8Array(buffer),
      });
      if (res.ok) {
        const json = (await res.json()) as { clean: boolean; threatName?: string };
        return { clean: json.clean, engine: "Remote-AV", threatName: json.threatName };
      }
    } catch {
      // Fall through if optional remote AV endpoint is unreachable
    }
  }

  return { clean: true, engine: "PrintEase-Guard" };
}

export interface StorageProvider {
  putObject(key: string, buffer: Buffer): Promise<void>;
  getObject(key: string): Promise<Buffer>;
  deleteObject(key: string): Promise<void>;
}

class LocalPrivateStorage implements StorageProvider {
  private baseDir: string;

  constructor(baseDir: string) {
    this.baseDir = baseDir;
  }

  private resolveSafePath(key: string): string {
    const cleanKey = key.replace(/^\/+/, "").replace(/\.\./g, "");
    const target = path.resolve(this.baseDir, cleanKey);
    if (!target.startsWith(this.baseDir)) {
      throw new Error("Invalid storage path traversal attempt");
    }
    return target;
  }

  async putObject(key: string, buffer: Buffer): Promise<void> {
    const target = this.resolveSafePath(key);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, buffer);
  }

  async getObject(key: string): Promise<Buffer> {
    const target = this.resolveSafePath(key);
    return fs.readFile(target);
  }

  async deleteObject(key: string): Promise<void> {
    const target = this.resolveSafePath(key);
    await fs.unlink(target).catch(() => undefined);
  }
}

export function getStorageProvider(): StorageProvider {
  const env = getEnv();
  // Note: S3 mode can be backed by @aws-sdk/client-s3 when S3_BUCKET is configured;
  // defaults to isolated private local storage outside public/.
  return new LocalPrivateStorage(env.localStorageDir);
}

/**
 * Generates an HMAC-SHA256 signed download URL valid for a short TTL (default 15 min).
 */
export function createSignedDownloadUrl(fileId: string, ttlSeconds = 900): string {
  const { fileSigningSecret } = getEnv();
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const sig = crypto
    .createHmac("sha256", fileSigningSecret)
    .update(`${fileId}:${exp}`)
    .digest("hex");
  return `/api/files/${fileId}/download?exp=${exp}&sig=${sig}`;
}

export function verifySignedDownloadParams(fileId: string, expStr: string | null, sig: string | null): boolean {
  if (!expStr || !sig) return false;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || Math.floor(Date.now() / 1000) > exp) {
    return false;
  }
  const { fileSigningSecret } = getEnv();
  const expected = crypto
    .createHmac("sha256", fileSigningSecret)
    .update(`${fileId}:${exp}`)
    .digest("hex");
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  return sigBuf.length === expBuf.length && crypto.timingSafeEqual(sigBuf, expBuf);
}

/**
 * Cleans up temporary uploaded files that were never attached to an order and have expired.
 */
export async function cleanupExpiredTempUploads(): Promise<number> {
  const expired = await prisma.uploadedFile.findMany({
    where: {
      orderId: null,
      expiresAt: { lt: new Date() },
    },
    take: 100,
  });

  if (expired.length === 0) return 0;
  const storage = getStorageProvider();

  for (const file of expired) {
    await storage.deleteObject(file.storageKey);
  }

  await prisma.uploadedFile.deleteMany({
    where: { id: { in: expired.map((f) => f.id) } },
  });

  return expired.length;
}
