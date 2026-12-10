import { notFound } from "next/navigation";
import { requireCompany, can } from "@/lib/context";
import { createClient } from "@/lib/supabase/server";
import { Button, Card, PageHeader } from "@/components/ui";
import { lookups } from "@/lib/data";
import { updateItem } from "../../actions";
import { ItemFields } from "../form";
import type { PageProps } from "@/lib/types";

export default async function ItemPage({ params }: PageProps) {
  const { id } = await params;
  const ctx = await requireCompany();
  const sb = await createClient();
  const { data: it } = await sb.from("kos_items").select("*").eq("id", id).eq("company_id", ctx.company.id).maybeSingle();
  if (!it) notFound();
  const { taxRates } = await lookups(ctx.company.id);
  return (
    <>
      <PageHeader title={it.name} sub="Leistung bearbeiten. Änderungen wirken nur auf neue Positionen; bestehende Belege bleiben unverändert." />
      <Card>
        <form action={updateItem} className="space-y-4">
          <input type="hidden" name="id" value={it.id} />
          <fieldset disabled={!can(ctx, "kos.write")} className="space-y-4">
            <ItemFields it={it} taxRates={taxRates} />
            <label className="flex items-center gap-2 text-[14px]"><input type="checkbox" name="active" defaultChecked={it.active} /> aktiv</label>
            <Button>Speichern</Button>
          </fieldset>
        </form>
      </Card>
    </>
  );
}
