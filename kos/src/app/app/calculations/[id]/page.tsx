import Link from "next/link";
import { notFound } from "next/navigation";
import { requireCompany, can } from "@/lib/context";
import { createClient } from "@/lib/supabase/server";
import { Badge, Button, Card, Field, Notice, PageHeader, Table, inputClass, td } from "@/components/ui";
import { eur, num, pct } from "@/lib/format";
import { lookups } from "@/lib/data";
import { addCalcLine, deleteCalcLine, quoteFromCalculation, updateCalculation } from "../../actions";
import type { PageProps, Row } from "@/lib/types";

export default async function Calculation({ params }: PageProps) {
  const { id } = await params;
  const ctx = await requireCompany();
  const sb = await createClient();
  const { data: c } = await sb.from("kos_calculations").select("*").eq("id", id).eq("company_id", ctx.company.id).maybeSingle();
  if (!c) notFound();
  const { data: r } = await sb.rpc("kos_calculation_result", { p_calc: id });
  const res = (r ?? { lines: [] }) as Row;
  const { customers, items, taxRates } = await lookups(ctx.company.id);
  const { data: quotes } = await sb.from("kos_quotes").select("id, number, version, status").eq("calculation_id", id);
  const editable = can(ctx, "kos.write");
  return (
    <>
      <PageHeader title={c.title} sub={c.source_ref ? `Anfrage aus Marketing & Sales OS (${c.source_ref})` : "Kalkulation"}
        actions={editable && <form action={quoteFromCalculation}><input type="hidden" name="id" value={id} /><Button>Angebot aus Kalkulation erstellen</Button></form>} />
      {(quotes ?? []).length > 0 && <div className="mb-4"><Notice tone="info">Daraus erstellt: {(quotes as Row[]).map((q) => <Link key={q.id} className="ml-2 underline" href={`/app/quotes/${q.id}`}>{q.number ? `${q.number} v${q.version}` : "Angebotsentwurf"}</Link>)}</Notice></div>}
      <div className="grid gap-5 lg:grid-cols-3">
        <Card title="Ergebnis" className="lg:col-span-1">
          <dl className="grid grid-cols-2 gap-y-1.5 text-[14px]">
            <dt className="text-muted">Einzelkosten</dt><dd className="tabular text-right">{eur(res.direct_cost)}</dd>
            <dt className="text-muted">+ Gemeinkosten {pct(c.overhead_pct)}</dt><dd className="tabular text-right">{eur(res.overhead)}</dd>
            <dt className="text-muted">+ Wagnis {pct(c.risk_pct)}</dt><dd className="tabular text-right">{eur(res.risk)}</dd>
            <dt className="font-medium">= Selbstkosten</dt><dd className="tabular text-right font-medium">{eur(res.cost_price)}</dd>
            <dt className="text-muted">Zielpreis (+{pct(c.margin_pct)})</dt><dd className="tabular text-right">{eur(res.target_net)}</dd>
            <dt className="font-semibold">Angebotspreis netto</dt><dd className="tabular text-right font-semibold">{eur(res.offer_net)}</dd>
            <dt className="text-muted">Deckungsbeitrag</dt><dd className="tabular text-right">{eur(res.contribution)}</dd>
            <dt className="text-muted">Gewinn</dt><dd className={`tabular text-right ${Number(res.profit) < 0 ? "text-err" : ""}`}>{eur(res.profit)} {res.profit_pct !== null && `(${pct(res.profit_pct)})`}</dd>
          </dl>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {res.below_cost && <Badge tone="err">Unter Selbstkosten</Badge>}
            {Number(res.below_min_lines) > 0 && <Badge tone="warn">{res.below_min_lines} × Mindestpreis unterschritten</Badge>}
            {Number(res.missing_prices) > 0 && <Badge tone="warn">{res.missing_prices} Position(en) ohne Preis</Badge>}
          </div>
          <p className="mt-3 text-[12.5px] text-muted">{res.formula}. Vorschlagspreise verteilen den Zielpreis anteilig auf die Einzelkosten; manuelle Preise haben Vorrang.</p>
        </Card>
        <Card title="Parameter" className="lg:col-span-2">
          <form action={updateCalculation} className="grid gap-3 md:grid-cols-3">
            <input type="hidden" name="id" value={id} />
            <fieldset disabled={!editable} className="contents">
              <div className="md:col-span-2"><Field label="Titel"><input name="title" defaultValue={c.title} className={inputClass} /></Field></div>
              <Field label="Kunde"><select name="customer_id" defaultValue={c.customer_id ?? ""} className={inputClass}><option value="">– bitte zuordnen –</option>
                {customers.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></Field>
              <Field label="Gemeinkosten %"><input name="overhead_pct" defaultValue={String(c.overhead_pct).replace(".", ",")} className={inputClass} /></Field>
              <Field label="Wagnis %"><input name="risk_pct" defaultValue={String(c.risk_pct).replace(".", ",")} className={inputClass} /></Field>
              <Field label="Gewinn %"><input name="margin_pct" defaultValue={String(c.margin_pct).replace(".", ",")} className={inputClass} /></Field>
              <div className="md:col-span-3"><Field label="Annahmen und Datenquellen" hint="Kostenannahmen kenntlich machen (KOS-009)"><textarea name="assumptions" rows={2} defaultValue={c.assumptions ?? ""} className={inputClass} /></Field></div>
              <div className="md:col-span-3"><Field label="Notizen / Anfrage"><textarea name="notes" rows={2} defaultValue={c.notes ?? ""} className={inputClass} /></Field></div>
              <div><Button variant="secondary">Speichern</Button></div>
            </fieldset>
          </form>
        </Card>
      </div>
      <Card title="Kostenpositionen" className="mt-5">
        <Table head={["Pos.", "Beschreibung", "Menge", "Einzelkosten", "Kosten", "Vorschlag/Einheit", "Angebot/Einheit", "Angebot gesamt", ""]}>
          {(res.lines as Row[]).map((l) => (
            <tr key={l.id}>
              <td className={td}>{l.position}</td>
              <td className={td}>{l.description}{l.cost_source && <div className="text-[12px] text-muted">Quelle: {l.cost_source}</div>}</td>
              <td className={`${td} tabular`}>{num(l.quantity)} {l.unit}</td>
              <td className={`${td} tabular`}>{eur(l.unit_cost)}</td><td className={`${td} tabular`}>{eur(l.line_cost)}</td>
              <td className={`${td} tabular`}>{eur(l.suggested_unit)}</td>
              <td className={`${td} tabular`}>{eur(l.offer_unit)}{l.manual_unit !== null && <Badge tone="info">manuell</Badge>}{l.below_min && <Badge tone="warn">&lt; Mindestpreis</Badge>}</td>
              <td className={`${td} tabular`}>{eur(l.line_net)}</td>
              <td className={td}>{editable && <form action={deleteCalcLine}><input type="hidden" name="id" value={l.id} /><input type="hidden" name="calculation_id" value={id} /><Button variant="ghost" className="!px-2 !py-1 text-err" aria-label="Löschen">✕</Button></form>}</td>
            </tr>
          ))}
        </Table>
        {editable && (
          <form action={addCalcLine} className="mt-4 grid gap-3 rounded-[10px] border border-dashed border-line p-4 md:grid-cols-5">
            <input type="hidden" name="calculation_id" value={id} />
            <div className="md:col-span-2"><Field label="Leistung (optional)"><select name="item_id" defaultValue="" className={inputClass}><option value="">– freie Position –</option>
              {items.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</select></Field></div>
            <div className="md:col-span-2"><Field label="Beschreibung" hint="leer = Name der Leistung"><input name="description" className={inputClass} /></Field></div>
            <Field label="Menge"><input name="quantity" defaultValue="1" className={inputClass} /></Field>
            <Field label="Einheit"><input name="unit" className={inputClass} /></Field>
            <Field label="Einzelkosten €" hint="leer = aus Leistung"><input name="unit_cost" className={inputClass} /></Field>
            <Field label="Angebotspreis/Einheit €" hint="leer = Vorschlag"><input name="unit_price" className={inputClass} /></Field>
            <Field label="Steuersatz"><select name="tax_rate_id" defaultValue="" className={inputClass}><option value="">Standard der Leistung</option>
              {taxRates.filter((t) => t.active).map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</select></Field>
            <Field label="Kostenquelle"><input name="cost_source" placeholder="z. B. Lieferantenangebot" className={inputClass} /></Field>
            <Field label="Position"><input name="position" defaultValue={(res.lines as Row[]).length + 1} className={inputClass} /></Field>
            <div className="flex items-end"><Button>Hinzufügen</Button></div>
          </form>
        )}
      </Card>
    </>
  );
}
