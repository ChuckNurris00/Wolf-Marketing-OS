import Link from "next/link";
import { notFound } from "next/navigation";
import { requireCompany, can } from "@/lib/context";
import { createClient } from "@/lib/supabase/server";
import { Button, Card, Field, PageHeader, Table, inputClass, td } from "@/components/ui";
import { StatusBadge } from "@/components/doc";
import { eur, d, QUOTE_STATUS, ORDER_STATUS, INVOICE_STATUS } from "@/lib/format";
import { updateCustomer } from "../../actions";
import { CustomerFields } from "../form";
import type { PageProps, Row } from "@/lib/types";

export default async function Customer({ params }: PageProps) {
  const { id } = await params;
  const ctx = await requireCompany();
  const sb = await createClient();
  const { data: c } = await sb.from("kos_customers").select("*").eq("id", id).eq("company_id", ctx.company.id).maybeSingle();
  if (!c) notFound();
  const [q, o, i] = await Promise.all([
    sb.from("kos_quotes").select("id, number, version, title, status, gross_cents, created_at").eq("customer_id", id).order("created_at", { ascending: false }),
    sb.from("kos_orders").select("id, number, title, status, created_at").eq("customer_id", id).order("created_at", { ascending: false }),
    sb.from("kos_invoices").select("id, number, title, status, gross_cents, paid_cents, issue_date").eq("customer_id", id).order("created_at", { ascending: false }),
  ]);
  return (
    <>
      <PageHeader title={c.name} sub={c.source === "mso" ? `Übernommen aus Marketing & Sales OS (Referenz ${c.external_ref})` : "Kunde"} />
      <div className="grid gap-5 lg:grid-cols-3">
        <Card title="Angebote">{((q.data ?? []) as Row[]).map((x) => <div key={x.id} className="flex justify-between py-1 text-[14px]"><Link className="text-info underline" href={`/app/quotes/${x.id}`}>{x.number ? `${x.number} v${x.version}` : "Entwurf"} · {x.title}</Link><StatusBadge map={QUOTE_STATUS} status={x.status} /></div>)}</Card>
        <Card title="Aufträge">{((o.data ?? []) as Row[]).map((x) => <div key={x.id} className="flex justify-between py-1 text-[14px]"><Link className="text-info underline" href={`/app/orders/${x.id}`}>{x.number} · {x.title}</Link><StatusBadge map={ORDER_STATUS} status={x.status} /></div>)}</Card>
        <Card title="Rechnungen">
          <Table head={["Nr.", "Datum", "Brutto", ""]}>{((i.data ?? []) as Row[]).map((x) => <tr key={x.id}><td className={td}><Link className="text-info underline" href={`/app/invoices/${x.id}`}>{x.number ?? "Entwurf"}</Link></td><td className={td}>{d(x.issue_date)}</td><td className={`${td} tabular`}>{eur(x.gross_cents)}</td><td className={td}><StatusBadge map={INVOICE_STATUS} status={x.status} /></td></tr>)}</Table>
        </Card>
      </div>
      <Card title="Stammdaten" className="mt-5">
        <form action={updateCustomer} className="space-y-4">
          <input type="hidden" name="id" value={c.id} />
          <fieldset disabled={!can(ctx, "kos.write")} className="space-y-4">
            <CustomerFields c={c} />
            <Field label="Status"><select name="status" defaultValue={c.status} className={`${inputClass} w-48`}><option value="active">aktiv</option><option value="archived">archiviert</option></select></Field>
            <Button>Speichern</Button>
          </fieldset>
        </form>
      </Card>
    </>
  );
}
