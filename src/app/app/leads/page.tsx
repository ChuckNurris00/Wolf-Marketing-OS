import Link from "next/link";
import { requireCompany } from "@/lib/context";
import { createClient } from "@/lib/supabase/server";
import { Badge, Card, Empty, Notice, PageHeader, Table, td } from "@/components/ui";
import { LEAD_STATUS, PRIORITY, dt } from "@/lib/format";

export const metadata = { title: "Leads" };

export default async function Leads({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const ctx = await requireCompany();
  if (!ctx.permissions.has("lead.read")) return <Notice tone="err">Keine Berechtigung für Leads in dieser Firma.</Notice>;
  const supabase = await createClient();
  let q = supabase.from("leads").select("id, status, priority, created_at, is_test, campaign_id, assigned_user_id, request, outcome, contacts(display_name, postal_code)")
    .eq("company_id", ctx.company.id).order("created_at", { ascending: false }).limit(200);
  if (sp.campaign) q = q.eq("campaign_id", sp.campaign);
  if (sp.priority) q = q.eq("priority", sp.priority);
  if (sp.status) q = q.eq("status", sp.status);
  if (sp.tests !== "1") q = q.eq("is_test", false);
  const { data } = await q;
  const [{ data: users }, { data: campaigns }] = await Promise.all([
    supabase.from("users").select("id, display_name"),
    supabase.from("campaigns").select("id, name").eq("company_id", ctx.company.id),
  ]);
  const rows = (data ?? []) as unknown as { id: string; status: string; priority: string; created_at: string; is_test: boolean; campaign_id: string; assigned_user_id: string | null; outcome: string | null; contacts: { display_name: string; postal_code: string | null } | null }[];
  const qs = (k: string, v?: string) => { const p = new URLSearchParams(sp as Record<string, string>); if (v) p.set(k, v); else p.delete(k); return `/app/leads?${p}`; };
  const autoOff = !ctx.features["lead.classify"]?.enabled;
  return (
    <>
      <PageHeader title="Vertrieb / Leads" sub={`${ctx.company.name} – Priorisierung erklärt, Bearbeitung durch Mitarbeiter`} />
      {autoOff && <Notice tone="info">Leadklassifizierung ist für diese Firma deaktiviert (Einstellungen).</Notice>}
      <div className="my-4 flex flex-wrap gap-2 text-[13.5px]">
        <span className="text-muted">Priorität:</span>
        {["", "hoch", "mittel", "niedrig", "daten_ergaenzen"].map((p) => <Link key={p} href={qs("priority", p)} className={`rounded-full border px-2.5 py-0.5 ${(sp.priority ?? "") === p ? "border-accent bg-accent-soft text-accent" : "border-line"}`}>{p ? PRIORITY[p] : "Alle"}</Link>)}
        <span className="ml-3 text-muted">Status:</span>
        {["", "new", "reviewed", "qualified", "converted"].map((s) => <Link key={s} href={qs("status", s)} className={`rounded-full border px-2.5 py-0.5 ${(sp.status ?? "") === s ? "border-accent bg-accent-soft text-accent" : "border-line"}`}>{s ? LEAD_STATUS[s] : "Alle"}</Link>)}
        <Link href={qs("tests", sp.tests === "1" ? undefined : "1")} className="ml-3 underline">{sp.tests === "1" ? "Testanfragen ausblenden" : "Testanfragen einblenden"}</Link>
      </div>
      <Card>
        {rows.length ? (
          <Table head={["Name", "PLZ", "Priorität", "Status", "Zuständig", "Kampagne", "Eingang"]}>
            {rows.map((l) => (
              <tr key={l.id}>
                <td className={td}><Link className="font-medium text-info underline" href={`/app/leads/${l.id}`}>{l.contacts?.display_name}</Link> {l.is_test && <Badge>Test</Badge>}</td>
                <td className={`${td} tabular`}>{l.contacts?.postal_code ?? "–"}</td>
                <td className={td}><Badge tone={l.priority === "hoch" ? "ok" : l.priority === "daten_ergaenzen" ? "warn" : "neutral"}>{PRIORITY[l.priority]}</Badge></td>
                <td className={td}>{LEAD_STATUS[l.status]}</td>
                <td className={td}>{users?.find((u) => u.id === l.assigned_user_id)?.display_name ?? <span className="text-warn">offen</span>}</td>
                <td className={td}>{campaigns?.find((c) => c.id === l.campaign_id)?.name ?? "–"}</td>
                <td className={`${td} tabular`}>{dt(l.created_at)}</td>
              </tr>
            ))}
          </Table>
        ) : <Empty title="Keine Leads für diesen Filter" />}
      </Card>
    </>
  );
}
