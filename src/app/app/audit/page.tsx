import { requireCompany } from "@/lib/context";
import { createClient } from "@/lib/supabase/server";
import { Badge, Card, Empty, Notice, PageHeader, Table, td } from "@/components/ui";
import { dt } from "@/lib/format";

export const metadata = { title: "Audit-Protokoll" };

export default async function Audit() {
  const ctx = await requireCompany();
  if (!ctx.permissions.has("audit.read")) return <Notice tone="err">Keine Berechtigung für das Audit-Protokoll.</Notice>;
  const supabase = await createClient();
  const [{ data }, { data: users }] = await Promise.all([
    supabase.from("audit_logs").select("*").eq("company_id", ctx.company.id).order("occurred_at", { ascending: false }).limit(200),
    supabase.from("users").select("id, display_name"),
  ]);
  const who = (kind: string, id: string) => kind === "user" ? users?.find((u) => u.id === id)?.display_name ?? id.slice(0, 8) : kind === "public" ? "Öffentlich" : kind === "worker" ? `Worker ${id}` : id;
  return (
    <>
      <PageHeader title="Audit-Protokoll" sub="Unveränderliche Aufzeichnung sicherheits- und geschäftsrelevanter Aktionen (ohne Kontaktdaten)" />
      <Card>
        {data?.length ? (
          <Table head={["Zeit", "Akteur", "Aktion", "Objekt", "Ergebnis"]}>
            {data.map((a) => (
              <tr key={a.id}>
                <td className={`${td} tabular`}>{dt(a.occurred_at)}</td>
                <td className={td}>{who(a.actor_kind, a.actor_id)}</td>
                <td className={td}><code className="text-[13px]">{a.action}</code></td>
                <td className={td}>{a.subject_type} <span className="text-[12px] text-muted">{String(a.subject_id).slice(0, 8)}</span></td>
                <td className={td}><Badge tone={a.outcome === "success" ? "ok" : "err"}>{a.outcome === "success" ? "ok" : a.outcome === "denied" ? "verweigert" : "Fehler"}</Badge></td>
              </tr>
            ))}
          </Table>
        ) : <Empty title="Noch keine Einträge" />}
      </Card>
    </>
  );
}
