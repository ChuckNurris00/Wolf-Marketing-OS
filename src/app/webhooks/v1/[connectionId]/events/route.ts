import { NextResponse, type NextRequest } from "next/server";
import { createWorkerClient } from "@/lib/supabase/server";
import { serverEnv } from "@/lib/env";
import { MAX_BODY_BYTES, verifySignature, isUuid, ingestErrorStatus } from "@/lib/integration/events";
import { rateLimit, clientIp } from "@/lib/rate-limit";

/**
 * Eingang Event-Vertrag v1.0: Kaufmännisches OS → Marketing & Sales OS.
 * 202 nach Persistenz, 200 bei Duplikat, 400 Schemafehler, 401 Signatur, 403 Firmenkonflikt, 503 nicht gespeichert.
 */
export async function POST(req: NextRequest, ctx: { params: Promise<{ connectionId: string }> }) {
  const { connectionId } = await ctx.params;
  if (!isUuid(connectionId)) return NextResponse.json({ error: "unknown_connection" }, { status: 404 });
  const rl = rateLimit(`wh:${connectionId}:${clientIp(req.headers)}`, 120, 60_000);
  if (!rl.ok) return NextResponse.json({ error: "rate_limited" }, { status: 429, headers: { "Retry-After": String(rl.retryAfter) } });
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) return NextResponse.json({ error: "payload_too_large" }, { status: 413 });
  const raw = await req.text();
  if (Buffer.byteLength(raw) > MAX_BODY_BYTES) return NextResponse.json({ error: "payload_too_large" }, { status: 413 });
  if (!serverEnv().serviceKey) return NextResponse.json({ error: "not_configured" }, { status: 503 });

  const db = createWorkerClient();
  const { data: conn, error: cErr } = await db.rpc("integration_connection", { p_connection: connectionId });
  if (cErr) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  const c = conn as { inbound_secret?: string } | null;
  if (!c?.inbound_secret) return NextResponse.json({ error: "unknown_connection" }, { status: 404 });

  const sig = verifySignature(c.inbound_secret, req.headers.get("x-os-timestamp"), req.headers.get("x-os-signature"), raw);
  if (!sig.ok) return NextResponse.json({ error: sig.reason }, { status: 401 });

  let envelope: unknown;
  try { envelope = JSON.parse(raw); } catch { return NextResponse.json({ error: "invalid_json" }, { status: 400 }); }
  if (!envelope || typeof envelope !== "object" || Array.isArray(envelope)) return NextResponse.json({ error: "invalid_envelope" }, { status: 400 });

  const { data, error } = await db.rpc("integration_ingest", { p_connection: connectionId, p_envelope: envelope, p_via: "webhook" });
  if (error) {
    const status = ingestErrorStatus(error.message);
    return NextResponse.json({ error: status === 503 ? "not_stored" : error.message }, { status });
  }
  const r = data as { duplicate?: boolean; outcome?: string };
  return NextResponse.json({ accepted: true, ...r }, { status: r.duplicate ? 200 : 202 });
}
