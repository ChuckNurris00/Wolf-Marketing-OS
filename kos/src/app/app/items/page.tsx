import Link from "next/link";
import { requireCompany, can } from "@/lib/context";
import { createClient } from "@/lib/supabase/server";
import { Badge, Button, Card, Empty, PageHeader, Table, td } from "@/components/ui";
import { ITEM_KIND, eur } from "@/lib/format";
import { lookups } from "@/lib/data";
import { createItem } from "../actions";
import { ItemFields } from "./form";
import type { Row } from "@/lib/types";

export const metadata = { title: "Leistungen & Preise" };

export default async function Items() {
  const ctx = await requireCompany();
  const sb = await createClient();
  const { data } = await sb.from("kos_items").select("*").eq("company_id", ctx.company.id).order("name");
  const { taxRates } = await lookups(ctx.company.id);
  const rows = (data ?? []) as Row[];
  return (
    <>
      <PageHeader title="Leistungen & Preise" sub="Standardisierter Katalog: Dienstleistungen, Produkte, Mietartikel, Material. Preise sind netto." />
      <Card>
        {rows.length === 0 ? <Empty title="Noch keine Leistungen">Legen Sie unten Ihre erste Leistung an. Preise und Kosten kommen von Ihnen, nichts wird vorbelegt.</Empty> : (
          <Table head={["Nr.", "Bezeichnung", "Art", "Einheit", "Einzelkosten", "Listenpreis", "Mindestpreis", ""]}>
            {rows.map((i) => (
              <tr key={i.id}>
                <td className={td}>{i.sku ?? "–"}</td>
                <td className={td}><Link className="text-info underline" href={`/app/items/${i.id}`}>{i.name}</Link></td>
                <td className={td}>{ITEM_KIND[i.kind]}</td><td className={td}>{i.unit}</td>
                <td className={`${td} tabular`}>{eur(i.cost_cents)}</td><td className={`${td} tabular`}>{eur(i.price_cents)}</td>
                <td className={`${td} tabular`}>{eur(i.min_price_cents)}</td><td className={td}>{!i.active && <Badge>inaktiv</Badge>}</td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      {can(ctx, "kos.write") && (
        <Card title="Neue Leistung" className="mt-5">
          <form action={createItem} className="space-y-4"><ItemFields taxRates={taxRates} /><Button>Anlegen</Button></form>
        </Card>
      )}
    </>
  );
}
