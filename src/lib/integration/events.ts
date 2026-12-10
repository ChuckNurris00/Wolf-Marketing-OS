import { createHmac, createHash, timingSafeEqual } from "node:crypto";

/** Event-Vertrag v1.0 (docs/spec/EVENT_CATALOG.md): HMAC-SHA256 über `${timestamp}.${rawBody}`, hex. */
export const SIGNATURE_WINDOW_SECONDS = 300;
export const MAX_BODY_BYTES = 256 * 1024;

export function sign(secret: string, timestamp: string, rawBody: string): string {
  return createHmac("sha256", secret).update(`${timestamp}.${rawBody}`).digest("hex");
}

export function verifySignature(secret: string, timestamp: string | null, signature: string | null, rawBody: string,
  now = Date.now()): { ok: true } | { ok: false; reason: string } {
  if (!timestamp || !signature) return { ok: false, reason: "missing_signature" };
  const ts = Number(timestamp);
  if (!Number.isFinite(ts)) return { ok: false, reason: "bad_timestamp" };
  if (Math.abs(now / 1000 - ts) > SIGNATURE_WINDOW_SECONDS) return { ok: false, reason: "timestamp_out_of_window" };
  const expected = Buffer.from(sign(secret, timestamp, rawBody), "hex");
  const given = Buffer.from(signature.replace(/^sha256=/, ""), "hex");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return { ok: false, reason: "bad_signature" };
  return { ok: true };
}

export function sha256Hex(v: string): string {
  return createHash("sha256").update(v).digest("hex");
}

export function bearer(header: string | null): string {
  return header?.match(/^Bearer\s+(.+)$/i)?.[1]?.trim() ?? "";
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v: string) => UUID.test(v);

/** Ordnet DB-Fehler aus integration_ingest den HTTP-Antworten des Vertrags zu. */
export function ingestErrorStatus(message: string): number {
  if (/unknown_connection/.test(message)) return 404;
  if (/company_mismatch|organization_mismatch/.test(message)) return 403;
  if (/schema|invalid|unsupported_type|test_adapter_requires_testdata|missing/.test(message)) return 400;
  return 503;
}
