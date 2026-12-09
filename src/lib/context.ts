import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export const COMPANY_COOKIE = "mso_company";

export type Company = { id: string; organization_id: string; name: string; slug: string; timezone: string };
export type AppContext = {
  userId: string;
  authId: string;
  displayName: string;
  email: string;
  companies: Company[];
  company: Company | null;
  permissions: Set<string>;
  features: Record<string, { enabled: boolean; config: Record<string, unknown> }>;
};

/** Laedt Nutzer, erlaubte Firmen und Rechte. Der Firmenwechsel ist nur Anzeige; Rechte prueft die DB. */
export const getContext = cache(async (): Promise<AppContext> => {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login");
  const { data: me } = await supabase.from("users").select("id, display_name").eq("auth_user_id", auth.user.id).single();
  if (!me) redirect("/login?error=profil");
  const { data: companies } = await supabase
    .from("companies")
    .select("id, organization_id, name, slug, timezone")
    .order("name");
  const list = (companies ?? []) as Company[];
  const store = await cookies();
  const wanted = store.get(COMPANY_COOKIE)?.value;
  const company = list.find((c) => c.id === wanted) ?? list[0] ?? null;

  const permissions = new Set<string>();
  const features: AppContext["features"] = {};
  if (company) {
    const { data: cm } = await supabase
      .from("company_memberships")
      .select("role_id, status")
      .eq("company_id", company.id)
      .eq("user_id", me.id)
      .eq("status", "active")
      .maybeSingle();
    if (cm) {
      const { data: rp } = await supabase.from("role_permissions").select("permissions(code)").eq("role_id", cm.role_id);
      for (const r of rp ?? []) {
        const p = r.permissions as unknown as { code: string } | null;
        if (p) permissions.add(p.code);
      }
    }
    const { data: feats } = await supabase.from("company_features").select("feature_key, enabled, config").eq("company_id", company.id);
    for (const f of feats ?? []) features[f.feature_key] = { enabled: f.enabled, config: f.config ?? {} };
  }
  return {
    userId: me.id,
    authId: auth.user.id,
    displayName: me.display_name,
    email: auth.user.email ?? "",
    companies: list,
    company,
    permissions,
    features,
  };
});

/** Fuer Seiten, die eine aktive Firma voraussetzen. */
export async function requireCompany() {
  const ctx = await getContext();
  if (!ctx.company) redirect("/setup");
  return ctx as AppContext & { company: Company };
}
