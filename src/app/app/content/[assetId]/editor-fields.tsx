import { Field, inputClass } from "@/components/ui";
import type { LandingBody, PrintBody } from "@/lib/content";

export function LandingFields({ b }: { b: LandingBody }) {
  return (
    <div className="space-y-4">
      <Field label="Überschrift"><input name="headline" defaultValue={b.headline} className={inputClass} /></Field>
      <Field label="Unterzeile"><input name="subheadline" defaultValue={b.subheadline} className={inputClass} /></Field>
      <Field label="Einleitung"><textarea name="intro" defaultValue={b.intro} rows={3} className={inputClass} /></Field>
      <Field label="Nutzenpunkte" hint="Ein Punkt pro Zeile"><textarea name="benefits" defaultValue={(b.benefits ?? []).join("\n")} rows={4} className={inputClass} /></Field>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Button-Text (CTA)"><input name="cta" defaultValue={b.cta} className={inputClass} /></Field>
        <Field label="Akzentfarbe"><input name="accent_color" defaultValue={b.accent_color} className={inputClass} pattern="#[0-9a-fA-F]{6}" /></Field>
        <Field label="Formulartitel"><input name="form_title" defaultValue={b.form_title} className={inputClass} /></Field>
        <Field label="Danke-Text"><input name="success_text" defaultValue={b.success_text} className={inputClass} /></Field>
      </div>
      <fieldset className="space-y-4 rounded-lg border border-line p-4">
        <legend className="px-1 text-[13.5px] font-medium">Rechtliches (Pflicht vor Freigabe)</legend>
        <Field label="Verantwortliche Stelle"><input name="legal_responsible" defaultValue={b.legal.responsible} className={inputClass} /></Field>
        <Field label="Impressum (Text)"><textarea name="imprint_text" defaultValue={b.legal.imprint_text} rows={3} className={inputClass} /></Field>
        <Field label="oder Impressum-URL"><input name="imprint_url" type="url" defaultValue={b.legal.imprint_url} className={inputClass} /></Field>
        <Field label="Datenschutzhinweis (Text)"><textarea name="privacy_text" defaultValue={b.legal.privacy_text} rows={3} className={inputClass} /></Field>
        <Field label="oder Datenschutz-URL"><input name="privacy_url" type="url" defaultValue={b.legal.privacy_url} className={inputClass} /></Field>
      </fieldset>
    </div>
  );
}

export function PrintFields({ b, codes }: { b: PrintBody; codes: { public_code: string; variant_key: string | null; status: string }[] }) {
  return (
    <div className="space-y-4">
      <Field label="Überschrift"><input name="headline" defaultValue={b.headline} className={inputClass} /></Field>
      <Field label="Unterzeile"><input name="subheadline" defaultValue={b.subheadline} className={inputClass} /></Field>
      <Field label="Text"><textarea name="body" defaultValue={b.body} rows={3} className={inputClass} /></Field>
      <Field label="Nutzenpunkte" hint="Ein Punkt pro Zeile"><textarea name="benefits" defaultValue={(b.benefits ?? []).join("\n")} rows={3} className={inputClass} /></Field>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Handlungsaufforderung"><input name="cta" defaultValue={b.cta} className={inputClass} /></Field>
        <Field label="Akzentfarbe"><input name="accent_color" defaultValue={b.accent_color} className={inputClass} pattern="#[0-9a-fA-F]{6}" /></Field>
        <Field label="QR-Code" hint={codes.length ? "Führt auf die veröffentlichte Landingpage" : "Zuerst unter „QR & Tracking“ erzeugen"}>
          <select name="tracking_code" defaultValue={b.tracking_code ?? ""} className={inputClass}>
            <option value="">– kein QR-Code –</option>
            {codes.map((c) => <option key={c.public_code} value={c.public_code}>{c.public_code}{c.variant_key ? ` (${c.variant_key})` : ""}{c.status !== "active" ? " – inaktiv" : ""}</option>)}
          </select>
        </Field>
        <Field label="Telefon"><input name="phone" defaultValue={b.contact.phone} className={inputClass} /></Field>
        <Field label="E-Mail"><input name="email" defaultValue={b.contact.email} className={inputClass} /></Field>
        <Field label="Web"><input name="web" defaultValue={b.contact.web} className={inputClass} /></Field>
      </div>
      <Field label="Verantwortlich (V.i.S.d.P.)"><input name="legal_responsible" defaultValue={b.legal.responsible} className={inputClass} /></Field>
    </div>
  );
}
