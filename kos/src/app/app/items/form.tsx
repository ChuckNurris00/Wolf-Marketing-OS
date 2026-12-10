import { Field, inputClass } from "@/components/ui";
import { ITEM_KIND, centsInput, pct } from "@/lib/format";
import type { TaxRate } from "@/components/doc";
import type { Row } from "@/lib/types";

export function ItemFields({ it, taxRates }: { it?: Row; taxRates: TaxRate[] }) {
  const v = (k: string) => (it?.[k] ?? "") as string;
  return (
    <div className="grid gap-3 md:grid-cols-4">
      <div className="md:col-span-2"><Field label="Bezeichnung"><input name="name" required defaultValue={v("name")} className={inputClass} /></Field></div>
      <Field label="Art"><select name="kind" defaultValue={v("kind") || "service"} className={inputClass}>
        {Object.entries(ITEM_KIND).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
      <Field label="Artikelnummer (optional)"><input name="sku" defaultValue={v("sku")} className={inputClass} /></Field>
      <Field label="Einheit" hint="z. B. Std, Tag, m², Stk, Monat"><input name="unit" defaultValue={v("unit") || "Stk"} className={inputClass} /></Field>
      <Field label="Einzelkosten € je Einheit" hint="Grundlage der Kalkulation"><input name="cost" defaultValue={centsInput(it?.cost_cents)} className={inputClass} /></Field>
      <Field label="Listenpreis netto €"><input name="price" defaultValue={centsInput(it?.price_cents)} className={inputClass} /></Field>
      <Field label="Mindestpreis netto €" hint="Unterschreitung wird bei Freigabe markiert"><input name="min_price" defaultValue={centsInput(it?.min_price_cents)} className={inputClass} /></Field>
      <Field label="Standard-Steuersatz"><select name="default_tax_rate_id" defaultValue={v("default_tax_rate_id")} className={inputClass}>
        <option value="">–</option>{taxRates.filter((t) => t.active).map((t) => <option key={t.id} value={t.id}>{t.label} ({pct(t.rate_percent)})</option>)}</select></Field>
      <div className="md:col-span-3"><Field label="Beschreibung"><input name="description" defaultValue={v("description")} className={inputClass} /></Field></div>
    </div>
  );
}
