import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Deterministische Prozesse (Masterauftrag §8: "Nicht jede Aufgabe benötigt KI").
 * Jeder Prozess ist normaler Code bzw. SQL, ohne Modellkosten.
 */
export async function runDeterministic(db: SupabaseClient, ctx: Record<string, unknown>): Promise<Record<string, unknown>> {
  const task = (ctx.task ?? {}) as { id?: string; process?: string };
  const company = (ctx.company ?? {}) as { id?: string };
  switch (task.process) {
    case "report.daily":
    case "report.weekly":
    case "report.monthly": {
      const { data, error } = await db.rpc("worker_generate_report", {
        p_company: company.id, p_kind: task.process.split(".")[1],
      });
      if (error) throw new Error(error.message);
      const r = data as { report_id: string; summary: string };
      return {
        summary: r.summary,
        result_markdown: `Bericht erstellt (ID ${r.report_id}).`,
        self_check: { passed: true, issues: [] },
        report_id: r.report_id,
      };
    }
    default:
      throw new Error(`Unbekannter deterministischer Prozess: ${task.process ?? "–"}`);
  }
}
