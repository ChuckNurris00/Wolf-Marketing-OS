import Link from "next/link";
import { requireCompany } from "@/lib/context";
import { createClient } from "@/lib/supabase/server";
import { Badge, Card, Empty, LinkButton, PageHeader, Stat, Table, td } from "@/components/ui";
import { CAMPAIGN_STATUS, PRIORITY, dt, eur, JOB_STATE, TASK_STATUS, taskTone } from "@/lib/format";
import { ControllingKpis, type Overview } from "@/components/controlling-kpis";

export const metadata = { title: "Command Center" };

export default async function CommandCenter() {
  const ctx = await requireCompany();
  const supabase = await createClient();
  const cid = ctx.company.id;
  const can = (p: string) => ctx.permissions.has(p);

  const today = new Date().toISOString().slice(0, 10);
  const from30 = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
  const [campaigns, approvals, leads, jobs, budgets, overview, tasks] = await Promise.all([
    supabase.from("campaigns").select("id, name, status, created_at").eq("company_id", cid).order("created_at", { ascending: false }).limit(5),
    supabase.from("approvals").select("id, action_type, target_account, created_at").eq("company_id", cid).eq("state", "pending").order("created_at"),
    can("lead.read")
      ? supabase.from("leads").select("id, status, priority, created_at, is_test, contacts(display_name)").eq("company_id", cid).order("created_at", { ascending: false }).limit(8)
      : Promise.resolve({ data: null }),
    supabase.rpc("list_jobs", { p_company: cid, p_campaign: null }),
    can("budget.read") ? supabase.rpc("budget_overview", { p_company: cid }) : Promise.resolve({ data: null }),
    can("report.read") || can("budget.read") ? supabase.rpc("controlling_overview", { p_company: cid, p_from: from30, p_to: today }) : Promise.resolve({ data: null }),
    supabase.from("tasks").select("id, title, status, kind").eq("company_id", cid).in("status", ["approval_pending", "blocked", "failed", "rework"]).order("priority").limit(8),
  ]);
  const taskRows = (tasks.data ?? []) as { id: string; title: string; status: string; kind: string }[];

  const leadRows = (leads.data ?? []) as unknown as { id: string; status: string; priority: string; created_at: string; is_test: boolean; contacts: { display_name: string } | null }[];
  const openLeads = leadRows.filter((l) => l.status === "new").length;
  const jobList = (jobs.data ?? []) as { id: string; kind: string; state: string; error: { message?: string } | null }[];
  const problemJobs = jobList.filter((j) => ["blocked", "failed", "dead_letter"].includes(j.state));
  const budgetList = (budgets.data ?? []) as { id: string; category: string; limit: number; spent: number; reserved: number }[];
  const spent = budgetList.reduce((a, b) => a + Number(b.spent), 0);
  const limit = budgetList.reduce((a, b) => a + Number(b.limit), 0);
  const leadCfg = ctx.features["lead.classify"];

  return (
    <>
      <PageHeader title="Command Center" sub={`${ctx.company.name} – Lage, nächste Entscheidungen und Leads`}
        actions={can("campaign.write") && <LinkButton href="/app/campaigns/new" variant="primary">Neue Kampagne</LinkButton>} />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Freigaben ausstehend" value={approvals.data?.length ?? 0} tone={(approvals.data?.length ?? 0) > 0 ? "warn" : undefined} />
        <Stat label="Neue Leads" value={can("lead.read") ? openLeads : "–"} note={can("lead.read") ? "noch nicht gesichtet" : "kein Leserecht"} />
        <Stat label="KI-Aufträge mit Problem" value={problemJobs.length} tone={problemJobs.length ? "err" : undefined} />
        <Stat label="Gebuchte Kosten / Budget" value={can("budget.read") ? (limit ? `${eur(spent)}` : "kein Budget") : "–"}
          note={limit ? `von ${eur(limit)} (Summe aller Budgets)` : "Budget unter Controlling anlegen"} />
      </div>

      {overview.data && (
        <div className="mb-6">
          <div className="mb-2 flex items-center justify-between"><h2 className="text-[15px] font-semibold">Kennzahlen letzte 30 Tage</h2><Link href="/app/costs" className="text-[13.5px] text-info underline">Controlling</Link></div>
          <ControllingKpis o={overview.data as Overview} compact />
        </div>
      )}

      {ctx.features["lead.classify"]?.enabled && leadCfg?.config?.confirmed !== true && (
        <div className="mb-6 rounded-[10px] border border-warn/30 bg-warn-soft px-4 py-3 text-[14px] text-warn">
          Die Lead-Bewertungsregel (Zielgebiet/PLZ, Zeithorizont) ist noch nicht von einem zuständigen Mitarbeiter bestätigt.{" "}
          <Link href="/app/settings" className="underline">Jetzt prüfen</Link>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Aufträge, die Sie brauchen" actions={<LinkButton href="/app/command" variant="primary">KI-Kommandozentrale</LinkButton>}>
          {taskRows.length ? (
            <ul className="divide-y divide-line">
              {taskRows.map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-3 py-2.5">
                  <Link href={`/app/tasks/${t.id}`} className="font-medium text-info underline">{t.title}</Link>
                  <Badge tone={taskTone(t.status)}>{TASK_STATUS[t.status]}</Badge>
                </li>
              ))}
            </ul>
          ) : <Empty title="Nichts wartet auf Sie">Neue Aufgaben in natürlicher Sprache über die KI-Kommandozentrale.</Empty>}
        </Card>

        <Card title="Nächste Entscheidungen">
          {approvals.data?.length ? (
            <ul className="divide-y divide-line">
              {approvals.data.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div>
                    <div className="font-medium">{a.action_type === "landingpage.publish" ? "Landingpage veröffentlichen" : "Flyer zur Druckfreigabe"}</div>
                    <div className="text-[13px] text-muted">{a.target_account} · beantragt {dt(a.created_at)}</div>
                  </div>
                  <LinkButton href="/app/approvals">Prüfen</LinkButton>
                </li>
              ))}
            </ul>
          ) : <Empty title="Keine offenen Freigaben" />}
          {problemJobs.length > 0 && (
            <div className="mt-4 space-y-2">
              {problemJobs.slice(0, 3).map((j) => (
                <div key={j.id} className="rounded-lg border border-err/30 bg-err-soft px-3 py-2 text-[13.5px] text-err">
                  KI-Auftrag {JOB_STATE[j.state]}: {j.error?.message ?? "ohne Meldung"} – <Link href="/app/jobs" className="underline">Details</Link>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card title="Neueste Leads" actions={can("lead.read") && <LinkButton href="/app/leads">Alle Leads</LinkButton>}>
          {!can("lead.read") ? <Empty title="Kein Zugriff auf Leads">Leserecht für Vertrieb fehlt.</Empty>
            : leadRows.length ? (
              <Table head={["Name", "Priorität", "Eingang"]}>
                {leadRows.map((l) => (
                  <tr key={l.id}>
                    <td className={td}><Link className="text-info underline" href={`/app/leads/${l.id}`}>{l.contacts?.display_name ?? "–"}</Link> {l.is_test && <Badge>Test</Badge>}</td>
                    <td className={td}><Badge tone={l.priority === "hoch" ? "ok" : l.priority === "daten_ergaenzen" ? "warn" : "neutral"}>{PRIORITY[l.priority]}</Badge></td>
                    <td className={`${td} tabular`}>{dt(l.created_at)}</td>
                  </tr>
                ))}
              </Table>
            ) : <Empty title="Noch keine Anfragen">Leads entstehen über das Formular einer veröffentlichten Landingpage.</Empty>}
        </Card>

        <Card title="Kampagnen" actions={<LinkButton href="/app/campaigns">Alle</LinkButton>}>
          {campaigns.data?.length ? (
            <ul className="divide-y divide-line">
              {campaigns.data.map((c) => (
                <li key={c.id} className="flex items-center justify-between py-2.5">
                  <Link href={`/app/campaigns/${c.id}`} className="font-medium text-info underline">{c.name}</Link>
                  <Badge>{CAMPAIGN_STATUS[c.status]}</Badge>
                </li>
              ))}
            </ul>
          ) : <Empty title="Noch keine Kampagne">Starten Sie mit dem Briefing der Pilotkampagne.</Empty>}
        </Card>

        <Card title="Systemstatus">
          <ul className="space-y-2 text-[14px]">
            <li className="flex justify-between"><span>Datenbank & Mandantentrennung</span><Badge tone="ok">aktiv</Badge></li>
            <li className="flex justify-between"><span>Leadannahme (Formular)</span>
              <Badge tone={ctx.features["inbound.capture"]?.enabled ? "ok" : "neutral"}>{ctx.features["inbound.capture"]?.enabled ? "aktiviert" : "deaktiviert"}</Badge></li>
            <li className="flex justify-between"><span>Automatischer Versand an Kunden</span><Badge>gesperrt (Pilot)</Badge></li>
            <li className="flex justify-between"><span>KI-Unterstützung</span>
              <Badge tone={ctx.features["ai.assist"]?.enabled ? "info" : "neutral"}>{ctx.features["ai.assist"]?.enabled ? "aktiviert, Budget nötig" : "deaktiviert"}</Badge></li>
          </ul>
          <p className="mt-3 text-[12.5px] text-muted">Umsatz, Auftragsvolumen und Deckungsbeitrag kommen ausschließlich aus dem Kaufmännischen OS; solange es nicht live angebunden ist, stehen sie als „Daten fehlen“.</p>
        </Card>
      </div>
    </>
  );
}
