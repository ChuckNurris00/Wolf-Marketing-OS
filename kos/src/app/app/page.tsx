import Link from "next/link";
import { requireCompany, can } from "@/lib/context";
import { createClient } from "@/lib/supabase/server";
import { Card, Notice, PageHeader, Stat, LinkButton, Table, td } from "@/components/ui";
import { eur, dt, d, INVOICE_STATUS } from "@/lib/format";
import { StatusBadge } from "@/components/doc";
import type { Row } from "@/lib/types";

export default async function Cockpit() {
  const ctx = await requireCompany();
  const sb = await createClient();
  const { data: k } = await sb.rpc("kos_dashboard", { p_company: ctx.company.id });
  const m = (k ?? {}) as Row;
  const { data: overdue } = await sb.from("kos_invoices").select("id, number, title, gross_cents, paid_cents, due_date, status")
    .eq("company_id", ctx.company.id).in("status", ["issued", "partially_paid"]).neq("kind", "credit_note")
    .lt("due_date", new Date().toISOString().slice(0, 10)).order("due_date").limit(10);
  const { data: ev } = await sb.from("kos_events").select("seq, event_type, payload, occurred_at").eq("company_id", ctx.company.id)
    .order("seq", { ascending: false }).limit(8);
  return (
    <>
      <PageHeader title="Cockpit" sub={`${ctx.company.name} – Kalkulation, Angebote, Aufträge, Rechnungen auf einen Blick`}
        actions={can(ctx, "kos.write") ? <><LinkButton href="/app/calculations" variant="primary">Neue Kalkulation</LinkButton><LinkButton href="/app/quotes">Neues Angebot</LinkButton></> : null} />
      {!m.master_data_complete && (
        <div className="mb-5"><Notice tone="warn">Firmenstammdaten (Firmenname, Anschrift, Steuernummer oder USt-IdNr.) fehlen noch. Angebote funktionieren, Rechnungen können erst danach gestellt werden. <Link className="underline" href="/app/settings">Jetzt pflegen</Link></Notice></div>
      )}
      {Number(m.tax_rates ?? 0) === 0 && (
        <div className="mb-5"><Notice tone="warn">Es ist noch kein Steuersatz hinterlegt. Die steuerliche Behandlung legt Ihr Unternehmen fest (z. B. mit der Steuerberatung). <Link className="underline" href="/app/settings">Steuersatz anlegen</Link></Notice></div>
      )}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Link href="/app/approvals"><Stat label="Offene Freigaben" value={m.approvals_pending ?? 0} tone={Number(m.approvals_pending) > 0 ? "warn" : undefined} note="Angebote und Rechnungen" /></Link>
        <Link href="/app/quotes"><Stat label="Offene Angebote" value={m.quotes_open ?? 0} note={`Freigegeben/versendet: ${eur(m.quotes_open_net)} netto`} /></Link>
        <Link href="/app/orders"><Stat label="Aktive Aufträge" value={m.orders_active ?? 0} note={`${m.records_to_accept ?? 0} Nachweis(e) zur Abnahme · ${m.orders_to_invoice ?? 0} abrechenbar`} /></Link>
        <Link href="/app/invoices"><Stat label="Offene Forderungen" value={eur(m.receivables)} tone={Number(m.overdue) > 0 ? "err" : undefined}
          note={Number(m.overdue) > 0 ? `davon überfällig ${eur(m.overdue)} (${m.overdue_count})` : "nichts überfällig"} /></Link>
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card title="Überfällige Rechnungen">
          {(overdue ?? []).length === 0 ? <p className="text-[14px] text-muted">Keine.</p> : (
            <Table head={["Nr.", "Fällig", "Offen", "Status"]}>
              {(overdue as Row[]).map((i) => (
                <tr key={i.id}><td className={td}><Link className="text-info underline" href={`/app/invoices/${i.id}`}>{i.number}</Link></td>
                  <td className={td}>{d(i.due_date)}</td><td className={`${td} tabular`}>{eur(Number(i.gross_cents) - Number(i.paid_cents))}</td>
                  <td className={td}><StatusBadge map={INVOICE_STATUS} status={i.status} /></td></tr>
              ))}
            </Table>
          )}
        </Card>
        <Card title="Letzte Geschäftsereignisse">
          {(ev ?? []).length === 0 ? <p className="text-[14px] text-muted">Noch keine.</p> : (
            <ul className="space-y-1.5 text-[14px]">
              {(ev as Row[]).map((e) => <li key={e.seq} className="flex justify-between gap-3"><span>{e.event_type}{e.payload?.number ? ` · ${e.payload.number}` : ""}</span><span className="text-muted">{dt(e.occurred_at)}</span></li>)}
            </ul>
          )}
        </Card>
      </div>
      <p className="mt-6 text-[13px] text-muted">Umsatz netto (gestellte Rechnungen, laufendes Jahr): {eur(m.revenue_issued_net_ytd)}. Alle Werte stammen aus erfassten Belegen; Prognosen und KI-Analysen folgen in späteren Ausbaustufen.</p>
    </>
  );
}
