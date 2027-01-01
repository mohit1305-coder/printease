import { NextRequest, NextResponse } from "next/server";
import { getStaffSession, hasRole } from "@/lib/auth";
import { getEnv } from "@/lib/env";
import { cleanupExpiredTempUploads } from "@/lib/storage";

export async function POST(req: NextRequest) {
  const session = await getStaffSession(req);
  const authHeader = req.headers.get("authorization");
  const { cronSecret } = getEnv();

  const isCronAuthorized = authHeader === `Bearer ${cronSecret}`;
  if (!isCronAuthorized && !hasRole(session, ["ADMIN", "SUPER_ADMIN"])) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const removedCount = await cleanupExpiredTempUploads();
  return NextResponse.json({ ok: true, removedCount });
}
