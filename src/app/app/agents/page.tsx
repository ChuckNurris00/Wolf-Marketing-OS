import { requireCompany } from "@/lib/context";
import { createClient } from "@/lib/supabase/server";
import { Badge, Card, PageHeader, Table, td, Notice } from "@/components/ui";
import { DEPARTMENT, eur } from "@/lib/format";

export const metadata = { title: "KI-Abteilungen" };

const AVAIL: Record<string, [string, "ok" | "info" | "neutral"]> = {
  runtime: ["im System", "ok"], cowork_only: ["nur Cowork", "info"], planned: ["geplant", "neutral"],
};

export default async function Agents() {
  const ctx = await requireCompany();
  const supabase = await createClient();
  const [{ data: agents }, { data: versions }, { data: skills }, { data: bindings }, { data: stats }] = await Promise.all([
    supabase.from("agent_definitions").select("id, code, name, department, purpose, status, active_version_id").order("department").order("name"),
    supabase.from("agent_versions").select("id, agent_id, version, output_kind, cost_limit_micros, requires_human_review, context_categories, tool_allowlist, escalation, model_policy, status, created_at"),
    supabase.from("skills").select("id, code, name, description, owner, runtime_availability").order("name"),
    supabase.from("agent_skill_bindings").select("agent_id, skill_id"),
    supabase.from("tasks").select("agent_code, status, actual_cost_micros").eq("company_id", ctx.company.id).eq("kind", "agent"),
  ]);
  const vmap = new Map((versions ?? []).map((v) => [v.id, v]));
  const smap = new Map((skills ?? []).map((s) => [s.id, s]));
  const perAgent = new Map<string, { total: number; done: number; cost: number }>();
  for (const t of stats ?? []) {
    const e = perAgent.get(t.agent_code!) ?? { total: 0, done: 0, cost: 0 };
    e.total++; if (t.status === "done") e.done++; e.cost += Number(t.actual_cost_micros ?? 0);
    perAgent.set(t.agent_code!, e);
  }
  const depts = [...new Set((agents ?? []).map((a) => a.department))];
  return (
    <>
      <PageHeader title="KI-Abteilungen" sub="Agenten-Register mit versionierten Anweisungen, Werkzeugrechten, Kostenlimits und Eskalation. Aktive Versionen sind unveränderlich." />
      <Notice tone="info">Agenten arbeiten nur über Aufträge (Aufgaben und Automatisierungen). Sie können ihre Rechte, Budgets oder Autonomiestufen nicht selbst ändern; neue Versionen spielt ein Administrator per Migration ein.</Notice>
      <div className="mt-5 space-y-5">
        {depts.map((dep) => (
          <Card key={dep} title={DEPARTMENT[dep] ?? dep}>
            <Table head={["Agent", "Version / Ausgabe", "Kontext & Werkzeuge", "Limit / Prüfung", "Skills", `Leistung (${ctx.company.name})`]}>
              {(agents ?? []).filter((a) => a.department === dep).map((a) => {
                const v = a.active_version_id ? vmap.get(a.active_version_id) : undefined;
                const st = perAgent.get(a.code);
                const sk = (bindings ?? []).filter((b) => b.agent_id === a.id).map((b) => smap.get(b.skill_id)).filter(Boolean);
                return (
                  <tr key={a.id}>
                    <td className={td}><strong>{a.name}</strong><div className="text-[12.5px] text-muted">{a.code}</div><div className="mt-1 max-w-[280px] text-[13px]">{a.purpose}</div></td>
                    <td className={td}>{v ? <>v{v.version}<div className="text-[12.5px] text-muted">{v.output_kind}</div></> : <Badge tone="err">keine aktive Version</Badge>}</td>
                    <td className={`${td} text-[13px]`}>{(v?.context_categories as string[] | undefined)?.join(", ") || "–"}<div className="text-muted">{((v?.tool_allowlist as string[] | undefined) ?? []).join(", ") || "keine Werkzeuge"}</div></td>
                    <td className={`${td} text-[13px]`}>{v ? eur(v.cost_limit_micros) : "–"}<div className="text-muted">{v?.requires_human_review ? "menschliche Prüfung" : "Qualitätsprüfer"}{v?.escalation ? ` · Eskalation: ${v.escalation}` : ""}</div></td>
                    <td className={`${td} text-[13px]`}>{sk.length ? sk.map((s) => <div key={s!.id}>{s!.name} <Badge tone={AVAIL[s!.runtime_availability]?.[1]}>{AVAIL[s!.runtime_availability]?.[0] ?? s!.runtime_availability}</Badge></div>) : "–"}</td>
                    <td className={`${td} tabular text-[13px]`}>{st ? <>{st.done}/{st.total} erledigt<div className="text-muted">{eur(st.cost)} Kosten</div></> : "noch keine Aufträge"}</td>
                  </tr>
                );
              })}
            </Table>
          </Card>
        ))}
        <Card title="Skill-Register">
          <Table head={["Skill", "Beschreibung", "Eigentümer", "Verfügbarkeit"]}>
            {(skills ?? []).map((s) => <tr key={s.id}><td className={`${td} font-medium`}>{s.name}<div className="text-[12.5px] text-muted">{s.code}</div></td><td className={`${td} text-[13.5px]`}>{s.description}</td><td className={td}>{s.owner}</td><td className={td}><Badge tone={AVAIL[s.runtime_availability]?.[1]}>{AVAIL[s.runtime_availability]?.[0] ?? s.runtime_availability}</Badge></td></tr>)}
          </Table>
          <p className="mt-2 text-[12.5px] text-muted">„nur Cowork“: Skill existiert in Joels Claude-Cowork-Umgebung (z. B. Produktentwicklungs-Pipeline ag1–ag10) und wird dort ausgeführt; das OS referenziert ihn, führt ihn aber nicht selbst aus.</p>
        </Card>
      </div>
    </>
  );
}
