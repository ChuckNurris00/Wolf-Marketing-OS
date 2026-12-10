import { Field, inputClass } from "@/components/ui";
import { CUSTOMER_KIND } from "@/lib/format";
import type { Row } from "@/lib/types";

export function CustomerFields({ c }: { c?: Row }) {
  const v = (k: string) => (c?.[k] ?? "") as string;
  return (
    <div className="grid gap-3 md:grid-cols-3">
      <div className="md:col-span-2"><Field label="Name / Firma"><input name="name" required defaultValue={v("name")} className={inputClass} /></Field></div>
      <Field label="Art"><select name="kind" defaultValue={v("kind") || "business"} className={inputClass}>
        {Object.entries(CUSTOMER_KIND).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
      <Field label="Kundennummer (optional)"><input name="customer_no" defaultValue={v("customer_no")} className={inputClass} /></Field>
      <Field label="Ansprechperson"><input name="contact_person" defaultValue={v("contact_person")} className={inputClass} /></Field>
      <Field label="E-Mail"><input name="email" type="email" defaultValue={v("email")} className={inputClass} /></Field>
      <Field label="Telefon"><input name="phone" defaultValue={v("phone")} className={inputClass} /></Field>
      <Field label="Straße und Nr."><input name="street" defaultValue={v("street")} className={inputClass} /></Field>
      <Field label="PLZ"><input name="postal_code" defaultValue={v("postal_code")} className={inputClass} /></Field>
      <Field label="Ort"><input name="city" defaultValue={v("city")} className={inputClass} /></Field>
      <Field label="Land"><input name="country" defaultValue={v("country")} className={inputClass} /></Field>
      <Field label="USt-IdNr. des Kunden"><input name="vat_id" defaultValue={v("vat_id")} className={inputClass} /></Field>
      <div className="md:col-span-3"><Field label="Notizen"><textarea name="notes" rows={2} defaultValue={v("notes")} className={inputClass} /></Field></div>
    </div>
  );
}
