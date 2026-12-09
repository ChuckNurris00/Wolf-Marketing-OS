import { notFound } from "next/navigation";
import { requireCompany } from "@/lib/context";
import { createClient } from "@/lib/supabase/server";
import { Card, Notice, PageHeader, Stat } from "@/components/ui";
import { OUTCOME, PRIORITY, LEAD_STATUS, dt, eur } from "@/lib/format";
import { CampaignTabs } from "../tabs";

type Report = {
  generated_at: string; qr_scans: number; page_views: number; submissions: number; test_events: number; leads: number; test_leads: number;
  leads_by_priority: Record<string, number>; leads_by_status: Record<string, number>; outcomes: Record<string, number>;
  cost_booked_micros: number; cost_estimated_micros: number; cost_per_lead_micros: number | null; revenue: null; revenue_note: string;
};

export default async function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requireCompany();
  const supabase = await createClient();
  const { data: c } = await supabase.from("campaigns").select("id, name, company_id").eq("id", id).maybeSingle();
  if (!c || c.company_id !== ctx.company.id) notFound();
  const { data, error } = await supabase.rpc("campaign_report", { p_campaign: id });
  const r = data as Report | null;
  const rate = (a: number, b: number) => (b ? `${Math.round((a / b) * 1000) / 10} %` : "–");
  return (
    <>
      <PageHeader title={c.name} sub="Auswertung" />
      <CampaignTabs id={id} active="report" />
      {error || !r ? <Notice tone="err">Bericht nicht verfügbar: {error?.message}</Notice> : (
        <>
          <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="QR-Scans" value={r.qr_scans} />
            <Stat label="Seitenaufrufe" value={r.page_views} note={`Anfragequote ${rate(r.submissions, r.page_views)}`} />
            <Stat label="Leads (ohne Tests)" value={r.leads} note={r.test_leads ? `${r.test_leads} Testanfragen separat` : undefined} />
            <Stat label="Kosten je Lead" value={r.cost_per_lead_micros === null ? "–" : eur(r.cost_per_lead_micros)} note={r.cost_per_lead_micros === null ? "noch keine Leads oder Kosten" : "gebuchte Kosten / Leads"} />
          </div>
          <div className="grid gap-5 md:grid-cols-3">
            <Card title="Priorität">
              {Object.keys(r.leads_by_priority).length ? Object.entries(r.leads_by_priority).map(([k, v]) => <div key={k} className="flex justify-between py-1"><span>{PRIORITY[k]}</span><span className="tabular">{v}</span></div>) : <span className="text-muted">keine Daten</span>}
            </Card>
            <Card title="Bearbeitungsstand">
              {Object.keys(r.leads_by_status).length ? Object.entries(r.leads_by_status).map(([k, v]) => <div key={k} className="flex justify-between py-1"><span>{LEAD_STATUS[k]}</span><span className="tabular">{v}</span></div>) : <span className="text-muted">keine Daten</span>}
            </Card>
            <Card title="Ergebnisse (manuell bestätigt)">
              {Object.keys(r.outcomes).length ? Object.entries(r.outcomes).map(([k, v]) => <div key={k} className="flex justify-between py-1"><span>{OUTCOME[k]}</span><span className="tabular">{v}</span></div>) : <span className="text-muted">noch keine Ergebnisse erfasst</span>}
            </Card>
            <Card title="Kosten">
              <div className="flex justify-between py-1"><span>Gebucht</span><span className="tabular">{eur(r.cost_booked_micros)}</span></div>
              <div className="flex justify-between py-1"><span>Geschätzt (nicht gebucht)</span><span className="tabular">{eur(r.cost_estimated_micros)}</span></div>
            </Card>
            <Card title="Umsatz"><p className="text-muted">{r.revenue_note}</p></Card>
          </div>
          <p className="mt-4 text-[12.5px] text-muted">Datenstand {dt(r.generated_at)} · Quelle: eigene Tracking- und Leaddaten · Testereignisse: {r.test_events}</p>
        </>
      )}
    </>
  );
}
