import { signIn, signUp } from "./actions";
import { Button, Field, Notice, inputClass } from "@/components/ui";

export const metadata = { title: "Anmelden" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const signup = sp.mode === "signup";
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <div className="text-[13px] font-medium uppercase tracking-wider text-accent">Marketing & Sales OS</div>
          <h1 className="mt-1 text-2xl font-semibold">{signup ? "Konto anlegen" : "Anmelden"}</h1>
        </div>
        <div className="space-y-3">
          {sp.err && <Notice tone="err">{sp.err}</Notice>}
          {sp.ok && <Notice tone="ok">{sp.ok}</Notice>}
        </div>
        <form action={signup ? signUp : signIn} className="mt-4 space-y-4 rounded-[10px] border border-line bg-panel p-5">
          <input type="hidden" name="next" value={sp.next ?? ""} />
          {signup && (
            <Field label="Name"><input name="display_name" required className={inputClass} autoComplete="name" /></Field>
          )}
          <Field label="E-Mail"><input name="email" type="email" required className={inputClass} autoComplete="email" /></Field>
          <Field label="Passwort" hint={signup ? "Mindestens 10 Zeichen" : undefined}>
            <input name="password" type="password" required minLength={signup ? 10 : 1} className={inputClass}
              autoComplete={signup ? "new-password" : "current-password"} />
          </Field>
          <Button type="submit" className="w-full">{signup ? "Registrieren" : "Anmelden"}</Button>
        </form>
        <p className="mt-4 text-center text-[14px] text-muted">
          {signup ? <a className="text-info underline" href="/login">Schon registriert? Anmelden</a>
            : <a className="text-info underline" href="/login?mode=signup">Neues Konto anlegen</a>}
        </p>
        <p className="mt-6 text-center text-[12.5px] text-muted">Zugriff auf Firmen erhalten Sie nur durch Einladung eines Administrators oder mit einem Einrichtungscode.</p>
      </div>
    </main>
  );
}
