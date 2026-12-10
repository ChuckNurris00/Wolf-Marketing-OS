import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/integration/events";

/** Auskunft nach Art. 15 DSGVO: alle gespeicherten Daten eines Kontakts als JSON (nur Firmen-Admins, protokolliert). */
export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!isUuid(id)) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const db = await createClient();
  const { data: claims } = await db.auth.getClaims();
  if (!claims?.claims) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { data, error } = await db.rpc("privacy_export_contact", { p_contact: id });
  if (error) return NextResponse.json({ error: error.message }, { status: /Berechtigung/.test(error.message) ? 403 : 500 });
  return new NextResponse(JSON.stringify(data, null, 2), {
    headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": `attachment; filename="auskunft-${id}.json"`, "Cache-Control": "no-store" },
  });
}
