import { requireCompany } from "@/lib/context";
import { createClient } from "@/lib/supabase/server";
import { Badge, Card, Empty, Notice, PageHeader, Table, td } from "@/components/ui";
import { JOB_STATE, dt } from "@/lib/format";
import { cancelJob, retryJob } from "../actions";

export const metadata = { title: "KI-Aufträge" };

export default async function Jobs() {
  const ctx = await requireCompany();
  const supabase = await createClient();
  const { data } = await supabase.rpc("list_jobs", { p_company: ctx.company.id, p_campaign: null });
  const jobs = (data ?? []) as { id: string; kind: string; state: string; attempts: number; error: { message?: string } | null; output_summary: string | null; created_at: string; updated_at: string; cancel_requested: boolean }[];
  const can = ctx.permissions.has("content.write");
  return (
    <>
      <PageHeader title="KI-Aufträge" sub="Hintergrundaufträge mit Budgetreservierung. Keine laufende Aufgabe ist normal." />
      <Notice tone="info">Aufträge laufen in der Cloud über einen Worker mit Lease und Wiederholungslogik – unabhängig von Browser oder Rechner. Fehlt der API-Schlüssel, wird ein Auftrag als „Blockiert“ markiert statt einen Erfolg vorzutäuschen.</Notice>
      <Card className="mt-5">
        {jobs.length ? (
          <Table head={["Auftrag", "Status", "Versuche", "Ergebnis / Fehler", "Erstellt", ""]}>
            {jobs.map((j) => (
              <tr key={j.id}>
                <td className={td}>{j.kind === "content.draft_copy" ? "Textentwurf" : j.kind}</td>
                <td className={td}><Badge tone={j.state === "succeeded" ? "ok" : ["failed", "blocked", "dead_letter"].includes(j.state) ? "err" : "info"}>{JOB_STATE[j.state]}</Badge>{j.cancel_requested && j.state === "running" && <span className="ml-1 text-[12px] text-warn">Abbruch angefordert</span>}</td>
                <td className={`${td} tabular`}>{j.attempts}</td>
                <td className={td}>{j.error?.message ?? j.output_summary ?? "–"}</td>
                <td className={`${td} tabular`}>{dt(j.created_at)}</td>
                <td className={td}>
                  {can && ["queued", "retry_wait", "running", "blocked"].includes(j.state) && !j.cancel_requested && (
                    <form action={cancelJob}><input type="hidden" name="job_id" value={j.id} /><button className="text-info underline">Abbrechen</button></form>
                  )}
                  {can && ["blocked", "failed", "dead_letter"].includes(j.state) && (
                    <form action={retryJob}><input type="hidden" name="job_id" value={j.id} /><button className="text-info underline">Erneut versuchen</button></form>
                  )}
                </td>
              </tr>
            ))}
          </Table>
        ) : <Empty title="Keine Aufträge">KI-Textentwürfe starten Sie im Content-Editor.</Empty>}
      </Card>
    </>
  );
}
