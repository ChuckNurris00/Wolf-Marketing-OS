import Link from "next/link";
import { requireCompany } from "@/lib/context";
import { createClient } from "@/lib/supabase/server";
import { Badge, Button, Card, Empty, Field, PageHeader, Table, inputClass, td, LinkButton } from "@/components/ui";
import { TaskControls } from "@/components/task-controls";
import { RISK, TASK_KIND, TASK_STATUS, dt, eur, taskTone } from "@/lib/format";
import { createTaskAction } from "../os-actions";

export const metadata = { title: "Aufgaben und Automatisierungen" };

const FILTERS = [
  ["", "Alle offenen"], ["approval_pending", "Freigabe ausstehend"], ["human", "Menschliche Aufgaben"],
  ["problem", "Blockiert/Fehler"], ["done", "Fertig"],
] as const;

export default async function Tasks({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireCompany();
  const supabase = await createClient();
  let q = supabase.from("tasks").select("id, title, kind, agent_code, status, priority, risk_class, autonomy_level, actual_cost_micros, cost_limit_micros, created_at, due_at, test_data")
    .eq("company_id", ctx.company.id).order("priority").order("created_at", { ascending: false }).limit(200);
  if (sp.f === "approval_pending") q = q.eq("status", "approval_pending");
  else if (sp.f === "human") q = q.eq("kind", "human").not("status", "in", "(done,cancelled)");
  else if (sp.f === "problem") q = q.in("status", ["blocked", "failed", "rework"]);
  else if (sp.f === "done") q = q.in("status", ["done", "cancelled"]);
  else q = q.not("status", "in", "(done,cancelled)");
  const [{ data }, { data: agents }, { data: campaigns }] = await Promise.all([
    q,
    supabase.from("agent_definitions").select("code, name, department").eq("status", "active").order("department"),
    supabase.from("campaigns").select("id, name").eq("company_id", ctx.company.id).order("created_at", { ascending: false }),
  ]);
  const rows = data ?? [];
  const can = ctx.permissions.has("task.write");
  return (
    <>
      <PageHeader title="Aufgaben und Automatisierungen" sub="Zentrale Aufgabenverwaltung für KI-Agenten, Menschen und Automatisierungen – mit Zustandsmaschine, Kostenlimit und Freigabe."
        actions={<LinkButton href="/app/jobs">Technische Worker-Aufträge</LinkButton>} />
      <nav className="mb-4 flex flex-wrap gap-2 text-[14px]">
        {FILTERS.map(([k, l]) => <Link key={k} href={`/app/tasks${k ? `?f=${k}` : ""}`} className={`rounded-full border px-3 py-1 ${(sp.f ?? "") === k ? "border-accent bg-accent-soft text-accent" : "border-line"}`}>{l}</Link>)}
      </nav>
      <Card>
        {rows.length ? (
          <Table head={["Auftrag", "Art", "Status", "Risiko / Stufe", "Kosten", "Erstellt", "Aktion"]}>
            {rows.map((t) => (
              <tr key={t.id}>
                <td className={td}><Link href={`/app/tasks/${t.id}`} className="font-medium text-info underline">{t.title}</Link>{t.test_data && <> <Badge>Test</Badge></>}<div className="text-[12.5px] text-muted">P{t.priority}{t.due_at ? ` · fällig ${dt(t.due_at)}` : ""}</div></td>
                <td className={td}>{TASK_KIND[t.kind]}{t.agent_code && <div className="text-[12.5px] text-muted">{t.agent_code}</div>}</td>
                <td className={td}><Badge tone={taskTone(t.status)}>{TASK_STATUS[t.status]}</Badge></td>
                <td className={td}>{RISK[t.risk_class]} · {t.autonomy_level}</td>
                <td className={`${td} tabular`}>{t.kind === "agent" ? `${eur(t.actual_cost_micros)} / ${eur(t.cost_limit_micros)}` : "–"}</td>
                <td className={`${td} tabular`}>{dt(t.created_at)}</td>
                <td className={td}>{can && <TaskControls id={t.id} status={t.status} kind={t.kind} back={`/app/tasks${sp.f ? `?f=${sp.f}` : ""}`} />}</td>
              </tr>
            ))}
          </Table>
        ) : <Empty title="Keine Aufträge in dieser Ansicht">Aufträge entstehen über die KI-Kommandozentrale oder das Formular unten.</Empty>}
      </Card>
      {can && (
        <Card title="Neuer Auftrag" className="mt-5">
          <form action={createTaskAction} className="grid gap-3 md:grid-cols-2">
            <Field label="Titel"><input name="title" required minLength={3} maxLength={300} className={inputClass} /></Field>
            <Field label="Art">
              <select name="kind" className={inputClass} defaultValue="agent">
                <option value="agent">KI-Agent</option><option value="human">Menschliche Aufgabe</option><option value="deterministic">Automatisierung (Bericht)</option>
              </select>
            </Field>
            <Field label="Agent (bei KI-Agent)">
              <select name="agent_code" className={inputClass}>
                {(agents ?? []).map((a) => <option key={a.code} value={a.code}>{a.name}</option>)}
              </select>
            </Field>
            <Field label="Automatisierung (bei Automatisierung)">
              <select name="process_key" className={inputClass}>
                <option value="report.daily">Tagesbericht</option><option value="report.weekly">Wochenbericht</option><option value="report.monthly">Monatsbericht</option>
              </select>
            </Field>
            <Field label="Ziel / Ergebnis"><textarea name="goal" rows={2} className={inputClass} /></Field>
            <Field label="Anweisungen"><textarea name="instructions" rows={2} className={inputClass} /></Field>
            <Field label="Kampagne (optional)">
              <select name="campaign_id" className={inputClass} defaultValue=""><option value="">–</option>{(campaigns ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
            </Field>
            <div className="grid grid-cols-3 gap-2">
              <Field label="Priorität"><input name="priority" type="number" min={1} max={9} defaultValue={5} className={inputClass} /></Field>
              <Field label="Risiko"><select name="risk_class" className={inputClass}>{Object.entries(RISK).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
              <Field label="Fällig"><input name="due_at" type="date" className={inputClass} /></Field>
            </div>
            <label className="flex items-center gap-2 text-[14px]"><input type="checkbox" name="external_effect" /> Wirkt nach außen (Kunden, Plattformen, Zahlungen)</label>
            <div className="md:col-span-2 flex items-center justify-between">
              <span className="text-[12.5px] text-muted">Die Autonomiestufe ergibt sich aus den Regeln unter Einstellungen → Autonomie. Stufe 1–2: Freigabe vor Start.</span>
              <Button type="submit">Auftrag anlegen</Button>
            </div>
          </form>
        </Card>
      )}
    </>
  );
}
