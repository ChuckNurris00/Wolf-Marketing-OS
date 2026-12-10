import Link from "next/link";
import { notFound } from "next/navigation";
import { requireCompany } from "@/lib/context";
import { createClient } from "@/lib/supabase/server";
import { Badge, Button, Card, Field, Notice, PageHeader, Table, inputClass, td } from "@/components/ui";
import { OPP_STAGE, dt, eur } from "@/lib/format";
import { addActivity, completeActivity, eraseContact, recordPermission, requestQuote, simulateCommercial, updateOpportunity } from "../../os-actions";

const ACT: Record<string, string> = { note: "Notiz", call: "Anruf", email: "E-Mail", meeting: "Termin", appointment: "Vor-Ort-Termin", followup: "Wiedervorlage", visit: "Besuch" };
const CH: Record<string, string> = { email: "E-Mail", phone: "Telefon", post: "Post", visit: "Besuch", messenger: "Messenger" };
const BASIS: Record<string, string> = { consent: "Einwilligung", contract: "Vertrag", legitimate_interest: "Berechtigtes Interesse", inquiry_response: "Antwort auf Anfrage" };
const OBJ: Record<string, string> = { quote: "Angebot", order: "Auftrag", invoice: "Rechnung", payment: "Zahlung", order_costs: "Auftragskosten" };

export default async function OpportunityPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requireCompany();
  const supabase = await createClient();
  const { data: o } = await supabase.from("opportunities").select("*, contacts(id, display_name, lifecycle_state)").eq("id", id).maybeSingle();
  if (!o) notFound();
  const contact = o.contacts as unknown as { id: string; display_name: string; lifecycle_state: string } | null;
  const [{ data: acts }, { data: refs }, { data: perms }] = await Promise.all([
    supabase.from("contact_activities").select("*").eq("opportunity_id", id).order("occurred_at", { ascending: false }),
    supabase.from("commercial_references").select("*").eq("opportunity_id", id).order("occurred_at", { ascending: false }),
    contact ? supabase.from("contact_permissions").select("*").eq("contact_id", contact.id).order("recorded_at", { ascending: false }) : Promise.resolve({ data: [] }),
  ]);
  const can = ctx.permissions.has("lead.write");
  const isAdmin = ctx.permissions.has("company.admin");
  const path = `/app/sales/${id}`;
  return (
    <>
      <PageHeader title={o.title} sub={<span className="flex items-center gap-2"><Badge tone={o.stage === "won" ? "ok" : o.stage === "lost" ? "err" : "info"}>{OPP_STAGE[o.stage]}</Badge>{o.test_data && <Badge tone="warn">Testvorgang</Badge>}{contact?.display_name}</span>}
        actions={<Link href="/app/sales" className="text-info underline">Zur Übersicht</Link>} />
      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Vorgang">
          <dl className="grid grid-cols-[150px_1fr] gap-y-1.5 text-[14px]">
            <dt className="text-muted">Wert</dt><dd className="tabular">{o.expected_value_micros != null ? `${eur(o.expected_value_micros)} (aus Kaufmännischem OS)` : "noch kein Angebot"}</dd>
            <dt className="text-muted">Lead</dt><dd>{o.lead_id ? <Link className="text-info underline" href={`/app/leads/${o.lead_id}`}>öffnen</Link> : "–"}</dd>
            <dt className="text-muted">Kampagne</dt><dd>{o.campaign_id ? <Link className="text-info underline" href={`/app/campaigns/${o.campaign_id}`}>öffnen</Link> : "–"}</dd>
            {o.outcome_reason && <><dt className="text-muted">Grund</dt><dd>{o.outcome_reason}</dd></>}
          </dl>
          {can && !["won", "lost"].includes(o.stage) && (
            <form action={updateOpportunity} className="mt-4 grid gap-2 md:grid-cols-3">
              <input type="hidden" name="id" value={o.id} />
              <Field label="Phase"><select name="stage" defaultValue={o.stage} className={inputClass}>{["open", "qualified", "quote_requested"].map((s) => <option key={s} value={s}>{OPP_STAGE[s]}</option>)}</select></Field>
              <Field label="Nächster Schritt"><input name="next_step" defaultValue={o.next_step ?? ""} className={inputClass} /></Field>
              <Field label="Fällig"><input name="next_step_due" type="date" defaultValue={o.next_step_due ?? ""} className={inputClass} /></Field>
              <div className="md:col-span-3"><Button type="submit" variant="secondary">Speichern</Button></div>
            </form>
          )}
          {can && ["open", "qualified"].includes(o.stage) && (
            <form action={requestQuote} className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
              <input type="hidden" name="id" value={o.id} />
              <input name="note" placeholder="Hinweis für die Kalkulation" className="flex-1 rounded-lg border border-line px-2 py-1.5 text-[14px]" />
              <Button type="submit">Angebot beim Kaufmännischen OS anfordern</Button>
            </form>
          )}
        </Card>
        <Card title="Kaufmännische Belege (aus dem Kaufmännischen OS)">
          {refs?.length ? (
            <Table head={["Beleg", "Betrag", "Status", "Zeit"]}>
              {refs.map((r) => <tr key={r.id}><td className={td}>{OBJ[r.object_type] ?? r.object_type} {r.external_id}{r.test_data && <> <Badge>Test</Badge></>}</td><td className={`${td} tabular`}>{r.amount_micros != null ? eur(r.amount_micros) : "–"}</td><td className={td}>{r.status ?? "–"}</td><td className={`${td} tabular`}>{dt(r.occurred_at)}</td></tr>)}
            </Table>
          ) : <p className="text-[14px] text-muted">Noch keine Belege. Umsatz und Aufträge werden nie im Marketing-System erfasst, sondern nur aus dem Kaufmännischen OS übernommen.</p>}
          {o.test_data && can && (
            <div className="mt-4 border-t border-line pt-4">
              <Notice tone="warn">Testadapter: simuliert Antworten des Kaufmännischen OS mit testData=true. Wirkt nur auf Testvorgänge.</Notice>
              <form action={simulateCommercial} className="mt-2 flex flex-wrap gap-2">
                <input type="hidden" name="id" value={o.id} />
                <select name="type" className="rounded-lg border border-line px-2 py-1.5 text-[14px]">
                  {["quote.created", "order.won", "order.lost", "invoice.issued", "payment.received", "order.costs.updated"].map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
                <input name="amount" inputMode="decimal" placeholder="Betrag EUR" className="w-32 rounded-lg border border-line px-2 py-1.5 text-[14px]" />
                <Button type="submit" variant="secondary">Test-Event senden</Button>
              </form>
            </div>
          )}
        </Card>
        <Card title="Aktivitäten und Wiedervorlagen">
          {can && (
            <form action={addActivity} className="mb-4 grid gap-2 md:grid-cols-3">
              <input type="hidden" name="opportunity_id" value={o.id} /><input type="hidden" name="contact_id" value={contact?.id ?? ""} /><input type="hidden" name="back" value={path} />
              <select name="kind" className={inputClass}>{Object.entries(ACT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
              <select name="direction" className={inputClass}><option value="internal">intern</option><option value="outbound">ausgehend</option><option value="inbound">eingehend</option></select>
              <input name="due_at" type="datetime-local" className={inputClass} title="Wiedervorlage (optional)" />
              <textarea name="summary" required rows={2} maxLength={4000} placeholder="Was wurde besprochen / was ist zu tun?" className={`${inputClass} md:col-span-3`} />
              <div className="md:col-span-3"><Button type="submit" variant="secondary">Eintragen</Button></div>
            </form>
          )}
          <ul className="space-y-2 text-[14px]">
            {(acts ?? []).map((a) => (
              <li key={a.id} className="rounded-lg border border-line p-2">
                <div className="flex justify-between text-[12.5px] text-muted"><span>{ACT[a.kind]} · {a.direction}</span><span>{dt(a.occurred_at)}</span></div>
                <div className="whitespace-pre-wrap">{a.summary}</div>
                {a.due_at && <div className="mt-1 text-[12.5px]">Wiedervorlage {dt(a.due_at)} {a.done_at ? <Badge tone="ok">erledigt</Badge> : can && (
                  <form action={completeActivity} className="inline"><input type="hidden" name="id" value={a.id} /><input type="hidden" name="back" value={path} /><button className="text-info underline">erledigt</button></form>)}</div>}
              </li>
            ))}
          </ul>
        </Card>
        {contact && (
          <Card title="Kontakt, Einwilligungen, Datenschutz">
            <Table head={["Kanal", "Grundlage", "Erteilt", "Beleg", "Zeit"]}>
              {(perms ?? []).map((p) => <tr key={p.id}><td className={td}>{CH[p.channel]}</td><td className={td}>{BASIS[p.basis]}</td><td className={td}>{p.granted ? <Badge tone="ok">ja</Badge> : <Badge tone="err">Widerspruch</Badge>}</td><td className={td}>{p.evidence}</td><td className={`${td} tabular`}>{dt(p.recorded_at)}</td></tr>)}
            </Table>
            {can && (
              <form action={recordPermission} className="mt-3 grid gap-2 md:grid-cols-4">
                <input type="hidden" name="contact_id" value={contact.id} /><input type="hidden" name="back" value={path} />
                <select name="channel" className={inputClass}>{Object.entries(CH).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
                <select name="basis" className={inputClass}>{Object.entries(BASIS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
                <select name="granted" className={inputClass}><option value="yes">erteilt</option><option value="no">Widerspruch</option></select>
                <input name="evidence" required placeholder="Beleg (z. B. Formular 12.12.)" className={inputClass} />
                <div className="md:col-span-4"><Button type="submit" variant="secondary">Protokollieren</Button></div>
              </form>
            )}
            {isAdmin && <p className="mt-3 text-[13.5px]"><a href={`/api/privacy/contact/${contact.id}`} className="text-info underline">Auskunft nach Art. 15 DSGVO herunterladen (JSON)</a></p>}
            {isAdmin && contact.lifecycle_state !== "deleted" && (
              <details className="mt-4 border-t border-line pt-3">
                <summary className="cursor-pointer text-[13.5px] text-err">Löschanfrage umsetzen (Art. 17 DSGVO)</summary>
                <p className="mt-2 text-[13.5px] text-muted">Anonymisiert Kontakt und Leadangaben, setzt eine Sperre gegen erneute Ansprache und protokolliert den Vorgang. Nicht umkehrbar.</p>
                <form action={eraseContact} className="mt-2 flex flex-wrap gap-2">
                  <input type="hidden" name="contact_id" value={contact.id} /><input type="hidden" name="back" value={path} />
                  <input name="reason" placeholder="Grund / Eingang der Anfrage" className="rounded-lg border border-line px-2 py-1.5 text-[14px]" />
                  <input name="confirm" placeholder="LÖSCHEN eingeben" className="rounded-lg border border-line px-2 py-1.5 text-[14px]" />
                  <Button type="submit" variant="danger">Endgültig anonymisieren</Button>
                </form>
              </details>
            )}
          </Card>
        )}
      </div>
    </>
  );
}
