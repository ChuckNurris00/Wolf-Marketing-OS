import { notFound } from "next/navigation";
import { requireCompany } from "@/lib/context";
import { createClient } from "@/lib/supabase/server";
import { Badge, Button, Card, Field, PageHeader, inputClass } from "@/components/ui";
import { CAMPAIGN_STATUS, dt } from "@/lib/format";
import { updateCampaign } from "../../actions";
import { BriefingFields } from "../briefing-fields";
import { CampaignTabs } from "./tabs";

export default async function CampaignPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requireCompany();
  const supabase = await createClient();
  const { data: c } = await supabase.from("campaigns").select("*").eq("id", id).maybeSingle();
  if (!c || c.company_id !== ctx.company.id) notFound();
  const b = (c.briefing ?? {}) as Record<string, string>;
  const missing = ["area", "offer", "quantity", "distribution_team", "approval_owner", "allowed_claims"].filter((k) => !b[k]);
  const canWrite = ctx.permissions.has("campaign.write");
  return (
    <>
      <PageHeader title={c.name} sub={<>Briefing-Version {c.brief_version} · angelegt {dt(c.created_at)}</>}
        actions={<Badge>{CAMPAIGN_STATUS[c.status]}</Badge>} />
      <CampaignTabs id={id} active="overview" />
      {missing.length > 0 && (
        <div className="mb-5 rounded-[10px] border border-warn/30 bg-warn-soft px-4 py-3 text-[14px] text-warn">
          Offene Briefingangaben: {missing.map((m) => ({ area: "Zielgebiet", offer: "Angebot", quantity: "Auflage", distribution_team: "Verteilteam", approval_owner: "Freigabeverantwortlicher", allowed_claims: "Erlaubte Aussagen" } as Record<string, string>)[m]).join(", ")}
        </div>
      )}
      <form action={updateCampaign}>
        <input type="hidden" name="id" value={id} />
        <fieldset disabled={!canWrite} className="space-y-5">
          <Card title="Grunddaten">
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Name"><input name="name" defaultValue={c.name} className={inputClass} /></Field>
              <Field label="Ziel"><input name="objective" defaultValue={c.objective} className={inputClass} /></Field>
              <Field label="Start"><input name="starts_at" type="date" defaultValue={c.starts_at?.slice(0, 10)} className={inputClass} /></Field>
              <Field label="Ende"><input name="ends_at" type="date" defaultValue={c.ends_at?.slice(0, 10)} className={inputClass} /></Field>
              <Field label="Status">
                <select name="status" defaultValue={c.status} className={inputClass}>
                  {Object.entries(CAMPAIGN_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </Field>
            </div>
          </Card>
          <Card title="Briefing"><BriefingFields b={b} audience={(c.audience as { description?: string })?.description ?? ""} /></Card>
          {canWrite && <Button type="submit">Speichern (neue Briefing-Version)</Button>}
        </fieldset>
      </form>
    </>
  );
}
