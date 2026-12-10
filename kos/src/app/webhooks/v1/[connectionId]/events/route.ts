import { createAnonClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/** Eingehende Ereignisse (Vertrag v1.0). Signaturpruefung, Dedupe und Firmenbindung erfolgen in der DB-Funktion. */
export async function POST(req: Request, ctx: { params: Promise<{ connectionId: string }> }) {
  const { connectionId } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/i.test(connectionId)) return Response.json({ error: "Unbekannte Verbindung" }, { status: 401 });
  const raw = await req.text();
  if (Buffer.byteLength(raw, "utf8") > 256 * 1024) return Response.json({ error: "Maximal 256 KiB" }, { status: 400 });
  const { data, error } = await createAnonClient().rpc("kos_webhook_receive", {
    p_connection: connectionId, p_timestamp: req.headers.get("x-os-timestamp") ?? "",
    p_signature: req.headers.get("x-os-signature") ?? "", p_body: raw,
  });
  if (error) return Response.json({ error: "Nicht dauerhaft gespeichert" }, { status: 503 });
  const r = data as { status: number } & Record<string, unknown>;
  return Response.json(r, { status: r.status ?? 202 });
}
