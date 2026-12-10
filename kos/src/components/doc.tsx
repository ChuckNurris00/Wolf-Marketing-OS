import { Fragment, type ReactNode } from "react";
import { Badge, Button, Card, Field, Table, inputClass, td, type Tone } from "@/components/ui";
import { addLine, decideApproval, deleteLine, overrideApproval, overrideStatus, updateLine, withdrawApproval } from "@/app/app/actions";
import { RISK_FLAGS, centsInput, eur, num, pct, dt } from "@/lib/format";

export type Line = {
  id: string; position: number; item_id: string | null; description: string; quantity: number; unit: string;
  unit_price_cents: number; unit_cost_cents: number | null; tax_rate_id: string | null; tax_rate_percent: number | null;
  period_from: string | null; period_to: string | null;
};
export type Item = { id: string; name: string; unit: string; price_cents: number | null };
export type TaxRate = { id: string; label: string; rate_percent: number; active: boolean };
export type Totals = { net: number; tax: number; gross: number; lines: number; missing_tax: number; cost: number | null;
  cost_complete: boolean; by_rate: { rate: number; net: number; tax: number }[] };

export function StatusBadge({ map, status }: { map: Record<string, [string, Tone]>; status: string }) {
  const [label, tone] = map[status] ?? [status, "neutral" as Tone];
  return <Badge tone={tone}>{label}</Badge>;
}

export function LinesEditor({ docType, docId, lines, editable, items, taxRates, discountPct, showPeriod }: {
  docType: "quote" | "order" | "invoice"; docId: string; lines: Line[]; editable: boolean; items: Item[]; taxRates: TaxRate[];
  discountPct: number; showPeriod: boolean;
}) {
  const active = taxRates.filter((t) => t.active);
  const hidden = (<><input type="hidden" name="doc_type" value={docType} /><input type="hidden" name="doc_id" value={docId} /></>);
  return (
    <Card title="Positionen">
      {lines.length === 0 && <p className="mb-3 text-[14px] text-muted">Noch keine Positionen.</p>}
      {lines.length > 0 && (
        <Table head={["Pos.", "Beschreibung", "Menge", "Einheit", "Einzelpreis netto", "Steuer", "Gesamt netto", ...(editable ? [""] : [])]}>
          {lines.map((l) => {
            const lineNet = Math.round(Number(l.quantity) * Number(l.unit_price_cents) * (1 - discountPct / 100));
            if (!editable) {
              return (
                <tr key={l.id}>
                  <td className={td}>{l.position}</td>
                  <td className={td}>{l.description}{(l.period_from || l.period_to) && <div className="text-[12.5px] text-muted">Zeitraum {l.period_from ?? "?"} bis {l.period_to ?? "?"}</div>}</td>
                  <td className={`${td} tabular`}>{num(l.quantity)}</td>
                  <td className={td}>{l.unit}</td>
                  <td className={`${td} tabular`}>{eur(l.unit_price_cents)}</td>
                  <td className={td}>{l.tax_rate_percent === null ? <Badge tone="err">fehlt</Badge> : pct(l.tax_rate_percent)}</td>
                  <td className={`${td} tabular`}>{eur(lineNet)}</td>
                </tr>
              );
            }
            const fid = `line-${l.id}`;
            return (
              <tr key={l.id}>
                <td className={td}><input form={fid} name="position" defaultValue={l.position} className={`${inputClass} w-14`} /></td>
                <td className={td}>
                  <input form={fid} name="description" defaultValue={l.description} className={inputClass} required />
                  {showPeriod && (
                    <div className="mt-1 flex gap-1">
                      <input form={fid} type="date" name="period_from" defaultValue={l.period_from ?? ""} className={inputClass} aria-label="Zeitraum von" />
                      <input form={fid} type="date" name="period_to" defaultValue={l.period_to ?? ""} className={inputClass} aria-label="Zeitraum bis" />
                    </div>
                  )}
                </td>
                <td className={td}><input form={fid} name="quantity" defaultValue={String(l.quantity).replace(".", ",")} className={`${inputClass} w-20`} /></td>
                <td className={td}><input form={fid} name="unit" defaultValue={l.unit} className={`${inputClass} w-20`} /></td>
                <td className={td}><input form={fid} name="unit_price" defaultValue={centsInput(l.unit_price_cents)} className={`${inputClass} w-28`} /></td>
                <td className={td}>
                  <select form={fid} name="tax_rate_id" defaultValue={l.tax_rate_id ?? ""} className={`${inputClass} w-32`}>
                    <option value="">– fehlt –</option>
                    {taxRates.map((t) => <option key={t.id} value={t.id}>{t.label} ({pct(t.rate_percent)})</option>)}
                  </select>
                </td>
                <td className={`${td} tabular`}>{eur(lineNet)}</td>
                <td className={`${td} whitespace-nowrap`}>
                  <form id={fid} action={updateLine} className="inline">{hidden}<input type="hidden" name="id" value={l.id} />
                    <Button variant="secondary" className="!px-2 !py-1 text-[13px]">Speichern</Button></form>
                  <form action={deleteLine} className="ml-1 inline">{hidden}<input type="hidden" name="id" value={l.id} />
                    <Button variant="ghost" className="!px-2 !py-1 text-[13px] text-err" aria-label="Position löschen">✕</Button></form>
                </td>
              </tr>
            );
          })}
        </Table>
      )}
      {editable && (
        <form action={addLine} className="mt-4 grid gap-3 rounded-[10px] border border-dashed border-line p-4 md:grid-cols-6">
          {hidden}
          <div className="md:col-span-2"><Field label="Leistung aus Stammdaten (optional)">
            <select name="item_id" className={inputClass} defaultValue="">
              <option value="">– freie Position –</option>
              {items.map((i) => <option key={i.id} value={i.id}>{i.name} ({i.price_cents === null ? "ohne Preis" : eur(i.price_cents)}/{i.unit})</option>)}
            </select></Field></div>
          <div className="md:col-span-2"><Field label="Beschreibung" hint="leer = Name der Leistung"><input name="description" className={inputClass} /></Field></div>
          <Field label="Menge"><input name="quantity" defaultValue="1" className={inputClass} /></Field>
          <Field label="Einheit" hint="leer = aus Leistung"><input name="unit" className={inputClass} /></Field>
          <Field label="Einzelpreis netto €" hint="leer = Listenpreis"><input name="unit_price" className={inputClass} /></Field>
          <Field label="Steuersatz" hint={active.length ? "leer = Standard der Leistung" : "Erst unter Firma & Steuern anlegen"}>
            <select name="tax_rate_id" className={inputClass} defaultValue="">
              <option value="">–</option>
              {active.map((t) => <option key={t.id} value={t.id}>{t.label} ({pct(t.rate_percent)})</option>)}
            </select></Field>
          <Field label="Position"><input name="position" defaultValue={lines.length + 1} className={inputClass} /></Field>
          {showPeriod && <><Field label="Zeitraum von"><input type="date" name="period_from" className={inputClass} /></Field>
            <Field label="Zeitraum bis"><input type="date" name="period_to" className={inputClass} /></Field></>}
          <div className="flex items-end"><Button type="submit">Position hinzufügen</Button></div>
        </form>
      )}
    </Card>
  );
}

export function TotalsCard({ totals, discountPct, extra }: { totals: Totals; discountPct: number; extra?: ReactNode }) {
  return (
    <Card title="Summen">
      <dl className="grid grid-cols-2 gap-y-1.5 text-[14px]">
        {discountPct > 0 && <><dt className="text-muted">Rabatt</dt><dd className="tabular text-right">{pct(discountPct)} (in Positionen eingerechnet)</dd></>}
        <dt className="text-muted">Netto</dt><dd className="tabular text-right">{eur(totals.net)}</dd>
        {totals.by_rate.map((r) => (
          <Fragment key={r.rate}><dt className="text-muted">Steuer {pct(r.rate)} auf {eur(r.net)}</dt><dd className="tabular text-right">{eur(r.tax)}</dd></Fragment>
        ))}
        <dt className="font-semibold">Brutto</dt><dd className="tabular text-right font-semibold">{eur(totals.gross)}</dd>
        {totals.cost !== null && <><dt className="text-muted">Einzelkosten {totals.cost_complete ? "" : "(unvollständig)"}</dt>
          <dd className="tabular text-right">{eur(totals.cost)}</dd>
          <dt className="text-muted">Deckungsbeitrag</dt><dd className="tabular text-right">{eur(totals.net - Number(totals.cost))}</dd></>}
      </dl>
      {totals.missing_tax > 0 && <p className="mt-3 text-[13px] text-err">{totals.missing_tax} Position(en) ohne Steuersatz – Freigabe erst nach Zuordnung möglich.</p>}
      {extra}
    </Card>
  );
}

export type Approval = { id: string; state: string; risk_flags: string[]; summary: Record<string, unknown>; requester_id: string;
  decided_at: string | null; decision_comment: string | null; created_at: string; override: boolean; self_approved: boolean };

/** Freigabe-Block im Beleg: offene Freigabe entscheiden, uebersteuern oder zurueckziehen. */
export function ApprovalPanel({ approval, backPath, canApprove, canAdmin, userId, fourEyes }: {
  approval: Approval | null; backPath: string; canApprove: boolean; canAdmin: boolean; userId: string; fourEyes: boolean;
}) {
  if (!approval) return null;
  const own = approval.requester_id === userId;
  const blockedByFourEyes = fourEyes && own;
  return (
    <Card title="Freigabe (Human Approval)">
      <p className="text-[14px] text-muted">Eingereicht {dt(approval.created_at)}{own ? " von Ihnen" : ""}. Der Inhalt ist bis zur Entscheidung gesperrt und per Fingerabdruck an diese Fassung gebunden.</p>
      {approval.risk_flags.length > 0 ? (
        <ul className="mt-2 flex flex-wrap gap-1.5">{approval.risk_flags.map((f) => <li key={f}><Badge tone="warn">{RISK_FLAGS[f] ?? f}</Badge></li>)}</ul>
      ) : <p className="mt-2 text-[14px]"><Badge tone="ok">Keine Risikohinweise</Badge></p>}
      {canApprove && !blockedByFourEyes && (
        <form action={decideApproval} className="mt-4 space-y-2">
          <input type="hidden" name="id" value={approval.id} /><input type="hidden" name="back" value={backPath} />
          <Field label="Kommentar" hint="Bei Ablehnung Pflicht"><input name="comment" className={inputClass} /></Field>
          <div className="flex gap-2">
            <Button name="decision" value="approved">Freigeben</Button>
            <Button name="decision" value="rejected" variant="danger">Ablehnen</Button>
          </div>
        </form>
      )}
      {blockedByFourEyes && <p className="mt-3 text-[13.5px] text-warn">Vier-Augen-Prinzip: Eine andere berechtigte Person muss entscheiden.</p>}
      {canAdmin && (
        <details className="mt-4 rounded-lg border border-line p-3">
          <summary className="cursor-pointer text-[14px] font-medium">Als Inhaber übersteuern</summary>
          <form action={overrideApproval} className="mt-3 space-y-2">
            <input type="hidden" name="id" value={approval.id} /><input type="hidden" name="back" value={backPath} />
            <Field label="Begründung (Pflicht, wird protokolliert)"><input name="reason" required minLength={10} className={inputClass} /></Field>
            <div className="flex gap-2">
              <Button name="decision" value="approved" variant="secondary">Übersteuern: freigeben</Button>
              <Button name="decision" value="rejected" variant="danger">Übersteuern: ablehnen</Button>
            </div>
          </form>
        </details>
      )}
      {(own || canAdmin) && (
        <form action={withdrawApproval} className="mt-3">
          <input type="hidden" name="id" value={approval.id} /><input type="hidden" name="back" value={backPath} />
          <Button variant="ghost" className="text-[13px]">Antrag zurückziehen (zurück zum Entwurf)</Button>
        </form>
      )}
    </Card>
  );
}

export function OverrideStatus({ type, id, options, orderId }: { type: string; id: string; options: [string, string][]; orderId?: string }) {
  return (
    <details className="rounded-[10px] border border-line bg-panel p-4">
      <summary className="cursor-pointer text-[14px] font-medium">Inhaber-Übersteuerung (Status)</summary>
      <p className="mt-2 text-[13px] text-muted">Für blockierte Vorgänge. Jede Übersteuerung wird mit Begründung protokolliert. Gestellte Rechnungen bleiben unveränderlich (Korrektur nur per Storno).</p>
      <form action={overrideStatus} className="mt-3 grid gap-2 md:grid-cols-3">
        <input type="hidden" name="type" value={type} /><input type="hidden" name="id" value={id} />
        {orderId && <input type="hidden" name="order_id" value={orderId} />}
        <select name="status" className={inputClass}>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        <input name="reason" required minLength={10} placeholder="Begründung (mind. 10 Zeichen)" className={inputClass} />
        <Button variant="secondary">Übersteuern</Button>
      </form>
    </details>
  );
}
