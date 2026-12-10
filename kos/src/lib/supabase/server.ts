import { createServerClient } from "@supabase/ssr";
import { createClient as createPlainClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { env, serverEnv } from "@/lib/env";

/** Supabase-Client mit Nutzer-JWT (RLS greift). */
export async function createClient() {
  const cookieStore = await cookies();
  return createServerClient(env.supabaseUrl, env.supabaseKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // In Server Components nicht setzbar; proxy.ts erneuert die Session.
        }
      },
    },
  });
}

/** Anonymer Client fuer oeffentliche RPCs (kein Tabellenzugriff, nur freigegebene Funktionen). */
export function createAnonClient() {
  return createPlainClient(env.supabaseUrl, env.supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** Nur fuer den Worker (Claim/Complete-RPCs). Niemals in Request-Pfaden fuer Nutzerdaten verwenden. */
export function createWorkerClient() {
  const { serviceKey } = serverEnv();
  if (!serviceKey) throw new Error("SUPABASE_SECRET_KEY fehlt (Worker nicht konfiguriert)");
  return createPlainClient(env.supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
