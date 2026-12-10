import Link from "next/link";
import { requireCompany } from "@/lib/context";
import { createClient } from "@/lib/supabase/server";
import { Badge, Button, Card, Empty, Notice, PageHeader, Table, td } from "@/components/ui";
import { dt, eur } from "@/lib/format";
import { generateReportAction } from "../os-actions";

export const metadata = { title: "Berichte" };

const KIND: Record<string, string> = { daily: "Tagesbericht", weekly: "Wochenbericht", monthly: "Monatsbericht", management: "Managementbericht", campaign: "Kampagnenbericht" };

type Content = {
  leads: { new: number; high_priority_open: number; unassigned: number };
  sales: { open_opportunities: number; won: number; quotes_requested: number };
  campaigns: { id: string; name: string; status: string; leads: number; scans: number }[];
  costs: { period_micros: number; ai_period_micros: number };
  tasks: { open: number; awaiting_approval: number; human_open: number; blocked?: number };
  approvals_open: number;
  critical: { kind: string; title?: string; task_id?: string; category?: string; usage_pct?: number; connection?: string; error?: string; job_kind?: string }[];
  recommendations: { task_id: string; title: string; summary: string | null }[];
  revenue_note: string;
};

export default async function Reports({ searchParams }: { searchParams: Promise<{ r?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireCompany();
  if (!ctx.permissions.has("report.read")) return <Notice tone="err">Keine Berechtigung für Berichte.</Notice>;
  const supabase = await createClient();
  const { data: list } = await supabase.from("reports").select("id, kind, summary, critical_count, generated_at, period_start, period_end")
    .eq("company_id", ctx.company.id).order("generated_at", { ascending: false }).limit(60);
  const sel = sp.r ?? list?.[0]?.id;
  const { data: rep } = sel ? await supabase.from("reports").select("*").eq("id", sel).maybeSingle() : { data: null };
  const c = rep?.content as Content | undefined;
  return (
    <>
      <PageHeader title="Berichte" sub="Tages-, Wochen- und Monatsberichte entstehen automatisch (05:30 / Mo 06:00 / 1. des Monats 06:00) und sind über die Jarvis-Schnittstelle abrufbar."
        actions={<form action={generateReportAction} className="flex gap-2"><select name="kind" className="rounded-lg border border-line px-2 text-[14px]">{Object.entries(KIND).filter(([k]) => k !== "campaign").map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select><Button type="submit">Jetzt erstellen</Button></form>} />
      <div className="grid gap-5 lg:grid-cols-[280px_1fr]">
        <Card title="Archiv">
          {list?.length ? (
            <ul className="space-y-1 text-[14px]">{list.map((r) => (
              <li key={r.id}><Link href={`/app/reports?r=${r.id}`} className={r.id === sel ? "font-medium" : "text-muted hover:text-ink"}>{KIND[r.kind]} · {dt(r.generated_at)}</Link>{r.critical_count > 0 && <> <Badge tone="err">{r.critical_count}</Badge></>}</li>
            ))}</ul>
          ) : <Empty title="Noch keine Berichte" />}
        </Card>
        {rep && c ? (
          <Card title={`${KIND[rep.kind]} – ${dt(rep.period_start)} bis ${dt(rep.period_end)}`}>
            <p className="mb-4 font-medium">{rep.summary}</p>
            <div className="grid gap-4 md:grid-cols-2 text-[14px]">
              <div><h3 className="mb-1 font-semibold">Leads</h3><p>{c.leads.new} neu · {c.leads.high_priority_open} hohe Priorität offen · {c.leads.unassigned} nicht zugewiesen</p></div>
              <div><h3 className="mb-1 font-semibold">Vertrieb</h3><p>{c.sales.open_opportunities} offene Chancen · {c.sales.quotes_requested} Angebote angefordert · {c.sales.won} gewonnen</p></div>
              <div><h3 className="mb-1 font-semibold">Kosten im Zeitraum</h3><p>{eur(c.costs.period_micros)} (davon KI {eur(c.costs.ai_period_micros)})</p></div>
              <div><h3 className="mb-1 font-semibold">Aufgaben</h3><p>{c.tasks.open} offen · {c.tasks.awaiting_approval} warten auf Freigabe · {c.tasks.human_open} menschliche Aufgaben · {c.approvals_open} Inhaltsfreigaben</p></div>
            </div>
            <h3 className="mb-1 mt-5 font-semibold">Kritische Punkte</h3>
            {c.critical.length ? <ul className="list-disc pl-5 text-[14px]">{c.critical.map((x, i) => <li key={i} className="text-err">{x.kind === "budget_threshold" ? `Budget ${x.category} bei ${x.usage_pct} %` : x.kind === "integration_error" ? `Integration ${x.connection}: ${x.error}` : x.kind === "job_dead_letter" ? `Worker-Auftrag ${x.job_kind} endgültig fehlgeschlagen` : <>{x.title} ({x.kind}) {x.task_id && <Link className="underline" href={`/app/tasks/${x.task_id}`}>öffnen</Link>}</>}</li>)}</ul> : <p className="text-[14px] text-muted">Keine.</p>}
            <h3 className="mb-1 mt-5 font-semibold">Kampagnen</h3>
            {c.campaigns.length ? <Table head={["Kampagne", "Scans", "Leads"]}>{c.campaigns.map((k) => <tr key={k.id}><td className={td}>{k.name}</td><td className={`${td} tabular`}>{k.scans}</td><td className={`${td} tabular`}>{k.leads}</td></tr>)}</Table> : <p className="text-[14px] text-muted">Keine aktive Kampagne.</p>}
            <h3 className="mb-1 mt-5 font-semibold">Empfehlungen (Ergebnisse, die auf Freigabe warten)</h3>
            {c.recommendations.length ? <ul className="list-disc pl-5 text-[14px]">{c.recommendations.map((r) => <li key={r.task_id}><Link className="text-info underline" href={`/app/tasks/${r.task_id}`}>{r.title}</Link>{r.summary ? ` – ${r.summary}` : ""}</li>)}</ul> : <p className="text-[14px] text-muted">Keine.</p>}
            <p className="mt-5 text-[12.5px] text-muted">{c.revenue_note}</p>
          </Card>
        ) : <Empty title="Kein Bericht ausgewählt" />}
      </div>
    </>
  );
}
