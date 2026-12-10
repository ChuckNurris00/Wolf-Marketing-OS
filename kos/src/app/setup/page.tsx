import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Button, Field, Notice, inputClass } from "@/components/ui";

export const metadata = { title: "Einrichtung" };

async function claim(formData: FormData) {
  "use server";
  const supabase = await createClient();
  const { error } = await supabase.rpc("bootstrap_claim", { p_token: String(formData.get("token") ?? "").trim() });
  if (error) redirect(`/setup?err=${encodeURIComponent(error.message)}`);
  redirect("/app?ok=" + encodeURIComponent("Einrichtung abgeschlossen – Sie sind Inhaber aller Pilotfirmen"));
}

export default async function SetupPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login");
  const { count } = await supabase.from("companies").select("id", { count: "exact", head: true });
  if ((count ?? 0) > 0 && !sp.err) redirect("/app");
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-md space-y-4">
        <h1 className="text-2xl font-semibold">Zugang einrichten</h1>
        <p className="text-muted">Ihr Konto ist angemeldet, hat aber noch keinen Zugriff auf eine Firma. Geben Sie den einmaligen Einrichtungscode ein oder lassen Sie sich von einem Administrator einladen. Haben Sie den Code bereits im Marketing &amp; Sales OS eingelöst, gilt der Zugang automatisch auch hier.</p>
        {sp.err && <Notice tone="err">{sp.err}</Notice>}
        <form action={claim} className="space-y-4 rounded-[10px] border border-line bg-panel p-5">
          <Field label="Einrichtungscode"><input name="token" required className={inputClass} autoComplete="off" /></Field>
          <Button type="submit">Einlösen</Button>
        </form>
        <form action="/auth/signout" method="post"><button className="text-[14px] text-info underline">Abmelden</button></form>
      </div>
    </main>
  );
}
