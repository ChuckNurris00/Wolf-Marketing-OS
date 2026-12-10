import Link from "next/link";
import { notFound } from "next/navigation";
import { requireCompany, can } from "@/lib/context";
import { createClient } from "@/lib/supabase/server";
import { Badge, Button, Card, Field, LinkButton, Notice, PageHeader, Table, inputClass, td } from "@/components/ui";
import { ApprovalPanel, LinesEditor, OverrideStatus, StatusBadge, TotalsCard, type Approval, type Line } from "@/components/doc";
import { INVOICE_KIND, INVOICE_STATUS, centsInput, d, dt, eur } from "@/lib/format";
import { linesOf, lookups, pendingApproval, totals } from "@/lib/data";
import { createCreditNote, deleteDraft, recordPayment, requestApproval, updateInvoice } from "../../actions";
import type { PageProps, Row } from "@/lib/types";

export default async function InvoicePage({ params }: PageProps) {
  const { id } = await params;
  const ctx = await requireCompany();
  const sb = await createClient();
  const { data: i } = await sb.from("kos_invoices").select("*, kos_customers(name, street, postal_code, city), kos_orders(id, number)")
    .eq("id", id).eq("company_id", ctx.company.id).maybeSingle();
  if (!i) notFound();
  const [lines, t, ap, lk, pays, storno] = await Promise.all([
    linesOf("invoice", id), totals("invoice", id), pendingApproval("invoice", id), lookups(ctx.company.id),
    sb.from("kos_payments").select("*").eq("invoice_id", id).order("received_on"),
    sb.from("kos_invoices").select("id, number, status").eq("cancels_invoice_id", id).maybeSingle(),
  ]);
  const draft = i.status === "draft";
  const fin = can(ctx, "kos.finance");
  const s = ctx.settings;
  const missing: string[] = [];
  if (!s?.legal_name) missing.push("Firmenname");
  if (!s?.street || !s?.postal_code || !s?.city) missing.push("Firmenanschrift");
  if (!s?.tax_number && !s?.vat_id) missing.push("Steuernummer/USt-IdNr.");
  if (!i.kos_customers?.street || !i.kos_customers?.city) missing.push("Kundenanschrift");
  if (!i.service_date && !i.service_period_from) missing.push("Leistungsdatum");
  if (!i.due_date && !s?.payment_terms_days) missing.push("Fälligkeit");
  const open = Number(i.gross_cents ?? 0) - Number(i.paid_cents ?? 0);
  const showPeriod = (s?.industry_modules ?? []).includes("rental") || lines.some((l) => l.period_from);
  return (
    <>
      <PageHeader title={<>{INVOICE_KIND[i.kind]} {i.number ?? "(Entwurf)"} <StatusBadge map={INVOICE_STATUS} status={i.status} /></>}
        sub={<>{i.kos_customers?.name} · {i.title}{i.kos_orders && <> · <Link className="text-info underline" href={`/app/orders/${i.kos_orders.id}`}>Auftrag {i.kos_orders.number}</Link></>}
          {i.cancels_invoice_id && <> · storniert <Link className="text-info underline" href={`/app/invoices/${i.cancels_invoice_id}`}>Originalrechnung</Link></>}</>}
        actions={lines.length > 0 && <LinkButton href={`/api/pdf/invoice/${id}`}>{i.number ? "PDF" : "Vorschau-PDF"}</LinkButton>} />
      {draft && missing.length > 0 && <div className="mb-4"><Notice tone="warn">Vor der Freigabe fehlen: {missing.join(", ")}. Firmendaten unter <Link className="underline" href="/app/settings">Firma & Steuern</Link>, Kundendaten beim Kunden.</Notice></div>}
      {storno.data && <div className="mb-4"><Notice>Storniert durch <Link className="underline" href={`/app/invoices/${storno.data.id}`}>{storno.data.number ?? "Stornorechnung (Entwurf)"}</Link>{i.cancel_reason && ` – Grund: ${i.cancel_reason}`}</Notice></div>}
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Card title="Kopf">
            <form action={updateInvoice} className="grid gap-3 md:grid-cols-3">
              <input type="hidden" name="id" value={id} />
              <fieldset disabled={!draft || !fin} className="contents">
                <div className="md:col-span-3"><Field label="Titel"><input name="title" defaultValue={i.title} className={inputClass} /></Field></div>
                <Field label="Leistungsdatum"><input type="date" name="service_date" defaultValue={i.service_date ?? ""} className={inputClass} /></Field>
                <Field label="oder Zeitraum von"><input type="date" name="service_period_from" defaultValue={i.service_period_from ?? ""} className={inputClass} /></Field>
                <Field label="bis"><input type="date" name="service_period_to" defaultValue={i.service_period_to ?? ""} className={inputClass} /></Field>
                <Field label="Fällig am" hint={s?.payment_terms_days ? `leer = ${s.payment_terms_days} Tage nach Rechnungsdatum` : "kein Zahlungsziel hinterlegt"}><input type="date" name="due_date" defaultValue={i.due_date ?? ""} className={inputClass} /></Field>
                <Field label="Rabatt %"><input name="discount_pct" defaultValue={String(i.discount_pct).replace(".", ",")} className={inputClass} /></Field>
                <div className="md:col-span-3"><Field label="Einleitungstext"><textarea name="intro_text" rows={2} defaultValue={i.intro_text ?? ""} className={inputClass} /></Field></div>
                <div className="md:col-span-3"><Field label="Schlusstext"><textarea name="closing_text" rows={2} defaultValue={i.closing_text ?? ""} className={inputClass} /></Field></div>
                {draft && fin && <div><Button variant="secondary">Speichern</Button></div>}
              </fieldset>
            </form>
            {!draft && <p className="mt-3 text-[13px] text-muted">Gestellt {dt(i.issued_at)} · Rechnungsdatum {d(i.issue_date)} · fällig {d(i.due_date)}. Firmen- und Kundendaten sind zum Ausstellungszeitpunkt festgeschrieben.</p>}
          </Card>
          <LinesEditor docType="invoice" docId={id} lines={lines as Line[]} editable={draft && fin} items={lk.items} taxRates={lk.taxRates}
            discountPct={Number(i.discount_pct)} showPeriod={showPeriod} />
        </div>
        <div className="space-y-5">
          <TotalsCard totals={t} discountPct={Number(i.discount_pct)} />
          {draft && fin && <Card title="Nächster Schritt">
            <form action={requestApproval}><input type="hidden" name="type" value="invoice" /><input type="hidden" name="id" value={id} /><Button className="w-full">Zur Freigabe einreichen</Button></form>
            <form action={deleteDraft} className="mt-2"><input type="hidden" name="type" value="invoice" /><input type="hidden" name="id" value={id} /><Button variant="ghost" className="w-full text-err">Entwurf löschen</Button></form>
            <p className="mt-2 text-[12.5px] text-muted">Rechnungsnummer wird erst bei Freigabe lückenlos vergeben.</p>
          </Card>}
          {ap && <ApprovalPanel approval={ap as Approval} backPath={`/app/invoices/${id}`} canApprove={can(ctx, "kos.approve") && fin} canAdmin={can(ctx, "kos.admin")}
            userId={ctx.userId} fourEyes={!!s?.four_eyes} />}
          {i.kind !== "credit_note" && ["issued", "partially_paid", "paid"].includes(i.status) && <Card title="Zahlungen">
            {((pays.data ?? []) as Row[]).length > 0 && <Table head={["Eingang", "Betrag", "Referenz"]}>
              {((pays.data ?? []) as Row[]).map((p) => <tr key={p.id}><td className={td}>{d(p.received_on)}</td><td className={`${td} tabular`}>{eur(p.amount_cents)}</td><td className={td}>{p.reference ?? p.method ?? "–"}</td></tr>)}
            </Table>}
            <p className="mt-2 text-[14px]">Offen: <strong className="tabular">{eur(open)}</strong></p>
            {fin && open > 0 && <form action={recordPayment} className="mt-3 space-y-2">
              <input type="hidden" name="id" value={id} />
              <Field label="Betrag €"><input name="amount" defaultValue={centsInput(open)} className={inputClass} /></Field>
              <Field label="Eingangsdatum"><input type="date" name="received_on" defaultValue={new Date().toISOString().slice(0, 10)} className={inputClass} /></Field>
              <Field label="Zahlungsweg"><input name="method" placeholder="Überweisung, bar, …" className={inputClass} /></Field>
              <Field label="Referenz / Verwendungszweck"><input name="reference" className={inputClass} /></Field>
              <Button className="w-full">Zahlung erfassen</Button>
            </form>}
          </Card>}
          {fin && i.kind !== "credit_note" && ["issued", "partially_paid", "paid"].includes(i.status) && !storno.data && <Card title="Stornieren">
            <form action={createCreditNote} className="space-y-2"><input type="hidden" name="id" value={id} />
              <Field label="Grund"><input name="reason" required className={inputClass} /></Field>
              <Button variant="danger" className="w-full">Stornorechnung erstellen</Button></form>
            <p className="mt-2 text-[12.5px] text-muted">Die Originalrechnung bleibt unverändert erhalten. Die Stornorechnung braucht ebenfalls eine Freigabe.</p>
          </Card>}
          {i.status === "cancelled" && <Badge>Storniert</Badge>}
          {can(ctx, "kos.admin") && i.status === "pending_approval" && <OverrideStatus type="invoice" id={id} options={[["draft", "Zurück auf Entwurf"]]} />}
        </div>
      </div>
    </>
  );
}
