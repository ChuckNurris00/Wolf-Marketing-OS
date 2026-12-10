import Link from "next/link";
import { requireCompany, can } from "@/lib/context";
import { createClient } from "@/lib/supabase/server";
import { Button, Card, Empty, Field, LinkButton, PageHeader, Table, inputClass, td } from "@/components/ui";
import { StatusBadge } from "@/components/doc";
import { INVOICE_KIND, INVOICE_STATUS, d, eur } from "@/lib/format";
import { lookups } from "@/lib/data";
import { createInvoice } from "../actions";
import type { PageProps, Row } from "@/lib/types";

export const metadata = { title: "Rechnungen" };

export default async function Invoices({ searchParams }: PageProps) {
  const ctx = await requireCompany();
  const sp = await searchParams;
  const sb = await createClient();
  let qy = sb.from("kos_invoices").select("id, number, kind, title, status, gross_cents, paid_cents, issue_date, due_date, kos_customers(name)")
    .eq("company_id", ctx.company.id).order("created_at", { ascending: false });
  if (sp.status === "open") qy = qy.in("status", ["issued", "partially_paid"]);
  else if (sp.status) qy = qy.eq("status", sp.status);
  const { data } = await qy;
  const { customers } = await lookups(ctx.company.id);
  const rows = (data ?? []) as Row[];
  const today = new Date().toISOString().slice(0, 10);
  return (
    <>
      <PageHeader title="Rechnungen & Zahlungen" sub="Rechnungen werden erst nach Freigabe gestellt; danach unveränderlich. Korrekturen über Stornorechnung." />
      <div className="mb-4 flex flex-wrap gap-2"><LinkButton href="/app/invoices">Alle</LinkButton><LinkButton href="/app/invoices?status=open">Offen</LinkButton>
        {["draft", "pending_approval", "paid", "cancelled"].map((s) => <LinkButton key={s} href={`/app/invoices?status=${s}`}>{INVOICE_STATUS[s][0]}</LinkButton>)}</div>
      <Card>
        {rows.length === 0 ? <Empty title="Keine Rechnungen" /> : (
          <Table head={["Nr.", "Art", "Kunde", "Datum", "Fällig", "Brutto", "Offen", "Status"]}>
            {rows.map((i) => {
              const open = Number(i.gross_cents ?? 0) - Number(i.paid_cents ?? 0);
              const overdue = ["issued", "partially_paid"].includes(i.status) && i.kind !== "credit_note" && i.due_date && i.due_date < today;
              return (
                <tr key={i.id}>
                  <td className={td}><Link className="text-info underline" href={`/app/invoices/${i.id}`}>{i.number ?? "Entwurf"}</Link></td>
                  <td className={td}>{INVOICE_KIND[i.kind]}</td><td className={td}>{i.kos_customers?.name}</td>
                  <td className={td}>{d(i.issue_date)}</td><td className={`${td} ${overdue ? "font-medium text-err" : ""}`}>{d(i.due_date)}</td>
                  <td className={`${td} tabular`}>{eur(i.gross_cents)}</td>
                  <td className={`${td} tabular`}>{["issued", "partially_paid"].includes(i.status) && i.kind !== "credit_note" ? eur(open) : "–"}</td>
                  <td className={td}><StatusBadge map={INVOICE_STATUS} status={i.status} /></td>
                </tr>
              );
            })}
          </Table>
        )}
      </Card>
      {can(ctx, "kos.finance") && (
        <Card title="Freie Rechnung (ohne Auftrag)" className="mt-5">
          <form action={createInvoice} className="grid gap-3 md:grid-cols-3">
            <Field label="Kunde"><select name="customer_id" required defaultValue="" className={inputClass}><option value="" disabled>– wählen –</option>
              {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
            <div className="md:col-span-2"><Field label="Titel"><input name="title" required className={inputClass} /></Field></div>
            <div><Button>Entwurf anlegen</Button></div>
          </form>
        </Card>
      )}
    </>
  );
}
