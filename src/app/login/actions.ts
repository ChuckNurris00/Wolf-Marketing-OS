"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";

const s = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

export async function signIn(formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email: s(formData, "email"), password: s(formData, "password") });
  if (error) redirect(`/login?err=${encodeURIComponent("Anmeldung fehlgeschlagen: E-Mail oder Passwort falsch bzw. E-Mail noch nicht bestätigt")}`);
  const next = s(formData, "next");
  redirect(next.startsWith("/app") ? next : "/app");
}

export async function signUp(formData: FormData) {
  const supabase = await createClient();
  const password = s(formData, "password");
  if (password.length < 10) redirect(`/login?mode=signup&err=${encodeURIComponent("Passwort mindestens 10 Zeichen")}`);
  const h = await headers();
  const origin = h.get("origin") ?? process.env.NEXT_PUBLIC_SITE_URL ?? "";
  const { data, error } = await supabase.auth.signUp({
    email: s(formData, "email"),
    password,
    options: { data: { display_name: s(formData, "display_name") }, emailRedirectTo: `${origin}/auth/confirm` },
  });
  if (error) redirect(`/login?mode=signup&err=${encodeURIComponent(error.message)}`);
  if (data.session) redirect("/setup");
  redirect(`/login?ok=${encodeURIComponent("Registriert. Bitte E-Mail-Adresse über den Link in der Bestätigungsmail bestätigen und dann anmelden.")}`);
}
