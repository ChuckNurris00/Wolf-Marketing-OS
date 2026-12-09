import Link from "next/link";
import { notFound } from "next/navigation";
import { requireCompany } from "@/lib/context";
import { createClient } from "@/lib/supabase/server";
import { Badge, Button, Card, Empty, Field, PageHeader, Table, inputClass, td } from "@/components/ui";
import { ASSET_STATUS, KIND, dt } from "@/lib/format";
import { createAsset } from "../../../actions";
import { CampaignTabs } from "../tabs";

export default async function CampaignContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requireCompany();
  const supabase = await createClient();
  const { data: c } = await supabase.from("campaigns").select("id, name, company_id").eq("id", id).maybeSingle();
  if (!c || c.company_id !== ctx.company.id) notFound();
  const [{ data: assets }, { data: lps }] = await Promise.all([
    supabase.from("content_assets").select("id, kind, name, status, updated_at, active_version_id").eq("campaign_id", id).order("created_at"),
    supabase.from("landing_pages").select("asset_id, slug, status").eq("campaign_id", id),
  ]);
  const versionIds = (assets ?? []).map((a) => a.active_version_id).filter(Boolean) as string[];
  const { data: versions } = versionIds.length
    ? await supabase.from("content_versions").select("id, version, validation_state").in("id", versionIds)
    : { data: [] as { id: string; version: number; validation_state: string }[] };
  const vmap = new Map((versions ?? []).map((v) => [v.id, v]));
  const lpmap = new Map((lps ?? []).map((l) => [l.asset_id, l]));
  const canWrite = ctx.permissions.has("content.write");
  const defaultSlug = ctx.company.slug === "wolf-smart-energy" ? "pv-flachdach-sankt-augustin" : "";

  return (
    <>
      <PageHeader title={c.name} sub="Content & Freigaben" />
      <CampaignTabs id={id} active="content" />
      <Card title="Inhalte" className="mb-5">
        {assets?.length ? (
          <Table head={["Inhalt", "Art", "Version", "Prüfung", "Status", "Geändert"]}>
            {assets.map((a) => {
              const v = a.active_version_id ? vmap.get(a.active_version_id) : undefined;
              const lp = lpmap.get(a.id);
              return (
                <tr key={a.id}>
                  <td className={td}><Link className="font-medium text-info underline" href={`/app/content/${a.id}`}>{a.name}</Link>
                    {lp && <div className="text-[12.5px] text-muted">/l/{lp.slug} · {lp.status === "published" ? "online" : "offline"}</div>}</td>
                  <td className={td}>{KIND[a.kind]}</td>
                  <td className={`${td} tabular`}>v{v?.version ?? "–"}</td>
                  <td className={td}><Badge tone={v?.validation_state === "passed" ? "ok" : "warn"}>{v?.validation_state === "passed" ? "bestanden" : "offen"}</Badge></td>
                  <td className={td}><Badge tone={a.status === "published" || a.status === "approved" ? "ok" : a.status === "review" ? "warn" : "neutral"}>{ASSET_STATUS[a.status]}</Badge></td>
                  <td className={`${td} tabular`}>{dt(a.updated_at)}</td>
                </tr>
              );
            })}
          </Table>
        ) : <Empty title="Noch keine Inhalte">Legen Sie Landingpage und Flyer an. Beide starten aus einer geprüften Vorlage ohne Ertrags- oder Preisversprechen.</Empty>}
      </Card>
      {canWrite && (
        <div className="grid gap-5 md:grid-cols-2">
          <Card title="Landingpage anlegen">
            <form action={createAsset} className="space-y-3">
              <input type="hidden" name="campaign_id" value={id} /><input type="hidden" name="kind" value="landingpage" />
              <Field label="Name"><input name="name" defaultValue="Landingpage" className={inputClass} /></Field>
              <Field label="Adresse (Slug)" hint="Wird zu /l/slug – nur a–z, 0–9 und Bindestrich">
                <input name="slug" required pattern="[a-z0-9-]{3,80}" defaultValue={defaultSlug} className={inputClass} />
              </Field>
              <Button type="submit">Landingpage aus Vorlage anlegen</Button>
            </form>
          </Card>
          <Card title="Flyer (DIN A5) anlegen">
            <form action={createAsset} className="space-y-3">
              <input type="hidden" name="campaign_id" value={id} /><input type="hidden" name="kind" value="print" />
              <Field label="Name"><input name="name" defaultValue="Flyer A5" className={inputClass} /></Field>
              <p className="text-[13px] text-muted">Den QR-Code ordnen Sie im Flyer-Editor zu, nachdem unter „QR & Tracking“ ein Code erzeugt wurde.</p>
              <Button type="submit">Flyer aus Vorlage anlegen</Button>
            </form>
          </Card>
        </div>
      )}
    </>
  );
}
