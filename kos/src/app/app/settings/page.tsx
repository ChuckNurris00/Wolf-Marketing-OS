import { requireCompany, can } from "@/lib/context";
import { createClient } from "@/lib/supabase/server";
import { Badge, Button, Card, Field, Notice, PageHeader, Table, inputClass, td } from "@/components/ui";
import { MODULES, dt, pct } from "@/lib/format";
import { addTaxRate, confirmMasterData, saveNumberRange, saveSettings, toggleTaxRate } from "../actions";
import type { Row } from "@/lib/types";

export const metadata = { title: "Firma & Steuern" };

export default async function Settings() {
  const ctx = await requireCompany();
  const sb = await createClient();
  const s = (ctx.settings ?? {}) as Row;
  const [tr, nr] = await Promise.all([
    sb.from("kos_tax_rates").select("*").eq("company_id", ctx.company.id).order("rate_percent", { ascending: false }),
    sb.from("kos_number_ranges").select("*").eq("company_id", ctx.company.id).order("doc_type"),
  ]);
  const admin = can(ctx, "kos.admin");
  const v = (k: string) => (s[k] ?? "") as string;
  const DOC: Record<string, string> = { quote: "Angebote", order: "Aufträge", invoice: "Rechnungen", credit_note: "Stornorechnungen", customer: "Kunden" };
  return (
    <>
      <PageHeader title="Firma & Steuern" sub={`${ctx.company.name}: Pflichtangaben für Belege, Steuersätze, Nummernkreise, Freigaberegeln`} />
      <div className="mb-5"><Notice tone="info">Das System erfindet keine Firmen-, Steuer- oder Rechtsdaten. Alles hier pflegt Ihr Unternehmen selbst; die steuerliche Behandlung (z. B. Regelbesteuerung oder Kleinunternehmerregelung) bitte mit der Steuerberatung festlegen.</Notice></div>
      <Card title={<>Firmenstammdaten {s.master_data_confirmed_at ? <Badge tone="ok">bestätigt {dt(s.master_data_confirmed_at)}</Badge> : <Badge tone="warn">unbestätigt</Badge>}</>}>
        <form action={saveSettings} className="grid gap-3 md:grid-cols-3">
          <fieldset disabled={!admin} className="contents">
            <div className="md:col-span-2"><Field label="Vollständiger Firmenname (wie im Register/Gewerbe)"><input name="legal_name" defaultValue={v("legal_name")} className={inputClass} /></Field></div>
            <Field label="Geschäftsführung / Inhaber"><input name="managing_directors" defaultValue={v("managing_directors")} className={inputClass} /></Field>
            <Field label="Straße und Nr."><input name="street" defaultValue={v("street")} className={inputClass} /></Field>
            <Field label="PLZ"><input name="postal_code" defaultValue={v("postal_code")} className={inputClass} /></Field>
            <Field label="Ort"><input name="city" defaultValue={v("city")} className={inputClass} /></Field>
            <Field label="Land"><input name="country" defaultValue={v("country")} className={inputClass} /></Field>
            <Field label="Steuernummer"><input name="tax_number" defaultValue={v("tax_number")} className={inputClass} /></Field>
            <Field label="USt-IdNr."><input name="vat_id" defaultValue={v("vat_id")} className={inputClass} /></Field>
            <Field label="Registerangaben (falls vorhanden)"><input name="register_info" defaultValue={v("register_info")} className={inputClass} /></Field>
            <Field label="E-Mail"><input name="email" defaultValue={v("email")} className={inputClass} /></Field>
            <Field label="Telefon"><input name="phone" defaultValue={v("phone")} className={inputClass} /></Field>
            <Field label="Website"><input name="website" defaultValue={v("website")} className={inputClass} /></Field>
            <Field label="Bank"><input name="bank_name" defaultValue={v("bank_name")} className={inputClass} /></Field>
            <Field label="IBAN"><input name="iban" defaultValue={v("iban")} className={inputClass} /></Field>
            <Field label="BIC"><input name="bic" defaultValue={v("bic")} className={inputClass} /></Field>
            <Field label="Zahlungsziel (Tage)" hint="leer = Fälligkeit je Rechnung eingeben"><input name="payment_terms_days" defaultValue={v("payment_terms_days")} className={inputClass} /></Field>
            <Field label="Angebotsgültigkeit (Tage)" hint="leer = je Angebot eingeben"><input name="quote_validity_days" defaultValue={v("quote_validity_days")} className={inputClass} /></Field>
            <div className="md:col-span-3"><Field label="Fußzeile auf Belegen"><textarea name="document_footer" rows={2} defaultValue={v("document_footer")} className={inputClass} /></Field></div>
            <div className="md:col-span-3">
              <span className="mb-1 block text-[13.5px] font-medium">Branchenmodule</span>
              <div className="flex flex-wrap gap-4 text-[14px]">{Object.entries(MODULES).map(([k, l]) => (
                <label key={k} className="flex items-center gap-2"><input type="checkbox" name="industry_modules" value={k} defaultChecked={(s.industry_modules ?? []).includes(k)} /> {l}</label>))}</div>
            </div>
            <label className="flex items-center gap-2 text-[14px] md:col-span-3"><input type="checkbox" name="four_eyes" defaultChecked={!!s.four_eyes} />
              Vier-Augen-Prinzip: Antragsteller darf eigene Angebote/Rechnungen nicht selbst freigeben (Inhaber kann mit Begründung übersteuern)</label>
            {admin && <div className="flex gap-2 md:col-span-3"><Button>Speichern</Button></div>}
          </fieldset>
        </form>
        {admin && <form action={confirmMasterData} className="mt-3"><Button variant="secondary">Stammdaten als geprüft bestätigen</Button></form>}
      </Card>
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card title="Steuersätze">
          {((tr.data ?? []) as Row[]).length === 0 && <p className="mb-3 text-[14px] text-warn">Noch kein Steuersatz. Ohne Steuersatz können keine Belege freigegeben werden.</p>}
          <Table head={["Bezeichnung", "Satz", "Hinweis auf Rechnung", ""]}>
            {((tr.data ?? []) as Row[]).map((t) => (
              <tr key={t.id}><td className={td}>{t.label}</td><td className={`${td} tabular`}>{pct(t.rate_percent)}</td><td className={td}>{t.invoice_note ?? "–"}</td>
                <td className={td}>{admin && <form action={toggleTaxRate}><input type="hidden" name="id" value={t.id} /><input type="hidden" name="active" value={String(!t.active)} />
                  <Button variant="ghost" className="!px-2 !py-1 text-[13px]">{t.active ? "deaktivieren" : "aktivieren"}</Button></form>}</td></tr>
            ))}
          </Table>
          {admin && <form action={addTaxRate} className="mt-4 grid gap-2 md:grid-cols-2">
            <Field label="Bezeichnung"><input name="label" required placeholder="z. B. Regelsatz" className={inputClass} /></Field>
            <Field label="Satz in %"><input name="rate_percent" required className={inputClass} /></Field>
            <div className="md:col-span-2"><Field label="Pflichthinweis auf Rechnung (optional)" hint="z. B. Hinweis bei Steuerbefreiung – Wortlaut mit Steuerberatung klären"><input name="invoice_note" className={inputClass} /></Field></div>
            <div><Button variant="secondary">Steuersatz anlegen</Button></div>
          </form>}
          <p className="mt-3 text-[12.5px] text-muted">Sätze sind nach Anlage unveränderlich (nur aktivieren/deaktivieren), damit gestellte Belege nachvollziehbar bleiben.</p>
        </Card>
        <Card title="Nummernkreise">
          <Table head={["Belegart", "Präfix", "Stellen", "Nächste Nummer", ""]}>
            {((nr.data ?? []) as Row[]).map((r) => (
              <tr key={r.id}>
                <td className={td}>{DOC[r.doc_type]}</td>
                <td className={td}><input form={`nr-${r.id}`} name="prefix" defaultValue={r.prefix} disabled={!admin} className={`${inputClass} w-24`} /></td>
                <td className={td}><input form={`nr-${r.id}`} name="padding" defaultValue={r.padding} disabled={!admin} className={`${inputClass} w-16`} /></td>
                <td className={`${td} tabular`}>{r.prefix}{String(r.next_value).padStart(r.padding, "0")}</td>
                <td className={td}>{admin && <form id={`nr-${r.id}`} action={saveNumberRange}><input type="hidden" name="id" value={r.id} /><Button variant="ghost" className="!px-2 !py-1 text-[13px]">Speichern</Button></form>}</td>
              </tr>
            ))}
          </Table>
          <p className="mt-3 text-[12.5px] text-muted">Nummern werden lückenlos erst bei Freigabe vergeben. Der Zähler selbst ist nicht manuell änderbar.</p>
        </Card>
      </div>
      <Card title="Autonomie der KI (KOS-011)" className="mt-5">
        <Table head={["Prozess", "Modus"]}>
          {Object.entries((s.autonomy ?? {}) as Record<string, string>).map(([k, m]) => (
            <tr key={k}><td className={td}>{({ quote: "Angebote", invoice: "Rechnungen", service_record: "Leistungsabnahmen", payment: "Zahlungen" } as Record<string, string>)[k] ?? k}</td>
              <td className={td}><Badge tone="info">{m === "human" ? "Human Approval (immer menschliche Freigabe)" : m}</Badge></td></tr>
          ))}
        </Table>
        <p className="mt-3 text-[12.5px] text-muted">Eine schrittweise Automatisierung kann erst nach nachgewiesener Qualität durch autorisierte Menschen freigeschaltet werden. Die Datenbank sperrt das derzeit technisch.</p>
      </Card>
    </>
  );
}
