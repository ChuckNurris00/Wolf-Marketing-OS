import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/integration/events";

/** Datenexport einer Firma als JSON-Download (nur Firmen-Admins, Prüfung in der Datenbank, wird protokolliert). */
export async function GET(_req: NextRequest, ctx: { params: Promise<{ companyId: string }> }) {
  const { companyId } = await ctx.params;
  if (!isUuid(companyId)) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const db = await createClient();
  const { data: claims } = await db.auth.getClaims();
  if (!claims?.claims) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { data, error } = await db.rpc("export_company_data", { p_company: companyId });
  if (error) return NextResponse.json({ error: error.message }, { status: /Berechtigung/.test(error.message) ? 403 : 500 });
  const date = new Date().toISOString().slice(0, 10);
  return new NextResponse(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="export-${companyId}-${date}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
