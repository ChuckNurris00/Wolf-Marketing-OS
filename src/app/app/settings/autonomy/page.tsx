import Link from "next/link";
import { requireCompany } from "@/lib/context";
import { createClient } from "@/lib/supabase/server";
import { Badge, Button, Card, Field, Notice, PageHeader, Table, inputClass, td } from "@/components/ui";
import { AUTONOMY, DEPARTMENT, d } from "@/lib/format";
import { savePolicyRule, togglePolicyRule } from "../../os-actions";

export const metadata = { title: "Autonomie" };

const SCOPE: Record<string, string> = { company: "Firma", department: "Abteilung", channel: "Kanal", campaign: "Kampagne", process: "Prozess", risk_class: "Risikoklasse" };

export default async function Autonomy() {
  const ctx = await requireCompany();
  const supabase = await createClient();
  const [{ data: rules }, { data: channels }, { data: campaigns }] = await Promise.all([
    supabase.from("policy_rules").select("*").eq("company_id", ctx.company.id).order("scope_kind").order("scope_ref"),
    supabase.from("channel_definitions").select("key, label").order("sort_order"),
    supabase.from("campaigns").select("id, name").eq("company_id", ctx.company.id),
  ]);
  const can = ctx.permissions.has("policy.admin");
  const camp = new Map((campaigns ?? []).map((c) => [c.id, c.name]));
  return (
    <>
      <PageHeader title="Autonomie und Budgetmodus" sub={`${ctx.company.name} – wie selbstständig KI-Agenten arbeiten dürfen. Es gilt immer die strengste passende Regel.`}
        actions={<Link href="/app/settings" className="text-info underline">Zurück zu Einstellungen</Link>} />
      <Notice tone="info">
        Feste Obergrenzen unabhängig von diesen Regeln: Aufträge mit Außenwirkung höchstens Stufe 2, kritisches Risiko höchstens Stufe 1. Kundenkommunikation bleibt im Pilot manuell. Das Gesamtbudget wird nie automatisch erhöht – auch im autonomen Budgetmodus verschiebt das System nur innerhalb freigegebener Budgets.
      </Notice>
      <Card className="mt-5">
        <Table head={["Geltungsbereich", "Stufe", "Budgetmodus", "Notiz", "Stand", ""]}>
          {(rules ?? []).map((r) => (
            <tr key={r.id} className={r.enabled ? "" : "opacity-50"}>
              <td className={td}>{SCOPE[r.scope_kind]}: <strong>{r.scope_kind === "department" ? DEPARTMENT[r.scope_ref] ?? r.scope_ref : r.scope_kind === "campaign" ? camp.get(r.scope_ref) ?? r.scope_ref : r.scope_ref}</strong></td>
              <td className={td}><Badge tone={r.autonomy >= 3 ? "warn" : "info"}>{AUTONOMY[r.autonomy]}</Badge></td>
              <td className={td}>{r.budget_mode === "autonomous" ? "autonom (innerhalb Budget)" : "beratend"}</td>
              <td className={`${td} text-[13px]`}>{r.note ?? "–"}</td>
              <td className={`${td} tabular`}>v{r.version} · {d(r.updated_at)}</td>
              <td className={td}>{can && <form action={togglePolicyRule}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="enabled" value={r.enabled ? "false" : "true"} /><button className="text-[13px] text-info underline">{r.enabled ? "deaktivieren" : "aktivieren"}</button></form>}</td>
            </tr>
          ))}
        </Table>
      </Card>
      {can ? (
        <Card title="Regel anlegen oder ändern" className="mt-5">
          <form action={savePolicyRule} className="grid gap-3 md:grid-cols-3">
            <Field label="Geltungsbereich"><select name="scope_kind" className={inputClass}>{Object.entries(SCOPE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
            <Field label="Bezug" hint={`Firma: * · Abteilung: ${Object.keys(DEPARTMENT).join(", ")} · Kanal: ${(channels ?? []).slice(0, 6).map((c) => c.key).join(", ")} … · Kampagne: ID · Prozess: z. B. customer_contact, publish · Risiko: low/medium/high/critical`}>
              <input name="scope_ref" required className={inputClass} defaultValue="*" list="scope-refs" />
              <datalist id="scope-refs">
                {Object.keys(DEPARTMENT).map((k) => <option key={k} value={k} />)}
                {(channels ?? []).map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
                {(campaigns ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                {["customer_contact", "publish", "ads_spend", "low", "medium", "high", "critical"].map((k) => <option key={k} value={k} />)}
              </datalist>
            </Field>
            <Field label="Autonomiestufe"><select name="autonomy" className={inputClass} defaultValue="2">{[1, 2, 3, 4].map((n) => <option key={n} value={n}>{AUTONOMY[n]}</option>)}</select></Field>
            <Field label="Budgetmodus"><select name="budget_mode" className={inputClass}><option value="advisory">beratend</option><option value="autonomous">autonom innerhalb freigegebener Budgets</option></select></Field>
            <div className="md:col-span-2"><Field label="Begründung / Notiz"><input name="note" className={inputClass} /></Field></div>
            <div className="md:col-span-3"><Button type="submit">Speichern</Button></div>
          </form>
          <p className="mt-2 text-[12.5px] text-muted">Änderungen werden versioniert und im Audit-Protokoll erfasst. Eine Erhöhung über Stufe 2 ist eine unternehmerische Entscheidung des Inhabers.</p>
        </Card>
      ) : <Notice tone="info">Regeln ändern dürfen nur Rollen mit „policy.admin“.</Notice>}
    </>
  );
}
