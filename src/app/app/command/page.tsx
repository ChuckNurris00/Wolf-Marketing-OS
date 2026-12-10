import Link from "next/link";
import { requireCompany } from "@/lib/context";
import { createClient } from "@/lib/supabase/server";
import { Badge, Button, Card, Empty, Notice, PageHeader, inputClass } from "@/components/ui";
import { AutoRefresh } from "@/components/auto-refresh";
import { TASK_STATUS, dt, taskTone } from "@/lib/format";
import { sendCommand } from "../os-actions";

export const metadata = { title: "KI-Kommandozentrale" };

type Msg = { id: string; role: string; content: string; state: string; created_at: string; plan: { created_tasks?: { id: string; title: string }[]; campaign_id?: string; questions?: string[] } | null };

export default async function Command({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireCompany();
  const supabase = await createClient();
  const { data: sessions } = await supabase.from("command_sessions").select("id, title, updated_at")
    .eq("company_id", ctx.company.id).order("updated_at", { ascending: false }).limit(20);
  const sid = sp.s ?? sessions?.[0]?.id;
  const { data: msgs } = sid
    ? await supabase.from("command_messages").select("id, role, content, state, created_at, plan").eq("session_id", sid).order("created_at")
    : { data: [] };
  const list = (msgs ?? []) as Msg[];
  const taskIds = list.flatMap((m) => m.plan?.created_tasks?.map((t) => t.id) ?? []);
  const { data: tasks } = taskIds.length ? await supabase.from("tasks").select("id, title, status, agent_code, kind").in("id", taskIds) : { data: [] };
  const tmap = new Map((tasks ?? []).map((t) => [t.id, t]));
  const pending = list.some((m) => m.state === "pending");
  const can = ctx.permissions.has("task.write");
  const aiOn = ctx.features["ai.assist"]?.enabled;

  return (
    <>
      <PageHeader title="KI-Kommandozentrale" sub={`${ctx.company.name} – Aufgaben in natürlicher Sprache. Der CMSO-Agent plant, verteilt an Abteilungen und hält Freigaben ein.`} />
      {!aiOn && <Notice tone="warn">KI-Unterstützung ist für diese Firma deaktiviert (Einstellungen → Funktionen). Anweisungen werden dann als „blockiert“ beantwortet.</Notice>}
      <div className="mt-5 grid gap-5 lg:grid-cols-[220px_1fr]">
        <Card title="Verläufe">
          <ul className="space-y-1 text-[14px]">
            <li><Link href="/app/command?s=" className="text-info underline">+ Neuer Verlauf</Link></li>
            {(sessions ?? []).map((s) => (
              <li key={s.id}><Link href={`/app/command?s=${s.id}`} className={s.id === sid ? "font-medium" : "text-muted hover:text-ink"}>{s.title}</Link></li>
            ))}
          </ul>
        </Card>
        <Card title={<span className="flex items-center gap-3">Gespräch <AutoRefresh active={pending} /></span>}>
          <div className="space-y-3">
            {list.length === 0 && sp.s !== "" && <Empty title="Noch keine Anweisung">Beispiel: „Entwickle eine Kampagne für Flachdach-Eigentümer in Sankt Augustin inklusive Landingpage und Flyer.“</Empty>}
            {list.map((m) => (
              <div key={m.id} className={`rounded-lg border px-3 py-2 text-[14px] ${m.role === "user" ? "border-line bg-bg" : m.state === "failed" || m.state === "blocked" ? "border-err/30 bg-err-soft" : "border-info/30 bg-info-soft/40"}`}>
                <div className="mb-1 flex justify-between text-[12px] text-muted">
                  <span>{m.role === "user" ? "Sie" : m.role === "assistant" ? "CMSO-Agent" : "System"}{m.state === "pending" && " · plant …"}</span><span>{dt(m.created_at)}</span>
                </div>
                <div className="whitespace-pre-wrap">{m.content}</div>
                {m.plan?.created_tasks?.length ? (
                  <ul className="mt-2 space-y-1">
                    {m.plan.created_tasks.map((t) => {
                      const x = tmap.get(t.id);
                      return <li key={t.id} className="flex items-center gap-2"><Link href={`/app/tasks/${t.id}`} className="text-info underline">{x?.title ?? t.title}</Link>{x && <Badge tone={taskTone(x.status)}>{TASK_STATUS[x.status]}</Badge>}</li>;
                    })}
                  </ul>
                ) : null}
                {m.plan?.campaign_id && <div className="mt-1"><Link href={`/app/campaigns/${m.plan.campaign_id}`} className="text-info underline">Kampagnenentwurf öffnen</Link></div>}
                {m.plan?.questions?.length ? <div className="mt-2 text-[13px]"><strong>Rückfragen:</strong><ul className="list-disc pl-5">{m.plan.questions.map((q, i) => <li key={i}>{q}</li>)}</ul></div> : null}
              </div>
            ))}
          </div>
          {can ? (
            <form action={sendCommand} className="mt-4 space-y-2">
              <input type="hidden" name="session_id" value={sp.s === "" ? "" : sid ?? ""} />
              <textarea name="text" rows={3} required minLength={3} maxLength={4000} className={inputClass} placeholder="Was soll das Marketing-Team tun?" />
              <div className="flex items-center justify-between gap-3">
                <span className="text-[12.5px] text-muted">Planung kostet KI-Budget (Schätzung ca. 0,40 €). Ergebnisse mit Außenwirkung brauchen immer eine Freigabe.</span>
                <Button type="submit">Senden</Button>
              </div>
            </form>
          ) : <Notice tone="info">Zum Erteilen von Aufträgen fehlt das Recht „task.write“.</Notice>}
        </Card>
      </div>
    </>
  );
}
