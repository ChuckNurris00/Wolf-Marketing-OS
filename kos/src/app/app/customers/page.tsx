import Link from "next/link";
import { requireCompany, can } from "@/lib/context";
import { createClient } from "@/lib/supabase/server";
import { Badge, Button, Card, Empty, PageHeader, Table, td } from "@/components/ui";
import { CUSTOMER_KIND } from "@/lib/format";
import { createCustomer } from "../actions";
import { CustomerFields } from "./form";
import type { PageProps, Row } from "@/lib/types";

export const metadata = { title: "Kunden" };

export default async function Customers({ searchParams }: PageProps) {
  const ctx = await requireCompany();
  const sp = await searchParams;
  const sb = await createClient();
  let qy = sb.from("kos_customers").select("id, customer_no, name, kind, city, email, source, status").eq("company_id", ctx.company.id).order("name");
  if (sp.q) qy = qy.ilike("name", `%${sp.q}%`);
  const { data } = await qy;
  const rows = (data ?? []) as Row[];
  return (
    <>
      <PageHeader title="Kunden" sub="Verbindliche Kundenstammdaten (das Marketing & Sales OS führt Leads, hier liegen Kunden)" />
      <form className="mb-4 flex gap-2"><input name="q" defaultValue={sp.q ?? ""} placeholder="Suchen…" className="w-64 rounded-lg border border-line px-3 py-2" /><Button variant="secondary">Suchen</Button></form>
      <Card>
        {rows.length === 0 ? <Empty title="Noch keine Kunden" /> : (
          <Table head={["Nr.", "Name", "Art", "Ort", "E-Mail", "Herkunft", ""]}>
            {rows.map((c) => (
              <tr key={c.id}>
                <td className={td}>{c.customer_no ?? "–"}</td>
                <td className={td}><Link className="text-info underline" href={`/app/customers/${c.id}`}>{c.name}</Link></td>
                <td className={td}>{CUSTOMER_KIND[c.kind]}</td><td className={td}>{c.city ?? "–"}</td><td className={td}>{c.email ?? "–"}</td>
                <td className={td}>{c.source === "mso" ? <Badge tone="info">Marketing OS</Badge> : c.source}</td>
                <td className={td}>{c.status === "archived" && <Badge>archiviert</Badge>}</td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      {can(ctx, "kos.write") && (
        <Card title="Neuer Kunde" className="mt-5">
          <form action={createCustomer} className="space-y-4"><CustomerFields /><Button>Kunde anlegen</Button></form>
        </Card>
      )}
    </>
  );
}
