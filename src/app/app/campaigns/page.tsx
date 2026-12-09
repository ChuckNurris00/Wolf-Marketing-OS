import Link from "next/link";
import { requireCompany } from "@/lib/context";
import { createClient } from "@/lib/supabase/server";
import { Badge, Card, Empty, LinkButton, PageHeader, Table, td } from "@/components/ui";
import { CAMPAIGN_STATUS, d } from "@/lib/format";

export const metadata = { title: "Kampagnen" };

export default async function Campaigns() {
  const ctx = await requireCompany();
  const supabase = await createClient();
  const { data } = await supabase.from("campaigns").select("id, name, objective, status, starts_at, ends_at, created_at")
    .eq("company_id", ctx.company.id).order("created_at", { ascending: false });
  return (
    <>
      <PageHeader title="Kampagnen" sub={ctx.company.name}
        actions={ctx.permissions.has("campaign.write") && <LinkButton href="/app/campaigns/new" variant="primary">Neue Kampagne</LinkButton>} />
      <Card>
        {data?.length ? (
          <Table head={["Name", "Ziel", "Zeitraum", "Status"]}>
            {data.map((c) => (
              <tr key={c.id}>
                <td className={td}><Link className="font-medium text-info underline" href={`/app/campaigns/${c.id}`}>{c.name}</Link></td>
                <td className={td}>{c.objective}</td>
                <td className={`${td} tabular`}>{c.starts_at ? `${d(c.starts_at)} – ${d(c.ends_at)}` : "offen"}</td>
                <td className={td}><Badge>{CAMPAIGN_STATUS[c.status]}</Badge></td>
              </tr>
            ))}
          </Table>
        ) : <Empty title="Noch keine Kampagnen">Legen Sie die erste Kampagne mit Briefing an.</Empty>}
      </Card>
    </>
  );
}
