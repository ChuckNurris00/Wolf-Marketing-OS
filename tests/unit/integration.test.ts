import { describe, it, expect } from "vitest";
import { sign, verifySignature, ingestErrorStatus, bearer } from "@/lib/integration/events";
import { syncConnection } from "@/lib/integration/sync";
import { rateLimit } from "@/lib/rate-limit";

describe("Signatur Event-Vertrag v1.0", () => {
  const secret = "s3cr3t";
  const body = '{"id":"1"}';
  const now = 1_800_000_000_000;
  const ts = String(now / 1000);
  it("akzeptiert gültige Signatur im Zeitfenster", () => {
    expect(verifySignature(secret, ts, sign(secret, ts, body), body, now)).toEqual({ ok: true });
    expect(verifySignature(secret, ts, "sha256=" + sign(secret, ts, body), body, now)).toEqual({ ok: true });
  });
  it("lehnt manipulierten Body, falsches Secret, alte Zeitstempel ab", () => {
    expect(verifySignature(secret, ts, sign(secret, ts, body), body + " ", now).ok).toBe(false);
    expect(verifySignature("x", ts, sign(secret, ts, body), body, now).ok).toBe(false);
    expect(verifySignature(secret, String(now / 1000 - 301), sign(secret, String(now / 1000 - 301), body), body, now)).toEqual({ ok: false, reason: "timestamp_out_of_window" });
    expect(verifySignature(secret, null, null, body, now)).toEqual({ ok: false, reason: "missing_signature" });
  });
  it("Fehlerzuordnung und Bearer", () => {
    expect(ingestErrorStatus("company_mismatch")).toBe(403);
    expect(ingestErrorStatus("unsupported_type")).toBe(400);
    expect(ingestErrorStatus("connection refused")).toBe(503);
    expect(bearer("Bearer abc")).toBe("abc");
    expect(bearer(null)).toBe("");
  });
});

describe("Ratenbegrenzung", () => {
  it("sperrt nach Limit und gibt nach Fensterende frei", () => {
    const k = `t-${Math.random()}`;
    expect(rateLimit(k, 2, 1000, 0).ok).toBe(true);
    expect(rateLimit(k, 2, 1000, 1).ok).toBe(true);
    expect(rateLimit(k, 2, 1000, 2)).toEqual({ ok: false, retryAfter: 1 });
    expect(rateLimit(k, 2, 1000, 1001).ok).toBe(true);
  });
});

describe("Sync Live-Verbindung", () => {
  function fakeDb(conn: Record<string, unknown>, pending: unknown[]) {
    const calls: { fn: string; args: Record<string, unknown> }[] = [];
    const db = {
      rpc: async (fn: string, args: Record<string, unknown>) => {
        calls.push({ fn, args });
        if (fn === "integration_connection") return { data: conn, error: null };
        if (fn === "integration_pending") return { data: pending, error: null };
        return { data: { duplicate: false }, error: null };
      },
    };
    return { db: db as never, calls };
  }
  const conn = { id: "c1", mode: "live", outbound_url: "https://kos.example/webhooks/v1/x/events", outbound_secret: "sec",
    remote_base_url: "https://kos.example", remote_token: "tok", remote_cursor: "5" };

  it("pusht signiert, quittiert, zieht Events ab Cursor und speichert neuen Cursor", async () => {
    const { db, calls } = fakeDb(conn, [{ seq: 7, envelope: { id: "e7" } }]);
    const seen: { url: string; init?: RequestInit }[] = [];
    const f = (async (url: string, init?: RequestInit) => {
      seen.push({ url, init });
      if (url.includes("/api/v1/events")) {
        const first = url.includes("after=5&");
        return new Response(JSON.stringify({ events: first ? [{ id: "k1" }] : [], nextCursor: first ? 9 : 9 }), { status: 200 });
      }
      return new Response("{}", { status: 202 });
    }) as typeof fetch;
    const r = await syncConnection(db, "c1", f);
    expect(r).toMatchObject({ pushed: 1, pulled: 1, errors: [] });
    const h = seen[0].init!.headers as Record<string, string>;
    expect(h["X-OS-Signature"]).toBe(sign("sec", h["X-OS-Timestamp"], '{"id":"e7"}'));
    expect(calls.find((c) => c.fn === "integration_ack" && c.args.p_seq === 7)).toBeTruthy();
    expect(calls.find((c) => c.fn === "integration_ack" && c.args.p_remote_cursor === "9")).toBeTruthy();
    expect(seen[1].init!.headers).toEqual({ Authorization: "Bearer tok" });
  });

  it("quittiert nichts bei Fehler der Gegenseite und merkt sich den Fehler", async () => {
    const { db, calls } = fakeDb({ ...conn, remote_base_url: null }, [{ seq: 7, envelope: { id: "e7" } }, { seq: 8, envelope: { id: "e8" } }]);
    const f = (async () => new Response("no", { status: 500 })) as unknown as typeof fetch;
    const r = await syncConnection(db, "c1", f);
    expect(r.pushed).toBe(0);
    expect(r.errors).toEqual(["push_http_500"]);
    expect(calls.filter((c) => c.fn === "integration_ack").map((c) => c.args)).toEqual([
      { p_connection: "c1", p_seq: null, p_remote_cursor: null, p_error: "push_http_500" }]);
  });
});
