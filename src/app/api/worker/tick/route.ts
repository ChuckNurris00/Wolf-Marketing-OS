import { NextResponse, type NextRequest } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { createWorkerClient } from "@/lib/supabase/server";
import { serverEnv } from "@/lib/env";
import { drain } from "@/lib/worker/core";
import { syncAll } from "@/lib/integration/sync";

export const maxDuration = 60;

/** Cloud-Tick: wird minuetlich von pg_cron (Supabase) aufgerufen. Geschuetzt per Shared Secret. */
export async function POST(req: NextRequest) {
  const { workerSecret, anthropicKey, anthropicModel } = serverEnv();
  const given = req.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  const ok = workerSecret.length >= 32 && given.length === workerSecret.length &&
    timingSafeEqual(Buffer.from(given), Buffer.from(workerSecret));
  if (!ok) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!serverEnv().serviceKey) {
    return NextResponse.json({ error: "worker_not_configured", hint: "SUPABASE_SECRET_KEY in Vercel setzen" }, { status: 503 });
  }
  const db = createWorkerClient();
  const results = await drain(db, {
    workerId: `vercel-${process.env.VERCEL_REGION ?? "local"}`,
    anthropicKey,
    model: anthropicModel,
  });
  // Live-Verbindungen zum Kaufmännischen OS (nur wenn mode=live und Ziel konfiguriert)
  const sync = await syncAll(db).catch((e) => [{ error: String(e) }]);
  return NextResponse.json({ processed: results.length, results, sync });
}
