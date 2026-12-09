import { notFound } from "next/navigation";
import { requireCompany } from "@/lib/context";
import { createClient } from "@/lib/supabase/server";
import { LandingView } from "@/components/landing-view";
import type { LandingBody } from "@/lib/content";

export default async function Preview({ params, searchParams }: { params: Promise<{ assetId: string }>; searchParams: Promise<{ v?: string }> }) {
  const { assetId } = await params;
  const { v } = await searchParams;
  const ctx = await requireCompany();
  const supabase = await createClient();
  const { data: version } = await supabase.from("content_versions").select("id, version, body, asset_id").eq("id", v ?? "").eq("asset_id", assetId).maybeSingle();
  if (!version) notFound();
  return (
    <div className="-m-6">
      <div className="no-print sticky top-0 z-10 bg-warn px-4 py-2 text-center text-[13px] text-white">
        Vorschau Version v{version.version} – nicht öffentlich. Das Formular ist deaktiviert.
      </div>
      <LandingView body={version.body as LandingBody} company={ctx.company.name} preview />
    </div>
  );
}
