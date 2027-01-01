import { PDFDocument } from "pdf-lib";
import path from "path";

export const ALLOWED_EXTENSIONS = new Set([
  ".pdf",
  ".jpg",
  ".jpeg",
  ".png",
  ".doc",
  ".docx",
  ".zip",
]);

export const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/zip",
  "application/x-zip-compressed",
  "application/octet-stream",
]);

export function sanitizeFilename(name: string): string {
  const base = path.basename(name).replace(/[^\w.\-() ]+/g, "_").trim();
  return base.slice(0, 180) || "document";
}

export function validateFileType(filename: string, mimeType: string, buffer: Buffer): { valid: boolean; reason?: string; ext: string } {
  const ext = path.extname(filename).toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    return { valid: false, ext, reason: `Unsupported file extension "${ext}". Allowed: PDF, JPG, JPEG, PNG, DOC, DOCX, ZIP.` };
  }
  if (mimeType && !ALLOWED_MIME_TYPES.has(mimeType)) {
    return { valid: false, ext, reason: `Unsupported MIME type "${mimeType}".` };
  }

  // Magic-byte verification for critical binary types
  if (ext === ".pdf") {
    const header = buffer.subarray(0, 5).toString("ascii");
    if (!header.startsWith("%PDF-")) {
      return { valid: false, ext, reason: "File content does not match PDF signature." };
    }
  } else if (ext === ".png") {
    const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47]);
    if (buffer.length < 4 || !buffer.subarray(0, 4).equals(pngMagic)) {
      return { valid: false, ext, reason: "File content does not match PNG signature." };
    }
  } else if (ext === ".jpg" || ext === ".jpeg") {
    if (buffer.length < 2 || buffer[0] !== 0xff || buffer[1] !== 0xd8) {
      return { valid: false, ext, reason: "File content does not match JPEG signature." };
    }
  } else if (ext === ".zip" || ext === ".docx") {
    if (buffer.length < 2 || buffer[0] !== 0x50 || buffer[1] !== 0x4b) {
      return { valid: false, ext, reason: `File content does not match ${ext.toUpperCase()} archive signature.` };
    }
  }

  return { valid: true, ext };
}

/**
 * Counts pages in a PDF buffer using pdf-lib.
 * Falls back to 1 page for non-PDF files or encrypted/unparseable PDFs (allowing manual correction).
 */
export async function detectPageCount(buffer: Buffer, ext: string): Promise<number> {
  if (ext !== ".pdf") {
    return 1;
  }
  try {
    const pdfDoc = await PDFDocument.load(buffer, { ignoreEncryption: true });
    const count = pdfDoc.getPageCount();
    return count > 0 ? count : 1;
  } catch {
    return 1;
  }
}
