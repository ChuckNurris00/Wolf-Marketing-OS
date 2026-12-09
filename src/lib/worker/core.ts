import type { SupabaseClient } from "@supabase/supabase-js";
import { draftCopy, mergeDraft, ModelUnavailableError } from "@/lib/ai/gateway";

type ClaimedJob = {
  id: string;
  kind: string;
  input: Record<string, unknown>;
  attempt: number;
  lease_token: string;
  company_id: string;
  campaign_id: string | null;
  context: Record<string, unknown> & { current_body?: Record<string, unknown> | null };
};

export type WorkerConfig = { workerId: string; anthropicKey: string; model: string; leaseSeconds?: number };

/** Holt hoechstens einen Job, fuehrt ihn aus und meldet das Ergebnis mit Fencing-Token zurueck. */
export async function runOnce(db: SupabaseClient, cfg: WorkerConfig): Promise<{ processed: boolean; jobId?: string; state?: string }> {
  const { data: job, error } = await db.rpc("worker_claim_job", { p_worker: cfg.workerId, p_lease_seconds: cfg.leaseSeconds ?? 180 });
  if (error) throw new Error(`Claim fehlgeschlagen: ${error.message}`);
  if (!job) return { processed: false };
  const j = job as ClaimedJob;
  try {
    if (j.kind === "content.draft_copy") {
      const kind = String(j.input.kind) === "print" ? "print" : "landingpage";
      const current = (j.context.current_body ?? {}) as Record<string, unknown>;
      const ctx = { company: j.context.company, profile: j.context.profile, campaign: j.context.campaign };
      const { draft, usage } = await draftCopy({
        apiKey: cfg.anthropicKey,
        model: cfg.model,
        kind,
        context: ctx,
        currentBody: current,
        instructions: typeof j.input.instructions === "string" ? j.input.instructions : undefined,
      });
      const body = mergeDraft(kind, current, draft);
      const { data, error: cErr } = await db.rpc("worker_complete_job", {
        p_job: j.id, p_lease_token: j.lease_token, p_worker: cfg.workerId,
        p_output: { body, summary: `Entwurf erstellt (${draft.review_notes.length} Prüfhinweise)`, review_notes: draft.review_notes },
        p_usage: usage,
      });
      if (cErr) throw new Error(cErr.message);
      return { processed: true, jobId: j.id, state: (data as { ok: boolean }).ok ? "succeeded" : "lease_lost" };
    }
    await db.rpc("worker_fail_job", {
      p_job: j.id, p_lease_token: j.lease_token, p_worker: cfg.workerId,
      p_error: { message: `Unbekannter Auftragstyp ${j.kind}` }, p_retryable: false, p_blocked: false,
    });
    return { processed: true, jobId: j.id, state: "failed" };
  } catch (e) {
    const err = e instanceof ModelUnavailableError ? e : new ModelUnavailableError(String(e), true);
    const { data } = await db.rpc("worker_fail_job", {
      p_job: j.id, p_lease_token: j.lease_token, p_worker: cfg.workerId,
      p_error: { message: err.message }, p_retryable: err.retryable, p_blocked: err.blocked,
    });
    return { processed: true, jobId: j.id, state: (data as { state?: string } | null)?.state ?? "failed" };
  }
}

/** Arbeitet bis zu maxJobs oder bis die Zeit fast abgelaufen ist (fuer Serverless-Tick). */
export async function drain(db: SupabaseClient, cfg: WorkerConfig, maxJobs = 3, budgetMs = 50_000) {
  const started = Date.now();
  const results = [];
  for (let i = 0; i < maxJobs && Date.now() - started < budgetMs; i++) {
    const r = await runOnce(db, cfg);
    if (!r.processed) break;
    results.push(r);
  }
  return results;
}
