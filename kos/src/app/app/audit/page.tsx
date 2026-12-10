import { requireCompany, can } from "@/lib/context";
import { createClient } from "@/lib/supabase/server";
import { Card, Notice, PageHeader, Table, td } from "@/components/ui";
import { dt } from "@/lib/format";
import type { Row } from "@/lib/types";

export const metadata = { title: "Protokoll" };

export default async function Audit() {
  const ctx = await requireCompany();
  if (!can(ctx, "audit.read")) return <Notice tone="warn">Kein Zugriff auf das Protokoll.</Notice>;
  const sb = await createClient();
  const { data } = await sb.from("audit_logs").select("id, action, subject_type, outcome, actor_kind, metadata, occurred_at")
    .eq("company_id", ctx.company.id).like("action", "kos.%").order("occurred_at", { ascending: false }).limit(200);
  return (
    <>
      <PageHeader title="Protokoll" sub="Unveränderliches Audit-Protokoll aller kaufmännischen Aktionen (letzte 200)" />
      <Card>
        <Table head={["Zeit", "Aktion", "Objekt", "Ergebnis", "Details"]}>
          {((data ?? []) as Row[]).map((a) => (
            <tr key={a.id}><td className={`${td} whitespace-nowrap`}>{dt(a.occurred_at)}</td><td className={td}>{a.action}</td><td className={td}>{a.subject_type}</td>
              <td className={td}>{a.outcome}</td><td className={`${td} max-w-md truncate font-mono text-[12px] text-muted`}>{JSON.stringify(a.metadata)}</td></tr>
          ))}
        </Table>
      </Card>
    </>
  );
}
