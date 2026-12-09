/** Zentrale Umgebungsvariablen. Server-Secrets nie in Client-Komponenten importieren. */
export const env = {
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
  supabaseKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "",
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
};

export function serverEnv() {
  return {
    serviceKey: process.env.SUPABASE_SECRET_KEY ?? "",
    anthropicKey: process.env.ANTHROPIC_API_KEY ?? "",
    anthropicModel: process.env.ANTHROPIC_MODEL ?? "claude-opus-5-5",
    workerSecret: process.env.WORKER_SECRET ?? "",
  };
}
