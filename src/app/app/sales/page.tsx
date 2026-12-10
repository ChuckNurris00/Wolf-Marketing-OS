import Link from "next/link";
import { requireCompany } from "@/lib/context";
import { createClient } from "@/lib/supabase/server";
import { Badge, Button, Card, Empty, Field, Notice, PageHeader, Stat, Table, inputClass, td, LinkButton } from "@/components/ui";
import { OPP_STAGE, d, dt, eur } from "@/lib/format";
import { createOpportunity } from "../os-actions";

export const metadata = { title: "Vertrieb und CRM" };

export default async function Sales({ searchParams }: { searchParams: Promise<{ tests?: string; lead?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireCompany();
  if (!ctx.permissions.has("lead.read")) return <Notice tone="err">Keine Berechtigung für Vertrieb in dieser Firma.</Notice>;
  const supabase = await createClient();
  let q = supabase.from("opportunities").select("id, title, stage, expected_value_micros, next_step, next_step_due, test_data, updated_at, contacts(display_name)")
    .eq("company_id", ctx.company.id).order("updated_at", { ascending: false }).limit(300);
  if (sp.tests !== "1") q = q.eq("test_data", false);
  const today = new Date().toISOString().slice(0, 10);
  const [{ data }, { data: followups }, { data: leads }] = await Promise.all([
    q,
    supabase.from("contact_activities").select("id, summary, due_at, kind, opportunity_id, lead_id").eq("company_id", ctx.company.id).is("done_at", null).not("due_at", "is", null).order("due_at").limit(20),
    supabase.from("leads").select("id, status, priority, contacts(display_name)").eq("company_id", ctx.company.id).eq("is_test", false).in("status", ["new", "reviewed", "qualified"]).order("created_at", { ascending: false }).limit(100),
  ]);
  const opps = data ?? [];
  const by = (s: string) => opps.filter((o) => o.stage === s).length;
  const can = ctx.permissions.has("lead.write");
  return (
    <>
      <PageHeader title="Vertrieb und CRM" sub={`${ctx.company.name} – Leads, Verkaufschancen, Wiedervorlagen. Angebote, Aufträge und Rechnungen führt das Kaufmännische OS.`}
        actions={<><LinkButton href="/app/leads">Leads</LinkButton><Link href={`/app/sales${sp.tests === "1" ? "" : "?tests=1"}`} className="self-center text-[13.5px] text-info underline">{sp.tests === "1" ? "Testdaten ausblenden" : "Testdaten zeigen"}</Link></>} />
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-5">
        {(["open", "qualified", "quote_requested", "quote_received", "won"] as const).map((s) => <Stat key={s} label={OPP_STAGE[s]} value={by(s)} />)}
      </div>
      <div className="grid gap-5 lg:grid-cols-[2fr_1fr]">
        <Card title="Verkaufschancen">
          {opps.length ? (
            <Table head={["Vorgang", "Phase", "Wert (aus KOS)", "Nächster Schritt"]}>
              {opps.map((o) => (
                <tr key={o.id}>
                  <td className={td}><Link href={`/app/sales/${o.id}`} className="font-medium text-info underline">{o.title}</Link> {o.test_data && <Badge>Test</Badge>}<div className="text-[12.5px] text-muted">{(o.contacts as unknown as { display_name: string } | null)?.display_name ?? "–"}</div></td>
                  <td className={td}><Badge tone={o.stage === "won" ? "ok" : o.stage === "lost" ? "err" : "info"}>{OPP_STAGE[o.stage]}</Badge></td>
                  <td className={`${td} tabular`}>{o.expected_value_micros != null ? eur(o.expected_value_micros) : "–"}</td>
                  <td className={td}>{o.next_step ?? "–"}{o.next_step_due && <div className={`text-[12.5px] ${o.next_step_due < today ? "text-err" : "text-muted"}`}>{d(o.next_step_due)}</div>}</td>
                </tr>
              ))}
            </Table>
          ) : <Empty title="Keine Verkaufschancen">Aus einem qualifizierten Lead eine Verkaufschance anlegen.</Empty>}
        </Card>
        <div className="space-y-5">
          <Card title="Wiedervorlagen">
            {followups?.length ? (
              <ul className="space-y-2 text-[14px]">{followups.map((f) => (
                <li key={f.id} className={f.due_at! < new Date().toISOString() ? "text-err" : ""}>
                  <span className="tabular">{dt(f.due_at)}</span> – {f.summary}{" "}
                  {f.opportunity_id ? <Link className="text-info underline" href={`/app/sales/${f.opportunity_id}`}>öffnen</Link> : f.lead_id ? <Link className="text-info underline" href={`/app/leads/${f.lead_id}`}>Lead</Link> : null}
                </li>))}</ul>
            ) : <Empty title="Keine offenen Wiedervorlagen" />}
          </Card>
          {can && (
            <Card title="Neue Verkaufschance">
              <form action={createOpportunity} className="space-y-2">
                <Field label="Aus Lead"><select name="lead_id" defaultValue={sp.lead ?? ""} className={inputClass}><option value="">– ohne Lead –</option>{(leads ?? []).map((l) => <option key={l.id} value={l.id}>{(l.contacts as unknown as { display_name: string } | null)?.display_name ?? l.id.slice(0, 8)} ({l.priority})</option>)}</select></Field>
                <Field label="Titel"><input name="title" required className={inputClass} placeholder="z. B. PV-Anlage 10 kWp Daimlerstraße" /></Field>
                <Field label="Nächster Schritt"><input name="next_step" className={inputClass} /></Field>
                <Field label="Fällig"><input name="next_step_due" type="date" className={inputClass} /></Field>
                <Button type="submit">Anlegen</Button>
              </form>
            </Card>
          )}
        </div>
      </div>
      <p className="mt-4 text-[12.5px] text-muted">Keine Massenansprache: Das System versendet keine Nachrichten an Kunden. Kontakt erfolgt durch Mitarbeiter auf Grundlage dokumentierter Einwilligung oder Anfrage.</p>
    </>
  );
}
