import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { renderFlyer } from "@/lib/flyer-pdf";
import type { PrintBody } from "@/lib/content";

/** Druck-PDF einer Flyer-Version. Nur fuer berechtigte Nutzer (RLS); ohne Druckfreigabe mit Entwurfs-Wasserzeichen. */
export async function GET(_req: Request, { params }: { params: Promise<{ versionId: string }> }) {
  const { versionId } = await params;
  const supabase = await createClient();
  const { data: v } = await supabase.from("content_versions")
    .select("id, version, body, sha256, asset_id, company_id")
    .eq("id", versionId).maybeSingle();
  const { data: asset } = v ? await supabase.from("content_assets").select("kind").eq("id", v.asset_id).single() : { data: null };
  if (!v || asset?.kind !== "print") return new NextResponse("Nicht gefunden", { status: 404 });
  const { data: ap } = await supabase.from("approvals").select("id")
    .eq("content_version_id", v.id).eq("action_type", "print.release").in("state", ["approved", "consumed"])
    .eq("payload_digest", v.sha256).limit(1);
  const approved = (ap?.length ?? 0) > 0;
  const { data: co } = await supabase.from("companies").select("name").eq("id", v.company_id).single();
  const company = co?.name ?? "";
  const pdf = await renderFlyer(v.body as PrintBody, { company, version: v.version, digest: v.sha256, draft: !approved });
  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `inline; filename="flyer-v${v.version}${approved ? "-freigegeben" : "-entwurf"}.pdf"`,
      "cache-control": "private, no-store",
    },
  });
}
