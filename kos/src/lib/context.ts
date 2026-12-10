import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export const COMPANY_COOKIE = "kos_company";

export type Company = { id: string; organization_id: string; name: string; slug: string; industry_code: string | null };
export type Settings = Record<string, unknown> & {
  legal_name: string | null; street: string | null; postal_code: string | null; city: string | null; country: string | null;
  tax_number: string | null; vat_id: string | null; payment_terms_days: number | null; quote_validity_days: number | null;
  four_eyes: boolean; industry_modules: string[]; autonomy: Record<string, string>;
};
export type AppContext = {
  userId: string;
  displayName: string;
  email: string;
  companies: Company[];
  company: Company | null;
  permissions: Set<string>;
  settings: Settings | null;
};

/** Laedt Nutzer, erlaubte Firmen und KOS-Rechte. Die Firmenauswahl ist nur Anzeige; Rechte prueft die Datenbank. */
export const getContext = cache(async (): Promise<AppContext> => {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login");
  const { data: me } = await supabase.from("users").select("id, display_name").eq("auth_user_id", auth.user.id).single();
  if (!me) redirect("/login?err=Profil%20fehlt");
  const { data: companies } = await supabase.from("companies").select("id, organization_id, name, slug, industry_code").order("name");
  const list = (companies ?? []) as Company[];
  const store = await cookies();
  const wanted = store.get(COMPANY_COOKIE)?.value;
  const company = list.find((c) => c.id === wanted) ?? list[0] ?? null;

  const permissions = new Set<string>();
  let settings: Settings | null = null;
  if (company) {
    const { data: cm } = await supabase.from("company_memberships").select("role_id")
      .eq("company_id", company.id).eq("user_id", me.id).eq("status", "active").maybeSingle();
    if (cm) {
      const { data: rp } = await supabase.from("role_permissions").select("permissions(code)").eq("role_id", cm.role_id);
      for (const r of rp ?? []) {
        const p = r.permissions as unknown as { code: string } | null;
        if (p) permissions.add(p.code);
      }
    }
    if (permissions.has("kos.read")) {
      await supabase.rpc("kos_ensure_settings", { p_company: company.id });
      const { data: s } = await supabase.from("kos_company_settings").select("*").eq("company_id", company.id).maybeSingle();
      settings = (s as Settings) ?? null;
    }
  }
  return { userId: me.id, displayName: me.display_name, email: auth.user.email ?? "", companies: list, company, permissions, settings };
});

export async function requireCompany() {
  const ctx = await getContext();
  if (!ctx.company) redirect("/setup");
  return ctx as AppContext & { company: Company };
}

export const can = (ctx: AppContext, p: string) => ctx.permissions.has(p);
