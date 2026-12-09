import { requireCompany } from "@/lib/context";
import { createClient } from "@/lib/supabase/server";
import { Badge, Button, Card, Empty, Field, Notice, PageHeader, Table, inputClass, td } from "@/components/ui";
import { d, dt, eur } from "@/lib/format";
import { createBudget, recordCost } from "../actions";

export const metadata = { title: "Controlling" };
const CAT: Record<string, string> = { total: "Gesamt", ai: "KI", print: "Druck", distribution: "Verteilung", media: "Medien", software: "Software", other: "Sonstiges" };
const STATE: Record<string, string> = { estimated: "geschätzt", accrued: "angefallen", confirmed: "bestätigt (Rechnung)", reversed: "Gegenbuchung" };

export default async function Costs() {
  const ctx = await requireCompany();
  if (!ctx.permissions.has("budget.read")) return <Notice tone="err">Keine Berechtigung für Controlling.</Notice>;
  const supabase = await createClient();
  const [{ data: budgets }, { data: costs }, { data: campaigns }] = await Promise.all([
    supabase.rpc("budget_overview", { p_company: ctx.company.id }),
    supabase.from("cost_events").select("*").eq("company_id", ctx.company.id).order("observed_at", { ascending: false }).limit(100),
    supabase.from("campaigns").select("id, name").eq("company_id", ctx.company.id),
  ]);
  const b = (budgets ?? []) as { id: string; campaign_id: string | null; category: string; mode: string; limit: number; spent: number; reserved: number; period_start: string; period_end: string }[];
  const can = ctx.permissions.has("budget.write");
  const today = new Date().toISOString().slice(0, 10);
  const in90 = new Date(Date.now() + 90 * 864e5).toISOString().slice(0, 10);
  return (
    <>
      <PageHeader title="Controlling" sub="Budgets mit Reservierung, gebuchte und geschätzte Kosten getrennt" />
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
