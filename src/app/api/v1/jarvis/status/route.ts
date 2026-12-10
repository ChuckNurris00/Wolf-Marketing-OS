import { NextResponse, type NextRequest } from "next/server";
import { createWorkerClient } from "@/lib/supabase/server";
import { serverEnv } from "@/lib/env";
import { bearer, sha256Hex } from "@/lib/integration/events";
import { rateLimit, clientIp } from "@/lib/rate-limit";

/** Jarvis-Schnittstelle (§19): verdichteter Status je Firma, nur lesend, Token mit Scope jarvis.read. */
export async function GET(req: NextRequest) {
  const rl = rateLimit(`jarvis:${clientIp(req.headers)}`, 30, 60_000);
  if (!rl.ok) return NextResponse.json({ error: "rate_limited" }, { status: 429, headers: { "Retry-After": String(rl.retryAfter) } });
  const token = bearer(req.headers.get("authorization"));
  if (!token) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!serverEnv().serviceKey) return NextResponse.json({ error: "not_configured" }, { status: 503 });
  const company = req.nextUrl.searchParams.get("company");
  const { data, error } = await createWorkerClient().rpc("jarvis_status", { p_token_sha256: sha256Hex(token), p_company_slug: company });
  if (error) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  if (!data) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
}
