import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "../src/lib/password";
import { createStaffSessionToken, verifySignedPayload } from "../src/lib/auth";
import { getEnv } from "../src/lib/env";
import { createRazorpayTestSignature, verifyRazorpayPaymentSignature } from "../src/lib/razorpay";
import { createSignedDownloadUrl, scanFileBuffer, verifySignedDownloadParams } from "../src/lib/storage";
import { validateFileType } from "../src/lib/pdf";
import { extractTokenFromQrOrInput } from "../src/lib/tokens";

describe("Security, Auth, Signatures & Storage", () => {
  it("hashes and verifies passwords via scrypt", () => {
    const hash = hashPassword("Admin@123");
    expect(hash.startsWith("scrypt:")).toBe(true);
    expect(verifyPassword("Admin@123", hash)).toBe(true);
    expect(verifyPassword("WrongPass", hash)).toBe(false);
  });

  it("signs and verifies staff session tokens", () => {
    const token = createStaffSessionToken({
      sub: "u1",
      email: "admin@printease.in",
      name: "Admin",
      role: "ADMIN",
      shopId: "s1",
    });
    const decoded = verifySignedPayload<{ sub: string; role: string }>(token, getEnv().sessionSecret);
    expect(decoded?.sub).toBe("u1");
    expect(decoded?.role).toBe("ADMIN");
  });

  it("verifies Razorpay payment HMAC signatures and rejects tampering", () => {
    const sig = createRazorpayTestSignature("order_sim_123", "pay_sim_456");
    expect(verifyRazorpayPaymentSignature("order_sim_123", "pay_sim_456", sig)).toBe(true);
    expect(verifyRazorpayPaymentSignature("order_sim_123", "pay_tampered", sig)).toBe(false);
  });

  it("validates signed private download URLs", () => {
    const url = createSignedDownloadUrl("file-abc", 600);
    const parsed = new URL(`http://localhost:3000${url}`);
    const exp = parsed.searchParams.get("exp");
    const sig = parsed.searchParams.get("sig");
    expect(verifySignedDownloadParams("file-abc", exp, sig)).toBe(true);
    expect(verifySignedDownloadParams("other-file", exp, sig)).toBe(false);
  });

  it("blocks EICAR malware test signature and invalid magic bytes", async () => {
    const eicar = Buffer.from("X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*");
    const scan = await scanFileBuffer(eicar, "test.pdf");
    expect(scan.clean).toBe(false);

    const fakePdf = validateFileType("spoof.pdf", "application/pdf", Buffer.from("not-a-pdf"));
    expect(fakePdf.valid).toBe(false);
  });

  it("extracts token code from QR payload", () => {
    expect(extractTokenFromQrOrInput("PEQR:PE-2026-000101:abcdef1234567890")).toBe("PE-2026-000101");
    expect(extractTokenFromQrOrInput("pe-2026-000101")).toBe("PE-2026-000101");
  });
});
