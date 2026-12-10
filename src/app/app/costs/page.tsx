import { requireCompany } from "@/lib/context";
import { createClient } from "@/lib/supabase/server";
import { Badge, Button, Card, Empty, Field, Notice, PageHeader, Table, inputClass, td } from "@/components/ui";
import { d, dt, eur } from "@/lib/format";
import { createBudget, recordCost } from "../actions";
import { addMetric } from "../os-actions";
import { ControllingKpis, type Overview } from "@/components/controlling-kpis";
import Link from "next/link";

export const metadata = { title: "Controlling" };
const CAT: Record<string, string> = { total: "Gesamt", ai: "KI", ads: "Werbung", print: "Druck", distribution: "Verteilung", media: "Medien", production: "Produktion", software: "Software", personnel: "Personal", other: "Sonstiges" };
const METRIC: Record<string, string> = { reach: "Reichweite", impressions: "Impressionen", clicks: "Klicks", sessions: "Sitzungen", conversions: "Conversions", followers: "Follower", other: "Sonstige" };
const STATE: Record<string, string> = { estimated: "geschätzt", accrued: "angefallen", confirmed: "bestätigt (Rechnung)", reversed: "Gegenbuchung" };

export default async function Costs({ searchParams }: { searchParams: Promise<{ days?: string; tests?: string }> }) {
  const sp = await searchParams;
  const days = Math.min(Math.max(Number(sp.days ?? 30) || 30, 1), 366);
  const ctx = await requireCompany();
  if (!ctx.permissions.has("budget.read")) return <Notice tone="err">Keine Berechtigung für Controlling.</Notice>;
  const supabase = await createClient();
  const from = new Date(Date.now() - days * 864e5).toISOString().slice(0, 10);
  const [{ data: budgets }, { data: costs }, { data: campaigns }, { data: overview }, { data: channels }] = await Promise.all([
    supabase.rpc("budget_overview", { p_company: ctx.company.id }),
    supabase.from("cost_events").select("*").eq("company_id", ctx.company.id).order("observed_at", { ascending: false }).limit(100),
    supabase.from("campaigns").select("id, name").eq("company_id", ctx.company.id),
    supabase.rpc("controlling_overview", { p_company: ctx.company.id, p_from: from, p_to: new Date().toISOString().slice(0, 10), p_include_test: sp.tests === "1" }),
    supabase.from("company_channels").select("id, label").eq("company_id", ctx.company.id),
  ]);
  const o = overview as (Overview & { by_campaign: { campaign_id: string; name: string; scans: number; leads: number; qualified: number; won: number; revenue_micros: number | null; costs_micros: number }[]; costs_by_category: Record<string, number>; unattributed_events: number }) | null;
  const b = (budgets ?? []) as { id: string; campaign_id: string | null; category: string; mode: string; limit: number; spent: number; reserved: number; period_start: string; period_end: string }[];
  const can = ctx.permissions.has("budget.write");
  const today = new Date().toISOString().slice(0, 10);
  const in90 = new Date(Date.now() + 90 * 864e5).toISOString().slice(0, 10);
  return (
    <>
      <PageHeader title="Controlling" sub="Kennzahlen mit Formeln, Budgets mit Reservierung, gebuchte und geschätzte Kosten getrennt. Fehlende Daten werden als fehlend angezeigt."
        actions={<span className="flex gap-2 text-[13.5px]">{[7, 30, 90, 365].map((n) => <Link key={n} href={`/app/costs?days=${n}${sp.tests === "1" ? "&tests=1" : ""}`} className={`rounded-full border px-2.5 py-1 ${n === days ? "border-accent text-accent" : "border-line"}`}>{n} Tage</Link>)}<Link href={`/app/costs?days=${days}${sp.tests === "1" ? "" : "&tests=1"}`} className="self-center text-info underline">{sp.tests === "1" ? "ohne Testdaten" : "mit Testdaten"}</Link></span>} />
      {o && (
        <div className="mb-5 space-y-5">
          <ControllingKpis o={o} />
          <Card title="Nach Kampagne (Attribution: QR-Code bzw. Kampagnenlink, sonst „nicht zugeordnet“)">
            {o.by_campaign.length ? (
              <Table head={["Kampagne", "Scans", "Leads", "Qualifiziert", "Gewonnen", "Umsatz", "Kosten", "Kosten/Lead"]}>
                {o.by_campaign.map((c) => <tr key={c.campaign_id}><td className={td}>{c.name}</td><td className={`${td} tabular`}>{c.scans}</td><td className={`${td} tabular`}>{c.leads}</td><td className={`${td} tabular`}>{c.qualified}</td><td className={`${td} tabular`}>{c.won}</td><td className={`${td} tabular`}>{c.revenue_micros != null ? eur(c.revenue_micros) : "fehlt"}</td><td className={`${td} tabular`}>{eur(c.costs_micros)}</td><td className={`${td} tabular`}>{c.leads ? eur(Number(c.costs_micros) / c.leads) : "–"}</td></tr>)}
              </Table>
            ) : <Empty title="Keine Kampagnen" />}
            <p className="mt-2 text-[12.5px] text-muted">Nicht zugeordnete Ereignisse im Zeitraum: {o.unattributed_events}. Kosten nach Kategorie: {Object.entries(o.costs_by_category).map(([k, v]) => `${CAT[k] ?? k} ${eur(v)}`).join(" · ") || "keine"}</p>
          </Card>
        </div>
      )}
      <Card title="Budgets" className="mb-5">
        {b.length ? (
          <div className="space-y-4">
            {b.map((x) => {
              const used = Number(x.spent) + Number(x.reserved);
              const pct = x.limit ? Math.min(100, (used / Number(x.limit)) * 100) : 0;
              return (
                <div key={x.id}>
                  <div className="flex flex-wrap justify-between gap-2 text-[14px]">
                    <span className="font-medium">{CAT[x.category]} · {campaigns?.find((c) => c.id === x.campaign_id)?.name ?? "Firmenweit"} <Badge>{x.mode === "hard" ? "harte Grenze" : "weiche Grenze"}</Badge></span>
                    <span className="tabular">{eur(x.spent)} gebucht + {eur(x.reserved)} reserviert von {eur(x.limit)}</span>
                  </div>
                  <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-bg"><div className={`h-full ${pct > 90 ? "bg-err" : pct > 70 ? "bg-warn" : "bg-accent"}`} style={{ width: `${pct}%` }} /></div>
                  <div className="mt-0.5 text-[12px] text-muted">{d(x.period_start)} – {d(x.period_end)}</div>
                </div>
              );
            })}
          </div>
        ) : <Empty title="Noch kein Budget">Ohne aktives KI-Budget werden keine KI-Aufträge angenommen.</Empty>}
      </Card>
      {can && (
        <div className="mb-5 grid gap-5 lg:grid-cols-2">
          <Card title="Budget anlegen">
            <form action={createBudget} className="grid grid-cols-2 gap-3">
              <Field label="Kategorie"><select name="category" className={inputClass}>{Object.entries(CAT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
              <Field label="Kampagne"><select name="campaign_id" className={inputClass}><option value="">Firmenweit</option>{campaigns?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
              <Field label="Limit (EUR)"><input name="limit" required inputMode="decimal" className={inputClass} placeholder="z. B. 20,00" /></Field>
              <Field label="Modus"><select name="mode" className={inputClass}><option value="hard">Harte Grenze</option><option value="soft">Weiche Grenze</option></select></Field>
              <Field label="Von"><input name="period_start" type="date" defaultValue={today} className={inputClass} /></Field>
              <Field label="Bis"><input name="period_end" type="date" defaultValue={in90} className={inputClass} /></Field>
              <div className="col-span-2"><Button type="submit">Budget anlegen</Button></div>
            </form>
          </Card>
          <Card title="Kosten erfassen">
            <form action={recordCost} className="grid grid-cols-2 gap-3">
              <Field label="Kategorie"><select name="category" className={inputClass}>{Object.entries(CAT).filter(([k]) => k !== "total").map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
              <Field label="Kampagne"><select name="campaign_id" className={inputClass}><option value="">keine</option>{campaigns?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
              <Field label="Betrag (EUR)"><input name="amount" required inputMode="decimal" className={inputClass} /></Field>
              <Field label="Art"><select name="state" className={inputClass}>{Object.entries(STATE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
              <Field label="Anbieter"><input name="provider" className={inputClass} placeholder="z. B. Druckerei" /></Field>
              <Field label="Beleg-Nr." hint="Verhindert Doppelbuchung"><input name="usage_key" className={inputClass} /></Field>
              <div className="col-span-2"><Field label="Beschreibung"><input name="description" required className={inputClass} /></Field></div>
              <div className="col-span-2"><Field label="Beleg-Link (optional)"><input name="evidence_url" type="url" className={inputClass} /></Field></div>
              <div className="col-span-2"><Button type="submit">Erfassen</Button></div>
            </form>
          </Card>
          <Card title="Messwert erfassen (z. B. Reichweite aus Plattformstatistik)">
            <form action={addMetric} className="grid grid-cols-2 gap-3">
              <Field label="Kennzahl"><select name="metric_key" className={inputClass}>{Object.entries(METRIC).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
              <Field label="Wert"><input name="value" required inputMode="decimal" className={inputClass} /></Field>
              <Field label="Kampagne"><select name="campaign_id" className={inputClass}><option value="">keine</option>{campaigns?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
              <Field label="Kanal"><select name="company_channel_id" className={inputClass}><option value="">keiner</option>{channels?.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select></Field>
              <Field label="Von"><input name="period_start" type="date" required className={inputClass} /></Field>
              <Field label="Bis"><input name="period_end" type="date" required className={inputClass} /></Field>
              <div className="col-span-2"><Button type="submit">Speichern (Quelle: manuell)</Button></div>
            </form>
          </Card>
        </div>
      )}
      <Card title="Kostenbuchungen">
        {costs?.length ? (
          <Table head={["Datum", "Beschreibung", "Kategorie", "Art", "Betrag", "Herkunft"]}>
            {costs.map((c) => (
              <tr key={c.id}>
                <td className={`${td} tabular`}>{dt(c.observed_at)}</td>
                <td className={td}>{c.description ?? "–"}{c.evidence_url && <> · <a className="text-info underline" href={c.evidence_url} target="_blank" rel="noopener">Beleg</a></>}</td>
                <td className={td}>{CAT[c.category]}</td>
                <td className={td}><Badge tone={c.state === "confirmed" ? "ok" : c.state === "estimated" ? "warn" : "neutral"}>{STATE[c.state]}</Badge></td>
                <td className={`${td} tabular`}>{eur(c.amount_micros)}{c.original_currency && c.original_currency !== "EUR" && <div className="text-[11.5px] text-muted">{c.original_amount} {c.original_currency} @ {c.fx_rate}</div>}</td>
                <td className={td}>{c.provider}</td>
              </tr>
            ))}
          </Table>
        ) : <Empty title="Noch keine Kosten erfasst" />}
      </Card>
    </>
  );
}
