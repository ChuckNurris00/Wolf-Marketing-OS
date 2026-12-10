import { Fragment } from "react";
import { requireCompany } from "@/lib/context";
import { createClient } from "@/lib/supabase/server";
import { Badge, Button, Card, Empty, Field, PageHeader, Table, inputClass, td } from "@/components/ui";
import { d, num } from "@/lib/format";
import { approveStrategy, createGoal, createStrategy, setGoalStatus } from "../os-actions";

export const metadata = { title: "Strategie" };

const STATUS: Record<string, [string, "ok" | "warn" | "neutral" | "info"]> = {
  draft: ["Entwurf", "neutral"], proposed: ["Vorschlag – Freigabe nötig", "warn"], approved: ["Freigegeben", "ok"], retired: ["Abgelöst", "neutral"],
};
const METRIC: Record<string, string> = {
  leads: "Leads", qualified_leads: "Qualifizierte Leads", orders_won: "Gewonnene Aufträge", order_volume: "Auftragsvolumen", revenue: "Umsatz",
  contribution_margin: "Deckungsbeitrag", cost_per_lead: "Kosten pro Lead", roas: "ROAS", reach: "Reichweite", custom: "Eigene Kennzahl",
};
const HORIZON: Record<string, string> = { short: "kurzfristig", mid: "mittelfristig", long: "langfristig" };

export default async function Strategy() {
  const ctx = await requireCompany();
  const supabase = await createClient();
  const [{ data: strategies }, { data: goals }] = await Promise.all([
    supabase.from("strategies").select("*").eq("company_id", ctx.company.id).order("created_at", { ascending: false }),
    supabase.from("goals").select("*").eq("company_id", ctx.company.id).order("period_end"),
  ]);
  const can = ctx.permissions.has("strategy.write");
  const canApprove = ctx.permissions.has("approval.decide");
  return (
    <>
      <PageHeader title="Strategie" sub={`${ctx.company.name} – Marketingstrategie mit Version und Freigabe, Ziele kurz-, mittel- und langfristig.`} />
      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Strategien">
          {strategies?.length ? (
            <div className="space-y-4">
              {strategies.map((st) => {
                const p = st.plan as Record<string, string>;
                return (
                  <div key={st.id} className="rounded-lg border border-line p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2"><strong>{st.title}</strong><Badge tone={STATUS[st.status][1]}>{STATUS[st.status][0]}</Badge></div>
                    <p className="mt-1 text-[14px]">{st.objective}</p>
                    <dl className="mt-2 grid grid-cols-[120px_1fr] gap-y-1 text-[13.5px]">
                      {Object.entries(p ?? {}).filter(([, v]) => v).map(([k, v]) => <Fragment key={k}><dt className="text-muted">{({ positioning: "Positionierung", audiences: "Zielgruppen", channels: "Kanäle", budget: "Budget", notes: "Notizen" } as Record<string, string>)[k] ?? k}</dt><dd className="whitespace-pre-wrap">{String(v)}</dd></Fragment>)}
                    </dl>
                    <p className="mt-2 text-[12.5px] text-muted">v{st.version} · {st.origin === "ai" ? "KI-Vorschlag" : "manuell"} · {d(st.created_at)}{st.approved_at ? ` · freigegeben ${d(st.approved_at)}` : ""}{st.review_at ? ` · Überprüfung ${d(st.review_at)}` : ""}</p>
                    {canApprove && st.status === "proposed" && <form action={approveStrategy} className="mt-2"><input type="hidden" name="id" value={st.id} /><Button type="submit">Freigeben</Button></form>}
                  </div>
                );
              })}
            </div>
          ) : <Empty title="Noch keine Strategie">Legen Sie eine an oder beauftragen Sie den Strategie-Planer über die KI-Kommandozentrale.</Empty>}
        </Card>
        <Card title="Ziele">
          {goals?.length ? (
            <Table head={["Ziel", "Kennzahl", "Zeitraum", "Status"]}>
              {goals.map((g) => (
                <tr key={g.id}>
                  <td className={td}>{g.title}<div className="text-[12.5px] text-muted">{HORIZON[g.horizon]}</div></td>
                  <td className={`${td} tabular`}>{METRIC[g.metric_key]}: {num(g.target, 2)} {g.unit ?? ""}</td>
                  <td className={`${td} tabular`}>{d(g.period_start)} – {d(g.period_end)}</td>
                  <td className={td}>
                    {can ? (
                      <form action={setGoalStatus} className="flex gap-1"><input type="hidden" name="id" value={g.id} />
                        <select name="status" defaultValue={g.status} className="rounded border border-line px-1 text-[13px]">
                          <option value="active">aktiv</option><option value="achieved">erreicht</option><option value="missed">verfehlt</option><option value="retired">beendet</option>
                        </select><button className="text-[13px] text-info underline">ok</button></form>
                    ) : g.status}
                  </td>
                </tr>
              ))}
            </Table>
          ) : <Empty title="Keine Ziele" />}
          <p className="mt-2 text-[12.5px] text-muted">Ist-Werte kommen aus dem Controlling. Umsatz- und Margenziele werden erst messbar, wenn das Kaufmännische OS live angebunden ist.</p>
        </Card>
      </div>
      {can && (
        <div className="mt-5 grid gap-5 lg:grid-cols-2">
          <Card title="Neue Strategie (Vorschlag)">
            <form action={createStrategy} className="space-y-2">
              <Field label="Titel"><input name="title" required className={inputClass} /></Field>
              <Field label="Ziel"><textarea name="objective" required rows={2} className={inputClass} /></Field>
              <Field label="Positionierung"><textarea name="positioning" rows={2} className={inputClass} /></Field>
              <Field label="Zielgruppen"><textarea name="audiences" rows={2} className={inputClass} /></Field>
              <Field label="Kanäle"><input name="channels" className={inputClass} /></Field>
              <Field label="Budgetrahmen"><input name="budget" className={inputClass} /></Field>
              <Field label="Überprüfung am"><input name="review_at" type="date" className={inputClass} /></Field>
              <Button type="submit">Speichern</Button>
            </form>
          </Card>
          <Card title="Neues Ziel">
            <form action={createGoal} className="space-y-2">
              <Field label="Titel"><input name="title" required className={inputClass} /></Field>
              <div className="grid grid-cols-2 gap-2">
                <Field label="Kennzahl"><select name="metric_key" className={inputClass}>{Object.entries(METRIC).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
                <Field label="Horizont"><select name="horizon" className={inputClass}>{Object.entries(HORIZON).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
                <Field label="Zielwert"><input name="target" required inputMode="decimal" className={inputClass} /></Field>
                <Field label="Einheit"><input name="unit" placeholder="Stück, €, %" className={inputClass} /></Field>
                <Field label="Von"><input name="period_start" type="date" required className={inputClass} /></Field>
                <Field label="Bis"><input name="period_end" type="date" required className={inputClass} /></Field>
              </div>
              <Field label="Strategie (optional)"><select name="strategy_id" className={inputClass} defaultValue=""><option value="">–</option>{(strategies ?? []).map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}</select></Field>
              <Button type="submit">Ziel anlegen</Button>
            </form>
          </Card>
        </div>
      )}
    </>
  );
}
