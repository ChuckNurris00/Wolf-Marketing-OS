import Link from "next/link";
import { notFound } from "next/navigation";
import { requireCompany } from "@/lib/context";
import { createClient } from "@/lib/supabase/server";
import { Badge, Card, Notice, PageHeader, Table, td } from "@/components/ui";
import { TaskControls } from "@/components/task-controls";
import { AutoRefresh } from "@/components/auto-refresh";
import { AUTONOMY, RISK, TASK_ACTIONS, TASK_KIND, TASK_STATUS, dt, eur, taskTone } from "@/lib/format";

export default async function TaskDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requireCompany();
  const supabase = await createClient();
  const { data: t } = await supabase.from("tasks").select("*").eq("id", id).maybeSingle();
  if (!t) notFound();
  const [{ data: events }, { data: children }, { data: deps }] = await Promise.all([
    supabase.from("task_events").select("id, from_status, to_status, actor_kind, note, error, occurred_at").eq("task_id", id).order("occurred_at"),
    supabase.from("tasks").select("id, title, status, kind").eq("parent_task_id", id),
    supabase.from("task_dependencies").select("depends_on_id, tasks!task_dependencies_organization_id_company_id_depends_on_id_fkey(title, status)").eq("task_id", id),
  ]);
  const out = t.output as { summary?: string; result_markdown?: string; open_questions?: string[] } | null;
  const qr = t.quality_report as { passed?: boolean; issues?: string[]; content_assets?: string[] } | null;
  const can = ctx.permissions.has("task.write");
  const busy = ["queued", "running", "quality_check"].includes(t.status);
  return (
    <>
      <PageHeader title={t.title} sub={<span className="flex items-center gap-2"><Badge tone={taskTone(t.status)}>{TASK_STATUS[t.status]}</Badge> {TASK_KIND[t.kind]}{t.agent_code ? ` · ${t.agent_code}` : ""} {t.test_data && <Badge>Test</Badge>} <AutoRefresh active={busy && t.kind !== "human"} ms={6000} /></span>}
        actions={<Link href="/app/tasks" className="text-info underline">Zur Übersicht</Link>} />
      {can && ((TASK_ACTIONS[t.status]?.length ?? 0) > 0 || (t.kind === "human" && ["queued", "running"].includes(t.status))) && <Card className="mb-5"><TaskControls id={t.id} status={t.status} kind={t.kind} withNote /></Card>}
      {t.status === "blocked" && <Notice tone="err">Blockiert: {events?.at(-1)?.note ?? "Grund siehe Verlauf"}. Häufige Ursachen: kein KI-Budget, KI deaktiviert, API-Schlüssel fehlt.</Notice>}
      <div className="mt-5 grid gap-5 lg:grid-cols-[2fr_1fr]">
        <div className="space-y-5">
          <Card title="Auftrag">
            <dl className="grid grid-cols-[160px_1fr] gap-y-1.5 text-[14px]">
              <dt className="text-muted">Ziel</dt><dd className="whitespace-pre-wrap">{t.goal || "–"}</dd>
              <dt className="text-muted">Anweisungen</dt><dd className="whitespace-pre-wrap">{(t.input as { instructions?: string })?.instructions || "–"}</dd>
              {(t.input as { correction?: string })?.correction && <><dt className="text-muted">Nachbesserung</dt><dd>{(t.input as { correction?: string }).correction}</dd></>}
              <dt className="text-muted">Autonomie</dt><dd>{AUTONOMY[t.autonomy_level]}</dd>
              <dt className="text-muted">Risiko</dt><dd>{RISK[t.risk_class]}{t.external_effect ? " · wirkt nach außen" : ""}</dd>
              <dt className="text-muted">Kosten</dt><dd className="tabular">{t.kind === "agent" ? `${eur(t.actual_cost_micros)} von max. ${eur(t.cost_limit_micros)}` : "keine KI-Kosten"}</dd>
              <dt className="text-muted">Fällig</dt><dd>{dt(t.due_at)}</dd>
              {t.campaign_id && <><dt className="text-muted">Kampagne</dt><dd><Link className="text-info underline" href={`/app/campaigns/${t.campaign_id}`}>öffnen</Link></dd></>}
              {t.parent_task_id && <><dt className="text-muted">Übergeordnet</dt><dd><Link className="text-info underline" href={`/app/tasks/${t.parent_task_id}`}>öffnen</Link></dd></>}
            </dl>
          </Card>
          <Card title="Ergebnis">
            {out ? (
              <>
                {out.summary && <p className="mb-2 font-medium">{out.summary}</p>}
                {out.result_markdown && <pre className="whitespace-pre-wrap rounded-lg bg-bg p-3 font-sans text-[14px]">{out.result_markdown}</pre>}
                {out.open_questions?.length ? <div className="mt-3 text-[14px]"><strong>Offene Fragen:</strong><ul className="list-disc pl-5">{out.open_questions.map((q, i) => <li key={i}>{q}</li>)}</ul></div> : null}
              </>
            ) : <p className="text-muted">Noch kein Ergebnis.</p>}
            {t.evidence && <p className="mt-3 text-[14px]"><strong>Nachweis:</strong> {(t.evidence as { note?: string }).note}</p>}
          </Card>
          {qr && (
            <Card title="Qualitätsprüfung">
              <Badge tone={qr.passed ? "ok" : "warn"}>{qr.passed ? "bestanden" : "Hinweise"}</Badge>
              {qr.issues?.length ? <ul className="mt-2 list-disc pl-5 text-[14px]">{qr.issues.map((i, k) => <li key={k}>{i}</li>)}</ul> : null}
              {qr.content_assets?.length ? <div className="mt-2 text-[14px]">Erzeugte Entwürfe: {qr.content_assets.map((a) => <Link key={a} href={`/app/content/${a}`} className="mr-2 text-info underline">Entwurf</Link>)}</div> : null}
            </Card>
          )}
        </div>
        <div className="space-y-5">
          <Card title="Verlauf">
            <ol className="space-y-2 text-[13.5px]">
              {(events ?? []).map((e) => (
                <li key={e.id}><span className="tabular text-muted">{dt(e.occurred_at)}</span> → <strong>{TASK_STATUS[e.to_status]}</strong> <span className="text-muted">({e.actor_kind})</span>{e.note && <div className="text-muted">{e.note}</div>}</li>
              ))}
            </ol>
          </Card>
          {(deps?.length ?? 0) > 0 && (
            <Card title="Wartet auf">
              <ul className="text-[14px]">{deps!.map((d) => { const x = d.tasks as unknown as { title: string; status: string } | null; return <li key={d.depends_on_id}><Link className="text-info underline" href={`/app/tasks/${d.depends_on_id}`}>{x?.title}</Link> {x && <Badge tone={taskTone(x.status)}>{TASK_STATUS[x.status]}</Badge>}</li>; })}</ul>
            </Card>
          )}
          {(children?.length ?? 0) > 0 && (
            <Card title="Folgeaufgaben">
              <Table head={["Aufgabe", "Status"]}>{children!.map((c) => <tr key={c.id}><td className={td}><Link className="text-info underline" href={`/app/tasks/${c.id}`}>{c.title}</Link></td><td className={td}><Badge tone={taskTone(c.status)}>{TASK_STATUS[c.status]}</Badge></td></tr>)}</Table>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
