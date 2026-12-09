/**
 * Dauerhafter Node-Worker (lokal oder als Cloud-Worker, z.B. Render Frankfurt).
 * Start: npm run worker  (benoetigt NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY, optional ANTHROPIC_API_KEY)
 */
import { createClient } from "@supabase/supabase-js";
import { runOnce } from "../src/lib/worker/core";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;
if (!url || !key) {
  console.error("NEXT_PUBLIC_SUPABASE_URL und SUPABASE_SECRET_KEY setzen");
  process.exit(1);
}
const db = createClient(url, key, { auth: { persistSession: false } });
const cfg = {
  workerId: process.env.WORKER_ID ?? `node-${process.pid}`,
  anthropicKey: process.env.ANTHROPIC_API_KEY ?? "",
  model: process.env.ANTHROPIC_MODEL ?? "claude-opus-5-5",
};
let stopping = false;
process.on("SIGTERM", () => (stopping = true));
process.on("SIGINT", () => (stopping = true));

async function loop() {
  console.log(JSON.stringify({ msg: "worker gestartet", worker: cfg.workerId, model: cfg.model, ai: Boolean(cfg.anthropicKey) }));
  while (!stopping) {
    try {
      const r = await runOnce(db, cfg);
      if (r.processed) console.log(JSON.stringify({ msg: "job", ...r }));
      else await new Promise((res) => setTimeout(res, 3000));
    } catch (e) {
      console.error(JSON.stringify({ msg: "worker fehler", error: String(e) }));
      await new Promise((res) => setTimeout(res, 10000));
    }
  }
  console.log("worker beendet");
}
loop();
