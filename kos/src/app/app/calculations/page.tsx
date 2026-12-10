import Link from "next/link";
import { requireCompany, can } from "@/lib/context";
import { createClient } from "@/lib/supabase/server";
import { Badge, Button, Card, Empty, Field, PageHeader, Table, inputClass, td } from "@/components/ui";
import { dt } from "@/lib/format";
import { lookups } from "@/lib/data";
import { createCalculation } from "../actions";
import type { Row } from "@/lib/types";

export const metadata = { title: "Kalkulationen" };
const ST: Record<string, string> = { draft: "Entwurf", final: "Angebot erstellt", archived: "Archiviert" };

export default async function Calculations() {
  const ctx = await requireCompany();
  const sb = await createClient();
  const { data } = await sb.from("kos_calculations").select("id, title, status, source_ref, created_at, kos_customers(name)")
    .eq("company_id", ctx.company.id).order("created_at", { ascending: false });
  const { customers } = await lookups(ctx.company.id);
  const rows = (data ?? []) as Row[];
  return (
    <>
      <PageHeader title="Kalkulationen" sub="Deterministische Zuschlagskalkulation: Einzelkosten + Gemeinkosten + Wagnis = Selbstkosten, + Gewinn = Zielpreis" />
      <Card>
        {rows.length === 0 ? <Empty title="Noch keine Kalkulationen" /> : (
          <Table head={["Titel", "Kunde", "Status", "Herkunft", "Angelegt"]}>
            {rows.map((c) => (
              <tr key={c.id}>
                <td className={td}><Link className="text-info underline" href={`/app/calculations/${c.id}`}>{c.title}</Link></td>
                <td className={td}>{c.kos_customers?.name ?? <Badge tone="warn">Kunde zuordnen</Badge>}</td>
                <td className={td}>{ST[c.status]}</td>
                <td className={td}>{c.source_ref ? <Badge tone="info">Marketing OS</Badge> : "manuell"}</td>
                <td className={td}>{dt(c.created_at)}</td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      {can(ctx, "kos.write") && (
        <Card title="Neue Kalkulation" className="mt-5">
          <form action={createCalculation} className="grid gap-3 md:grid-cols-3">
            <div className="md:col-span-2"><Field label="Titel"><input name="title" required className={inputClass} /></Field></div>
            <Field label="Kunde"><select name="customer_id" className={inputClass} defaultValue=""><option value="">– später –</option>
              {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
            <Field label="Gemeinkostenzuschlag %" hint="Ihr Erfahrungswert"><input name="overhead_pct" defaultValue="0" className={inputClass} /></Field>
            <Field label="Wagniszuschlag %"><input name="risk_pct" defaultValue="0" className={inputClass} /></Field>
            <Field label="Gewinnzuschlag %"><input name="margin_pct" defaultValue="0" className={inputClass} /></Field>
            <div><Button>Anlegen</Button></div>
          </form>
        </Card>
      )}
    </>
  );
}
