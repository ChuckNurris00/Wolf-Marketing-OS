import Link from "next/link";
import { requireCompany, can } from "@/lib/context";
import { createClient } from "@/lib/supabase/server";
import { Button, Card, Empty, Field, LinkButton, PageHeader, Table, inputClass, td } from "@/components/ui";
import { StatusBadge } from "@/components/doc";
import { eur, d, QUOTE_STATUS } from "@/lib/format";
import { lookups } from "@/lib/data";
import { createQuote } from "../actions";
import type { PageProps, Row } from "@/lib/types";

export const metadata = { title: "Angebote" };

export default async function Quotes({ searchParams }: PageProps) {
  const ctx = await requireCompany();
  const sp = await searchParams;
  const sb = await createClient();
  let qy = sb.from("kos_quotes").select("id, number, version, title, status, net_cents, gross_cents, valid_until, created_at, kos_customers(name)")
    .eq("company_id", ctx.company.id).order("created_at", { ascending: false });
  if (sp.status) qy = qy.eq("status", sp.status);
  else qy = qy.neq("status", "superseded");
  const { data } = await qy;
  const { customers } = await lookups(ctx.company.id);
  const rows = (data ?? []) as Row[];
  return (
    <>
      <PageHeader title="Angebote" sub="Verbindliche Angebote: Entwurf → Freigabe → Versand → Annahme → Auftrag" />
      <div className="mb-4 flex flex-wrap gap-2 text-[13.5px]">
        <LinkButton href="/app/quotes">Alle aktuellen</LinkButton>
        {["draft", "pending_approval", "approved", "sent", "accepted", "declined"].map((s) => <LinkButton key={s} href={`/app/quotes?status=${s}`}>{QUOTE_STATUS[s][0]}</LinkButton>)}
      </div>
      <Card>
        {rows.length === 0 ? <Empty title="Keine Angebote">Angebote entstehen aus einer Kalkulation oder direkt unten.</Empty> : (
          <Table head={["Nr.", "Titel", "Kunde", "Netto", "Brutto", "Gültig bis", "Status"]}>
            {rows.map((q) => (
              <tr key={q.id}>
                <td className={td}><Link className="text-info underline" href={`/app/quotes/${q.id}`}>{q.number ? `${q.number} v${q.version}` : "Entwurf"}</Link></td>
                <td className={td}>{q.title}</td><td className={td}>{q.kos_customers?.name}</td>
                <td className={`${td} tabular`}>{eur(q.net_cents)}</td><td className={`${td} tabular`}>{eur(q.gross_cents)}</td>
                <td className={td}>{d(q.valid_until)}</td><td className={td}><StatusBadge map={QUOTE_STATUS} status={q.status} /></td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      {can(ctx, "kos.write") && (
        <Card title="Neues Angebot (ohne Kalkulation)" className="mt-5">
          <form action={createQuote} className="grid gap-3 md:grid-cols-3">
            <Field label="Kunde"><select name="customer_id" required className={inputClass} defaultValue="">
              <option value="" disabled>– wählen –</option>{customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
            <div className="md:col-span-2"><Field label="Titel"><input name="title" required className={inputClass} /></Field></div>
            <div><Button>Entwurf anlegen</Button></div>
          </form>
        </Card>
      )}
    </>
  );
}
