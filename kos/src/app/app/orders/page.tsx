import Link from "next/link";
import { requireCompany, can } from "@/lib/context";
import { createClient } from "@/lib/supabase/server";
import { Button, Card, Empty, Field, LinkButton, PageHeader, Table, inputClass, td } from "@/components/ui";
import { StatusBadge } from "@/components/doc";
import { d, ORDER_STATUS } from "@/lib/format";
import { lookups } from "@/lib/data";
import { createOrder } from "../actions";
import type { PageProps, Row } from "@/lib/types";

export const metadata = { title: "Aufträge" };

export default async function Orders({ searchParams }: PageProps) {
  const ctx = await requireCompany();
  const sp = await searchParams;
  const sb = await createClient();
  let qy = sb.from("kos_orders").select("id, number, title, status, planned_start, planned_end, responsible, kos_customers(name)")
    .eq("company_id", ctx.company.id).order("created_at", { ascending: false });
  if (sp.status) qy = qy.eq("status", sp.status);
  const { data } = await qy;
  const { customers } = await lookups(ctx.company.id);
  const rows = (data ?? []) as Row[];
  return (
    <>
      <PageHeader title="Aufträge & Leistungsnachweise" sub="Ausführung planen, Leistung nachweisen und abnehmen lassen, dann abrechnen" />
      <div className="mb-4 flex flex-wrap gap-2"><LinkButton href="/app/orders">Alle</LinkButton>
        {Object.keys(ORDER_STATUS).map((s) => <LinkButton key={s} href={`/app/orders?status=${s}`}>{ORDER_STATUS[s][0]}</LinkButton>)}</div>
      <Card>
        {rows.length === 0 ? <Empty title="Keine Aufträge">Aufträge entstehen aus angenommenen Angeboten oder als Direktauftrag.</Empty> : (
          <Table head={["Nr.", "Titel", "Kunde", "Zeitraum", "Verantwortlich", "Status"]}>
            {rows.map((o) => (
              <tr key={o.id}>
                <td className={td}><Link className="text-info underline" href={`/app/orders/${o.id}`}>{o.number}</Link></td>
                <td className={td}>{o.title}</td><td className={td}>{o.kos_customers?.name}</td>
                <td className={td}>{o.planned_start ? `${d(o.planned_start)} – ${d(o.planned_end)}` : "–"}</td>
                <td className={td}>{o.responsible ?? "–"}</td><td className={td}><StatusBadge map={ORDER_STATUS} status={o.status} /></td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      {can(ctx, "kos.write") && (
        <Card title="Direktauftrag (ohne Angebot)" className="mt-5">
          <form action={createOrder} className="grid gap-3 md:grid-cols-3">
            <Field label="Kunde"><select name="customer_id" required defaultValue="" className={inputClass}><option value="" disabled>– wählen –</option>
              {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
            <div className="md:col-span-2"><Field label="Titel"><input name="title" required className={inputClass} /></Field></div>
            <div><Button>Auftrag anlegen</Button></div>
          </form>
        </Card>
      )}
    </>
  );
}
