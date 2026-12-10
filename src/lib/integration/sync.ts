import type { SupabaseClient } from "@supabase/supabase-js";
import { sign } from "./events";

type Conn = {
  id: string; mode: string; outbound_url: string | null; outbound_secret: string | null;
  remote_base_url: string | null; remote_token: string | null; remote_cursor: string | null;
};
type FetchLike = typeof fetch;

/**
 * Synchronisiert eine Live-Verbindung mit dem Kaufmännischen OS:
 * 1) Push: ausstehende Outbox-Events signiert an den Webhook der Gegenseite (Quittung nur bei 2xx).
 * 2) Pull: neue Events der Gegenseite ab Cursor abholen und über integration_ingest verarbeiten.
 */
export type SyncResult = { connectionId: string; skipped: boolean; pushed: number; pulled: number; errors: string[] };

export async function syncConnection(db: SupabaseClient, connectionId: string, f: FetchLike = fetch): Promise<SyncResult> {
  const out: SyncResult = { connectionId, skipped: false, pushed: 0, pulled: 0, errors: [] };
  const { data, error } = await db.rpc("integration_connection", { p_connection: connectionId });
  if (error || !data) return { ...out, skipped: true, errors: error ? [error.message] : [] };
  const c = data as Conn;

  if (c.outbound_url && c.outbound_secret) {
    const { data: pending } = await db.rpc("integration_pending", { p_connection: c.id, p_limit: 50 });
    for (const p of (pending ?? []) as { seq: number; envelope: unknown }[]) {
      const body = JSON.stringify(p.envelope);
      const ts = Math.floor(Date.now() / 1000).toString();
      try {
        const res = await f(c.outbound_url, {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-OS-Timestamp": ts, "X-OS-Signature": sign(c.outbound_secret, ts, body) },
          body, signal: AbortSignal.timeout(10_000),
        });
        if (!res.ok) throw new Error(`push_http_${res.status}`);
        await db.rpc("integration_ack", { p_connection: c.id, p_seq: p.seq, p_remote_cursor: null, p_error: null });
        out.pushed++;
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        out.errors.push(msg);
        await db.rpc("integration_ack", { p_connection: c.id, p_seq: null, p_remote_cursor: null, p_error: msg.slice(0, 300) });
        break; // Reihenfolge wahren: beim nächsten Takt erneut ab diesem Event
      }
    }
  }

  if (c.remote_base_url && c.remote_token) {
    let cursor = c.remote_cursor ?? "0";
    for (let page = 0; page < 10; page++) {
      try {
        const res = await f(`${c.remote_base_url}/api/v1/events?after=${encodeURIComponent(cursor)}&format=contract`, {
          headers: { Authorization: `Bearer ${c.remote_token}` }, signal: AbortSignal.timeout(10_000),
        });
        if (!res.ok) throw new Error(`pull_http_${res.status}`);
        const body = (await res.json()) as { events?: unknown[]; nextCursor?: string | number };
        const events = Array.isArray(body.events) ? body.events : [];
        for (const ev of events) {
          const { error: iErr } = await db.rpc("integration_ingest", { p_connection: c.id, p_envelope: ev, p_via: "pull" });
          if (iErr && !/stale|duplicate/.test(iErr.message)) out.errors.push(`ingest: ${iErr.message}`);
          else out.pulled++;
        }
        const next = body.nextCursor != null ? String(body.nextCursor) : cursor;
        await db.rpc("integration_ack", { p_connection: c.id, p_seq: null, p_remote_cursor: next, p_error: out.errors.at(-1)?.slice(0, 300) ?? null });
        if (events.length === 0 || next === cursor) break;
        cursor = next;
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        out.errors.push(msg);
        await db.rpc("integration_ack", { p_connection: c.id, p_seq: null, p_remote_cursor: null, p_error: msg.slice(0, 300) });
        break;
      }
    }
  }
  return out;
}

export async function syncAll(db: SupabaseClient, f: FetchLike = fetch) {
  const { data } = await db.rpc("integration_live_connections");
  const ids = (data ?? []) as string[];
  const results = [];
  for (const id of ids) results.push(await syncConnection(db, id, f));
  return results;
}
