import { requireCompany } from "@/lib/context";
import { createClient } from "@/lib/supabase/server";
import { Badge, Button, Card, Field, Notice, PageHeader, Table, inputClass, td } from "@/components/ui";
import { dt } from "@/lib/format";
import { grantAccess, revokeAccess, toggleFeature, updateProfile, updateScoring } from "../actions";

export const metadata = { title: "Einstellungen" };

const FEATURES: Record<string, { label: string; locked?: boolean }> = {
  "campaigns": { label: "Kampagnen" },
  "ai.assist": { label: "KI-Textentwürfe (mit Budget)" },
  "inbound.capture": { label: "Anfragen über Landingpage annehmen" },
  "lead.classify": { label: "Leads regelbasiert bewerten" },
  "lead.prioritize": { label: "Priorität automatisch setzen" },
  "human.assignment": { label: "Zuweisung an Mitarbeiter" },
  "approval.four_eyes": { label: "Vier-Augen-Prinzip bei Freigaben" },
  "outbound.send": { label: "Automatischer Versand an Kunden", locked: true },
  "auto.followup": { label: "Automatische Nachfassaktionen", locked: true },
  "quote.binding": { label: "Verbindliche Angebote", locked: true },
  "order.commit": { label: "Auftragsabwicklung", locked: true },
};
const ROLES: Record<string, string> = { admin: "Administrator", marketing_manager: "Marketing", reviewer: "Freigabe-Prüfer", sales_agent: "Vertrieb", viewer: "Lesend", owner: "Inhaber" };

export default async function Settings() {
  const ctx = await requireCompany();
  const supabase = await createClient();
  const admin = ctx.permissions.has("company.admin");
  const [{ data: profile }, { data: members }, { data: roles }, { data: users }] = await Promise.all([
    supabase.from("company_profiles").select("*").eq("company_id", ctx.company.id).order("version", { ascending: false }).limit(1).maybeSingle(),
    admin ? supabase.from("company_memberships").select("id, user_id, role_id, status, created_at").eq("company_id", ctx.company.id) : Promise.resolve({ data: null }),
    supabase.from("roles").select("id, code"),
    supabase.from("users").select("id, display_name"),
  ]);
  const scoring = (ctx.features["lead.classify"]?.config ?? {}) as { regions?: string[]; confirmed?: boolean; confirmed_by?: string; confirmed_at?: string; version?: string; weights?: Record<string, number>; note?: string };
  const brand = (profile?.brand ?? {}) as Record<string, string>;
  const legal = (profile?.legal_notice ?? {}) as Record<string, string>;
  return (
    <>
      <PageHeader title="Einstellungen" sub={ctx.company.name} actions={<><a href="/app/settings/autonomy" className="rounded-lg border border-line px-3.5 py-2 text-[14px] font-medium">Autonomie & Budgetmodus</a><a href={`/api/export/${ctx.company.id}`} className="rounded-lg border border-line px-3.5 py-2 text-[14px] font-medium">Datenexport</a></>} />
      {!admin && <Notice tone="info">Sie können Einstellungen ansehen, aber nicht ändern (Recht „Firma verwalten“ fehlt).</Notice>}
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card title={`Unternehmensprofil (Version ${profile?.version ?? "–"})`}>
          <form action={updateProfile} className="space-y-3">
            <fieldset disabled={!admin} className="space-y-3">
              <Field label="Geschäftsmodell / Leistungen"><textarea name="business_model" rows={3} defaultValue={profile?.business_model} className={inputClass} /></Field>
              <Field label="Website"><input name="website_url" type="url" defaultValue={profile?.website_url ?? ""} className={inputClass} /></Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Telefon"><input name="phone" defaultValue={brand.phone} className={inputClass} /></Field>
                <Field label="E-Mail"><input name="email" defaultValue={brand.email} className={inputClass} /></Field>
                <Field label="Markenfarbe"><input name="brand_color" defaultValue={brand.color ?? "#096B58"} className={inputClass} /></Field>
                <Field label="Adresse"><input name="address" defaultValue={brand.address} className={inputClass} /></Field>
              </div>
              <Field label="Verantwortliche Stelle (rechtlich)"><input name="responsible" defaultValue={legal.responsible} className={inputClass} /></Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Impressum-URL"><input name="imprint_url" type="url" defaultValue={legal.imprint_url} className={inputClass} /></Field>
                <Field label="Datenschutz-URL"><input name="privacy_url" type="url" defaultValue={legal.privacy_url} className={inputClass} /></Field>
              </div>
              {admin && <Button type="submit">Als neue Profilversion speichern</Button>}
            </fieldset>
          </form>
          <p className="mt-2 text-[12.5px] text-muted">Das Profil dient KI-Entwürfen als Kontext. Bestätigte Fakten hier pflegen statt sie im Text zu erfinden.</p>
        </Card>
        <Card title="Lead-Bewertungsregel" actions={<Badge tone={scoring.confirmed ? "ok" : "warn"}>{scoring.confirmed ? "bestätigt" : "unbestätigt"}</Badge>}>
          <p className="text-[14px]">Gewichte: Region {scoring.weights?.region ?? 30} · Beratungswunsch {scoring.weights?.pv_consultation ?? 30} · Flachdach {scoring.weights?.flat_roof ?? 20} · Zeitraum {scoring.weights?.timeframe ?? 20}. Score nur aus bekannten Angaben; unter 60 % Datenabdeckung „Daten ergänzen“.</p>
          {scoring.note && <p className="mt-2 text-[13px] text-warn">{scoring.note}</p>}
          <form action={updateScoring} className="mt-3 space-y-3">
            <fieldset disabled={!admin} className="space-y-3">
              <Field label="Zielgebiet: Postleitzahlen" hint="Durch Komma oder Leerzeichen getrennt"><input name="regions" defaultValue={(scoring.regions ?? []).join(", ")} className={inputClass} /></Field>
              <label className="flex items-center gap-2 text-[14px]"><input type="checkbox" name="confirmed" defaultChecked={scoring.confirmed} /> Regel durch zuständigen Mitarbeiter geprüft und bestätigt</label>
              {admin && <Button type="submit">Speichern</Button>}
            </fieldset>
          </form>
          {scoring.confirmed_at && <p className="mt-2 text-[12.5px] text-muted">Bestätigt von {scoring.confirmed_by} am {dt(scoring.confirmed_at)}</p>}
        </Card>
        <Card title="Funktionen dieser Firma">
          <ul className="divide-y divide-line">
            {Object.entries(FEATURES).map(([k, f]) => {
              const on = ctx.features[k]?.enabled ?? false;
              return (
                <li key={k} className="flex items-center justify-between gap-3 py-2">
                  <span className="text-[14px]">{f.label}{f.locked && <span className="ml-2 text-[12px] text-muted">im Pilot gesperrt</span>}</span>
                  {f.locked ? <Badge>aus</Badge> : admin ? (
                    <form action={toggleFeature}><input type="hidden" name="feature_key" value={k} /><input type="hidden" name="enabled" value={on ? "false" : "true"} />
                      <button className={`rounded-full border px-3 py-0.5 text-[13px] ${on ? "border-accent bg-accent-soft text-accent" : "border-line text-muted"}`}>{on ? "an" : "aus"}</button></form>
                  ) : <Badge tone={on ? "ok" : "neutral"}>{on ? "an" : "aus"}</Badge>}
                </li>
              );
            })}
          </ul>
        </Card>
        <Card title="Zugriffe">
          {admin ? (
            <>
              <Table head={["Person", "Rolle", "Status", ""]}>
                {(members ?? []).map((m) => (
                  <tr key={m.id}>
                    <td className={td}>{users?.find((u) => u.id === m.user_id)?.display_name ?? "–"}</td>
                    <td className={td}>{ROLES[roles?.find((r) => r.id === m.role_id)?.code ?? ""] ?? "–"}</td>
                    <td className={td}><Badge tone={m.status === "active" ? "ok" : "neutral"}>{m.status === "active" ? "aktiv" : "entzogen"}</Badge></td>
                    <td className={td}>{m.status === "active" && m.user_id !== ctx.userId && (
                      <form action={revokeAccess}><input type="hidden" name="user_id" value={m.user_id} /><button className="text-err underline">Entziehen</button></form>)}</td>
                  </tr>
                ))}
              </Table>
              <form action={grantAccess} className="mt-4 grid grid-cols-[1fr_auto_auto] items-end gap-2">
                <Field label="E-Mail (bereits registriert)"><input name="email" type="email" required className={inputClass} /></Field>
                <Field label="Rolle"><select name="role" className={inputClass}>{Object.entries(ROLES).filter(([k]) => k !== "owner").map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
                <Button type="submit">Zugriff geben</Button>
              </form>
              <p className="mt-2 text-[12.5px] text-muted">Zugriff gilt nur für diese Firma. Die Person registriert sich vorher selbst unter /login.</p>
            </>
          ) : <p className="text-muted">Nur für Administratoren sichtbar.</p>}
        </Card>
      </div>
    </>
  );
}
