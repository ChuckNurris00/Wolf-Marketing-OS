import Link from "next/link";
import { requireCompany, can } from "@/lib/context";
import { createClient } from "@/lib/supabase/server";
import { Badge, Card, Empty, PageHeader, Table, td } from "@/components/ui";
import { ApprovalPanel, StatusBadge, type Approval } from "@/components/doc";
import { APPROVAL_STATE, eur, dt } from "@/lib/format";
import type { Row } from "@/lib/types";

export const metadata = { title: "Freigabecenter" };

export default async function Approvals() {
  const ctx = await requireCompany();
  const sb = await createClient();
  const { data: open } = await sb.from("kos_approvals").select("*").eq("company_id", ctx.company.id).eq("state", "pending").order("created_at");
  const { data: done } = await sb.from("kos_approvals").select("*").eq("company_id", ctx.company.id).neq("state", "pending")
    .order("decided_at", { ascending: false }).limit(25);
  const pend = (open ?? []) as Row[];
  return (
    <>
      <PageHeader title="Freigabecenter" sub="Human Approval: Kein verbindliches Angebot und keine Rechnung ohne menschliche Freigabe (KOS-011). Automatische Freigabe ist noch nicht freigeschaltet." />
      {pend.length === 0 && <Empty title="Keine offenen Freigaben" />}
      <div className="grid gap-5 lg:grid-cols-2">
        {pend.map((a) => {
          const href = `/app/${a.subject_type === "quote" ? "quotes" : "invoices"}/${a.subject_id}`;
          const sm = a.summary as Row;
          return (
            <div key={a.id} className="space-y-2">
              <Card title={<Link className="text-info underline" href={href}>{a.subject_type === "quote" ? "Angebot" : sm.kind === "credit_note" ? "Stornorechnung" : "Rechnung"}: {sm.title}</Link>}>
                <dl className="grid grid-cols-2 gap-y-1 text-[14px]">
                  <dt className="text-muted">Netto</dt><dd className="tabular text-right">{eur(sm.net)}</dd>
                  <dt className="text-muted">Brutto</dt><dd className="tabular text-right">{eur(sm.gross)}</dd>
                  {sm.cost !== null && sm.cost !== undefined && <><dt className="text-muted">Einzelkosten</dt><dd className="tabular text-right">{eur(sm.cost)}</dd></>}
                  {sm.calculation?.cost_price !== undefined && <><dt className="text-muted">Selbstkosten (Kalkulation)</dt><dd className="tabular text-right">{eur(sm.calculation.cost_price)}</dd></>}
                </dl>
              </Card>
              <ApprovalPanel approval={a as Approval} backPath="/app/approvals" canApprove={can(ctx, "kos.approve") && (a.subject_type === "quote" || can(ctx, "kos.finance"))}
                canAdmin={can(ctx, "kos.admin")} userId={ctx.userId} fourEyes={!!ctx.settings?.four_eyes} />
            </div>
          );
        })}
      </div>
      <Card title="Zuletzt entschieden" className="mt-6">
        <Table head={["Beleg", "Entscheidung", "Zeit", "Hinweise", "Kommentar"]}>
          {((done ?? []) as Row[]).map((a) => (
            <tr key={a.id}>
              <td className={td}><Link className="text-info underline" href={`/app/${a.subject_type === "quote" ? "quotes" : "invoices"}/${a.subject_id}`}>{(a.summary as Row).title}</Link></td>
              <td className={td}><StatusBadge map={APPROVAL_STATE} status={a.state} /></td><td className={td}>{dt(a.decided_at)}</td>
              <td className={td}>{a.override && <Badge tone="warn">Übersteuerung</Badge>} {a.self_approved && <Badge>Selbstfreigabe</Badge>}</td>
              <td className={td}>{a.decision_comment ?? "–"}</td>
            </tr>
          ))}
        </Table>
      </Card>
    </>
  );
}
