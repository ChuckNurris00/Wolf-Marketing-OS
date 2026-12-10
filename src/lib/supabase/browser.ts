import { createBrowserClient } from "@supabase/ssr";
import { env } from "@/lib/env";

/** Browser-Client mit Sitzung aus Cookies; nur für direkte Storage-Uploads (RLS greift). */
export function createBrowserSupabase() {
  return createBrowserClient(env.supabaseUrl, env.supabaseKey);
}
