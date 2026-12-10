import { NextResponse, type NextRequest } from "next/server";
import { createWorkerClient } from "@/lib/supabase/server";
import { serverEnv } from "@/lib/env";
import { bearer, sha256Hex } from "@/lib/integration/events";
import { rateLimit, clientIp } from "@/lib/rate-limit";

/** Pull-Schnittstelle: Gegenseite holt unsere Events (lead.created, lead.qualified, quote.requested) ab. */
export async function GET(req: NextRequest) {
  const rl = rateLimit(`pull:${clientIp(req.headers)}`, 60, 60_000);
  if (!rl.ok) return NextResponse.json({ error: "rate_limited" }, { status: 429, headers: { "Retry-After": String(rl.retryAfter) } });
  const token = bearer(req.headers.get("authorization"));
  if (!token) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!serverEnv().serviceKey) return NextResponse.json({ error: "not_configured" }, { status: 503 });
  const after = Number(req.nextUrl.searchParams.get("after") ?? 0);
  const limit = Number(req.nextUrl.searchParams.get("limit") ?? 100);
  if (!Number.isInteger(after) || after < 0 || !Number.isInteger(limit)) return NextResponse.json({ error: "bad_cursor" }, { status: 400 });
  const { data, error } = await createWorkerClient().rpc("integration_pull", {
    p_token_sha256: sha256Hex(token), p_after: after, p_limit: Math.min(Math.max(limit, 1), 500),
  });
  if (error) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  if (!data) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
}
