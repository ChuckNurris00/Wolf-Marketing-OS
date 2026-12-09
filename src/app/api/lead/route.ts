import { NextResponse, type NextRequest } from "next/server";
import { createAnonClient } from "@/lib/supabase/server";

const ALLOWED = ["name", "email", "phone", "postal_code", "pv_consultation", "flat_roof", "timeframe", "owner", "message",
  "privacy_ack", "marketing_opt_in", "website"];

/** Schmaler oeffentlicher Endpunkt: Groessenlimit, Feld-Whitelist, Zeitpruefung; Scope bindet die DB an die Landingpage. */
export async function POST(req: NextRequest) {
  const raw = await req.text();
  if (raw.length > 10_000) return NextResponse.json({ ok: false, error: "too_large" }, { status: 413 });
  let body: { slug?: string; code?: string; elapsed_ms?: number; payload?: Record<string, unknown> };
  try { body = JSON.parse(raw); } catch { return NextResponse.json({ ok: false, error: "bad_request" }, { status: 400 }); }
  const slug = String(body.slug ?? "");
  if (!/^[a-z0-9-]{3,80}$/.test(slug)) return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 });
  if (typeof body.elapsed_ms === "number" && body.elapsed_ms < 2500) {
    return NextResponse.json({ ok: false, error: "too_fast" }, { status: 400 });
  }
  const payload: Record<string, unknown> = {};
  for (const k of ALLOWED) if (body.payload && k in body.payload) {
    const v = body.payload[k];
    payload[k] = typeof v === "string" ? v.slice(0, 2000) : typeof v === "boolean" ? v : undefined;
  }
  const code = body.code && /^[A-Za-z0-9]{6,16}$/.test(body.code) ? body.code : null;
  const { data, error } = await createAnonClient().rpc("submit_lead", { p_slug: slug, p_payload: payload, p_tracking_code: code });
  if (error) {
    console.error(JSON.stringify({ msg: "lead submit failed", code: error.code }));
    return NextResponse.json({ ok: false, error: "server" }, { status: 500 });
  }
  const r = data as { ok: boolean; error?: string };
  return NextResponse.json(r, { status: r.ok ? 200 : 400 });
}
