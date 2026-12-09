import { notFound } from "next/navigation";
import { requireCompany } from "@/lib/context";
import { createClient } from "@/lib/supabase/server";
import { Badge, Button, Card, Empty, Field, Notice, PageHeader, Table, inputClass, td } from "@/components/ui";
import { dt } from "@/lib/format";
import { trackingUrl } from "@/lib/qr";
import { createTrackingLink, setTrackingStatus } from "../../../actions";
import { CampaignTabs } from "../tabs";

export default async function Tracking({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requireCompany();
  const supabase = await createClient();
  const { data: c } = await supabase.from("campaigns").select("id, name, company_id").eq("id", id).maybeSingle();
  if (!c || c.company_id !== ctx.company.id) notFound();
  const [{ data: links }, { data: lps }, { data: events }] = await Promise.all([
    supabase.from("tracking_links").select("*").eq("campaign_id", id).order("created_at"),
    supabase.from("landing_pages").select("id, slug, status").eq("campaign_id", id),
    supabase.from("tracking_events").select("tracking_link_id, kind, is_test").eq("campaign_id", id),
  ]);
  const count = (linkId: string, kind: string) => (events ?? []).filter((e) => e.tracking_link_id === linkId && e.kind === kind && !e.is_test).length;
  const path = `/app/campaigns/${id}/tracking`;
  const canWrite = ctx.permissions.has("campaign.write");
  return (
    <>
      <PageHeader title={c.name} sub="QR-Codes & Tracking" />
      <CampaignTabs id={id} active="tracking" />
      <Notice tone="info">Ein QR-Code führt immer auf eine eigene, veröffentlichte Landingpage dieser Kampagne. Scans, Seitenaufrufe und Anfragen werden ohne Personenbezug gezählt. Testaufrufe mit <code>?test=1</code> werden getrennt erfasst.</Notice>
      <Card title="Codes" className="mt-5">
        {links?.length ? (
          <Table head={["Code", "Ziel", "Variante", "Scans", "Anfragen", "Status", ""]}>
            {links.map((l) => {
              const lp = lps?.find((p) => p.id === l.landing_page_id);
              return (
                <tr key={l.id}>
                  <td className={td}>
                    <div className="flex items-center gap-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={`/api/qr/${l.public_code}`} alt={`QR ${l.public_code}`} className="h-16 w-16 border border-line" />
                      <div><code className="font-semibold">{l.public_code}</code><div className="text-[12px] text-muted break-all">{trackingUrl(l.public_code)}</div></div>
                    </div>
                  </td>
                  <td className={td}>/l/{lp?.slug} {lp?.status !== "published" && <Badge tone="warn">offline</Badge>}</td>
                  <td className={td}>{l.variant_key ?? "–"}</td>
                  <td className={`${td} tabular`}>{count(l.id, "qr_scan")}</td>
                  <td className={`${td} tabular`}>{count(l.id, "form_submit")}</td>
                  <td className={td}><Badge tone={l.status === "active" ? "ok" : "neutral"}>{l.status === "active" ? "aktiv" : l.status === "paused" ? "pausiert" : "beendet"}</Badge></td>
                  <td className={td}>
                    <div className="flex flex-col gap-1 text-[13px]">
                      <a className="text-info underline" href={`/api/qr/${l.public_code}`} download={`qr-${l.public_code}.png`}>PNG laden</a>
                      <a className="text-info underline" href={`/r/${l.public_code}?test=1`} target="_blank">Testaufruf</a>
                      {canWrite && (
                        <form action={setTrackingStatus}>
                          <input type="hidden" name="code" value={l.public_code} /><input type="hidden" name="back" value={path} />
                          <input type="hidden" name="status" value={l.status === "active" ? "paused" : "active"} />
                          <button className="text-info underline">{l.status === "active" ? "Pausieren" : "Aktivieren"}</button>
                        </form>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </Table>
        ) : <Empty title="Noch keine QR-Codes" />}
      </Card>
      {canWrite && (
        <Card title="Neuen QR-Code erzeugen" className="mt-5">
          {lps?.length ? (
            <form action={createTrackingLink} className="grid gap-4 md:grid-cols-4 md:items-end">
              <input type="hidden" name="back" value={path} />
              <Field label="Landingpage">
                <select name="landing_page_id" className={inputClass}>{lps.map((p) => <option key={p.id} value={p.id}>/l/{p.slug}</option>)}</select>
              </Field>
              <Field label="Kanal">
                <select name="channel" className={inputClass}><option value="print">Print/Flyer</option><option value="web">Web</option><option value="social">Social</option><option value="other">Sonstiges</option></select>
              </Field>
              <Field label="Variante (optional)"><input name="variant" className={inputClass} placeholder="z. B. flyer-a5-welle1" /></Field>
              <Button type="submit">Erzeugen</Button>
            </form>
          ) : <Empty title="Zuerst eine Landingpage anlegen" />}
        </Card>
      )}
      <p className="mt-4 text-[12.5px] text-muted">Stand: {dt(new Date().toISOString())}. QR-Scans belegen keine physische Verteilung; Verteilung bitte separat dokumentieren.</p>
    </>
  );
}
