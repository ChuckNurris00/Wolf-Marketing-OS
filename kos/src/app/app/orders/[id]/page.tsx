import Link from "next/link";
import { notFound } from "next/navigation";
import { requireCompany, can } from "@/lib/context";
import { createClient } from "@/lib/supabase/server";
import { Badge, Button, Card, Field, PageHeader, Table, inputClass, td } from "@/components/ui";
import { LinesEditor, OverrideStatus, StatusBadge, TotalsCard, type Line } from "@/components/doc";
import { INVOICE_KIND, INVOICE_STATUS, ORDER_STATUS, RECORD_STATUS, d, eur, num } from "@/lib/format";
import { linesOf, lookups, totals } from "@/lib/data";
import { addServiceRecord, decideServiceRecord, deleteServiceRecord, invoiceFromOrder, setOrderStatus, submitServiceRecord, updateOrder } from "../../actions";
import type { PageProps, Row } from "@/lib/types";

export default async function OrderPage({ params }: PageProps) {
  const { id } = await params;
  const ctx = await requireCompany();
  const sb = await createClient();
  const { data: o } = await sb.from("kos_orders").select("*, kos_customers(name), kos_quotes(id, number, version)").eq("id", id).eq("company_id", ctx.company.id).maybeSingle();
  if (!o) notFound();
  const [lines, t, lk, recs, invs] = await Promise.all([
    linesOf("order", id), totals("order", id), lookups(ctx.company.id),
    sb.from("kos_service_records").select("*").eq("order_id", id).order("performed_on"),
    sb.from("kos_invoices").select("id, number, kind, status, gross_cents").eq("order_id", id).order("created_at"),
  ]);
  const records = (recs.data ?? []) as Row[];
  const write = can(ctx, "kos.write");
  const active = ["open", "in_progress"].includes(o.status);
  const hours = records.filter((r) => r.status === "accepted").reduce((s, r) => s + Number(r.hours ?? 0), 0);
  const showPeriod = (ctx.settings?.industry_modules ?? []).includes("rental") || lines.some((l) => l.period_from);
  const cleaning = (ctx.settings?.industry_modules ?? []).includes("cleaning");
  return (
    <>
      <PageHeader title={<>Auftrag {o.number} <StatusBadge map={ORDER_STATUS} status={o.status} /></>}
        sub={<>{o.kos_customers?.name} · {o.title}{o.kos_quotes && <> · aus <Link className="text-info underline" href={`/app/quotes/${o.kos_quotes.id}`}>Angebot {o.kos_quotes.number} v{o.kos_quotes.version}</Link></>}</>} />
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Card title="Planung">
            <form action={updateOrder} className="grid gap-3 md:grid-cols-3">
              <input type="hidden" name="id" value={id} />
              <fieldset disabled={!active || !write} className="contents">
                <div className="md:col-span-3"><Field label="Titel"><input name="title" defaultValue={o.title} className={inputClass} /></Field></div>
                <Field label="Beginn geplant"><input type="date" name="planned_start" defaultValue={o.planned_start ?? ""} className={inputClass} /></Field>
                <Field label="Ende geplant"><input type="date" name="planned_end" defaultValue={o.planned_end ?? ""} className={inputClass} /></Field>
                <Field label="Verantwortlich"><input name="responsible" defaultValue={o.responsible ?? ""} className={inputClass} /></Field>
                <div className="md:col-span-3"><Field label="Einsatzort"><input name="location" defaultValue={o.location ?? ""} className={inputClass} /></Field></div>
                <div className="md:col-span-3"><Field label="Arbeitsanweisung / Beschreibung"><textarea name="description" rows={3} defaultValue={o.description ?? ""} className={inputClass} /></Field></div>
                {active && write && <div><Button variant="secondary">Speichern</Button></div>}
              </fieldset>
            </form>
          </Card>
          <LinesEditor docType="order" docId={id} lines={lines as Line[]} editable={active && write} items={lk.items} taxRates={lk.taxRates}
            discountPct={Number(o.discount_pct)} showPeriod={showPeriod} />
          <Card title="Leistungsnachweise">
            <p className="mb-3 text-[13.5px] text-muted">Tatsächlich erbrachte Leistung dokumentieren. Eine berechtigte Person nimmt ab; erst dann kann der Auftrag abgeschlossen und schlussgerechnet werden (KOS-016).</p>
            {records.length > 0 && <Table head={["Datum", "Leistung", "Std.", "Checkliste", "Status", ""]}>
              {records.map((r) => (
                <tr key={r.id}>
                  <td className={td}>{d(r.performed_on)}<div className="text-[12px] text-muted">{r.performed_by}</div></td>
                  <td className={td}>{r.description}{r.customer_signoff_name && <div className="text-[12px] text-muted">Abnahme Kunde: {r.customer_signoff_name}</div>}
                    {r.decision_comment && <div className="text-[12px] text-warn">„{r.decision_comment}“</div>}</td>
                  <td className={`${td} tabular`}>{num(r.hours, 2)}</td>
                  <td className={td}>{(r.checklist as Row[]).map((c, i) => <div key={i} className="text-[12.5px]">{c.done ? "☑" : "☐"} {c.label}</div>)}</td>
                  <td className={td}><StatusBadge map={RECORD_STATUS} status={r.status} /></td>
                  <td className={`${td} space-y-1`}>
                    {["draft", "rejected"].includes(r.status) && write && active && <form action={submitServiceRecord}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="order_id" value={id} /><Button variant="secondary" className="!px-2 !py-1 text-[13px]">Einreichen</Button></form>}
                    {r.status === "draft" && write && <form action={deleteServiceRecord}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="order_id" value={id} /><Button variant="ghost" className="!px-2 !py-1 text-[13px] text-err">Löschen</Button></form>}
                    {r.status === "submitted" && can(ctx, "kos.approve") && <form action={decideServiceRecord} className="space-y-1">
                      <input type="hidden" name="id" value={r.id} /><input type="hidden" name="order_id" value={id} />
                      <input name="signoff" placeholder="Abnahme durch (Kunde, optional)" className={inputClass} />
                      <input name="comment" placeholder="Kommentar (bei Nachbesserung Pflicht)" className={inputClass} />
                      <div className="flex gap-1"><Button name="decision" value="accepted" className="!px-2 !py-1 text-[13px]">Abnehmen</Button>
                        <Button name="decision" value="rejected" variant="danger" className="!px-2 !py-1 text-[13px]">Nachbessern</Button></div></form>}
                    {r.status === "accepted" && can(ctx, "kos.admin") && o.status !== "invoiced" && <OverrideStatus type="service_record" id={r.id} orderId={id} options={[["draft", "Zurück auf Entwurf"]]} />}
                  </td>
                </tr>
              ))}
            </Table>}
            {active && write && <form action={addServiceRecord} className="mt-4 grid gap-3 rounded-[10px] border border-dashed border-line p-4 md:grid-cols-3">
              <input type="hidden" name="order_id" value={id} />
              <Field label="Datum"><input type="date" name="performed_on" required defaultValue={new Date().toISOString().slice(0, 10)} className={inputClass} /></Field>
              <Field label="Ausgeführt von"><input name="performed_by" className={inputClass} /></Field>
              <Field label="Stunden"><input name="hours" className={inputClass} /></Field>
              <div className="md:col-span-3"><Field label="Erbrachte Leistung"><textarea name="description" required rows={2} className={inputClass} /></Field></div>
              <div className="md:col-span-3"><Field label="Checkliste (eine Zeile je Punkt, erledigt mit [x] davor)">
                <textarea name="checklist" rows={3} className={inputClass} defaultValue={cleaning ? "[ ] Räume laut Leistungsverzeichnis gereinigt\n[ ] Sichtkontrolle erfolgt\n[ ] Schlüssel/Zugang zurückgegeben" : ""} /></Field></div>
              <div><Button>Nachweis erfassen</Button></div>
            </form>}
          </Card>
        </div>
        <div className="space-y-5">
          <TotalsCard totals={t} discountPct={Number(o.discount_pct)} extra={<p className="mt-3 text-[13px] text-muted">Abgenommene Stunden: {num(hours, 2)}</p>} />
          <Card title="Status">
            {write && o.status === "open" && <form action={setOrderStatus}><input type="hidden" name="id" value={id} /><input type="hidden" name="status" value="in_progress" /><Button className="w-full">Ausführung beginnen</Button></form>}
            {write && o.status === "in_progress" && <form action={setOrderStatus}><input type="hidden" name="id" value={id} /><input type="hidden" name="status" value="completed" /><Button className="w-full">Auftrag abschließen</Button></form>}
            {write && active && <form action={setOrderStatus} className="mt-3 space-y-2"><input type="hidden" name="id" value={id} /><input type="hidden" name="status" value="cancelled" />
              <input name="reason" required placeholder="Stornierungsgrund" className={inputClass} /><Button variant="danger" className="w-full">Auftrag stornieren</Button></form>}
            {o.status === "completed" && <p className="text-[14px]">Abgeschlossen {d(o.completed_at)} – bereit zur Abrechnung.</p>}
            {o.status_reason && <p className="mt-2 text-[13px] text-muted">Hinweis: {o.status_reason}</p>}
          </Card>
          <Card title="Abrechnung">
            {((invs.data ?? []) as Row[]).map((i) => <div key={i.id} className="flex items-center justify-between py-1 text-[14px]">
              <Link className="text-info underline" href={`/app/invoices/${i.id}`}>{i.number ?? "Entwurf"} · {INVOICE_KIND[i.kind]}</Link>
              <span className="flex items-center gap-2 tabular">{eur(i.gross_cents)} <StatusBadge map={INVOICE_STATUS} status={i.status} /></span></div>)}
            {can(ctx, "kos.finance") && <div className="mt-3 space-y-2">
              {o.status === "completed" && <form action={invoiceFromOrder}><input type="hidden" name="id" value={id} /><input type="hidden" name="kind" value="final" /><Button className="w-full">Schlussrechnung erstellen</Button></form>}
              {["open", "in_progress", "completed"].includes(o.status) && <form action={invoiceFromOrder}><input type="hidden" name="id" value={id} /><input type="hidden" name="kind" value="partial" /><Button variant="secondary" className="w-full">Abschlagsrechnung erstellen</Button></form>}
            </div>}
            {o.status === "invoiced" && <p className="mt-2"><Badge tone="ok">Vollständig abgerechnet</Badge></p>}
          </Card>
          {can(ctx, "kos.admin") && o.status !== "invoiced" &&
            <OverrideStatus type="order" id={id} options={[["open", "Offen"], ["in_progress", "In Ausführung"], ["completed", "Abgeschlossen (ohne Nachweis)"], ["cancelled", "Storniert"]]} />}
        </div>
      </div>
    </>
  );
}
