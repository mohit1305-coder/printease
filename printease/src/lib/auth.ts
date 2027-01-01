import crypto from "crypto";
import { cookies } from "next/headers";
import { NextRequest } from "next/server";
import { RoleName } from "@prisma/client";
import { getEnv } from "./env";

export const STAFF_COOKIE_NAME = "pe_session";
export const CUSTOMER_COOKIE_NAME = "pe_customer";

export interface StaffSessionPayload {
  sub: string;
  email: string;
  name: string;
  role: RoleName;
  shopId: string;
  employeeId?: string;
  exp: number;
}

export interface CustomerSessionPayload {
  customerId: string;
  shopId: string;
  mobile: string;
  name: string;
  exp: number;
}

function base64UrlEncode(data: string | Buffer): string {
  return Buffer.from(data)
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

function base64UrlDecode(str: string): string {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (str.length % 4)) % 4);
  return Buffer.from(padded, "base64").toString("utf8");
}

export function signPayload<T extends object>(payload: T, secret: string): string {
  const header = base64UrlEncode(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = base64UrlEncode(JSON.stringify(payload));
  const sig = crypto
    .createHmac("sha256", secret)
    .update(`${header}.${body}`)
    .digest();
  return `${header}.${body}.${base64UrlEncode(sig)}`;
}

export function verifySignedPayload<T extends { exp?: number }>(token: string, secret: string): T | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const [header, body, sig] = parts;
    const expectedSig = base64UrlEncode(
      crypto.createHmac("sha256", secret).update(`${header}.${body}`).digest()
    );
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    const decoded = JSON.parse(base64UrlDecode(body)) as T;
    if (decoded.exp && Date.now() > decoded.exp) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export function createStaffSessionToken(payload: Omit<StaffSessionPayload, "exp">, ttlHours = 12): string {
  const { sessionSecret } = getEnv();
  return signPayload(
    { ...payload, exp: Date.now() + ttlHours * 3600 * 1000 },
    sessionSecret
  );
}

export function createCustomerSessionToken(payload: Omit<CustomerSessionPayload, "exp">, ttlHours = 72): string {
  const { sessionSecret } = getEnv();
  return signPayload(
    { ...payload, exp: Date.now() + ttlHours * 3600 * 1000 },
    sessionSecret
  );
}

export async function getStaffSession(req?: NextRequest): Promise<StaffSessionPayload | null> {
  const { sessionSecret } = getEnv();
  let token: string | undefined;
  if (req) {
    token = req.cookies.get(STAFF_COOKIE_NAME)?.value;
  } else {
    const store = await cookies();
    token = store.get(STAFF_COOKIE_NAME)?.value;
  }
  if (!token) return null;
  return verifySignedPayload<StaffSessionPayload>(token, sessionSecret);
}

export async function getCustomerSession(req?: NextRequest): Promise<CustomerSessionPayload | null> {
  const { sessionSecret } = getEnv();
  let token: string | undefined;
  if (req) {
    token = req.cookies.get(CUSTOMER_COOKIE_NAME)?.value;
  } else {
    const store = await cookies();
    token = store.get(CUSTOMER_COOKIE_NAME)?.value;
  }
  if (!token) return null;
  return verifySignedPayload<CustomerSessionPayload>(token, sessionSecret);
}

export function hasRole(session: StaffSessionPayload | null, allowed: RoleName[]): boolean {
  if (!session) return false;
  return allowed.includes(session.role);
}

export function normalizeMobile(input: string): string {
  const digits = input.replace(/\D/g, "");
  if (digits.length === 10) {
    return `91${digits}`;
  }
  return digits;
}

export function generateOtpCode(): string {
  return crypto.randomInt(100000, 999999).toString();
}

export function hashOtp(mobile: string, otp: string): string {
  const { sessionSecret } = getEnv();
  return crypto.createHmac("sha256", sessionSecret).update(`${mobile}:${otp}`).digest("hex");
}

export function getClientIp(req: NextRequest): string {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "127.0.0.1"
  );
}
