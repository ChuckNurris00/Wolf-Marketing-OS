import Link from "next/link";
import { notFound } from "next/navigation";
import { requireCompany } from "@/lib/context";
import { createClient } from "@/lib/supabase/server";
import { Badge, Button, Card, Field, LinkButton, Notice, PageHeader, Table, inputClass, td } from "@/components/ui";
import { LEAD_STATUS, OUTCOME, PRIORITY, PV_OPTIONS, ROOF_OPTIONS, TIMEFRAME_OPTIONS, dt } from "@/lib/format";
import { updateLead, rescoreLead } from "../../actions";

const LABEL: Record<string, string> = { postal_code: "PLZ", pv_consultation: "Beratungswunsch", flat_roof: "Flachdach", timeframe: "Zeitraum" };

export default async function LeadDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ reveal?: string }> }) {
  const { id } = await params;
  const { reveal } = await searchParams;
  const ctx = await requireCompany();
  const supabase = await createClient();
  const { data: l } = await supabase.from("leads").select("*, contacts(display_name, postal_code, marketing_opt_in, is_test)").eq("id", id).maybeSingle();
  if (!l || l.company_id !== ctx.company.id) notFound();
  const [{ data: scores }, { data: members }, { data: campaign }] = await Promise.all([
    supabase.from("lead_scores").select("*").eq("lead_id", id).order("created_at", { ascending: false }),
    supabase.from("users").select("id, display_name"),
    l.campaign_id ? supabase.from("campaigns").select("id, name").eq("id", l.campaign_id).single() : Promise.resolve({ data: null }),
  ]);
  let contact: { email?: string; phone?: string } | null = null;
  if (reveal === "1") {
    const { data } = await supabase.rpc("lead_contact", { p_lead: id });
    contact = data;
  }
  const s = scores?.[0];
  const req = l.request as Record<string, string>;
  const c = l.contacts as { display_name: string; postal_code: string | null; marketing_opt_in: boolean; is_test: boolean };
  const canWrite = ctx.permissions.has("lead.write");
  const salesOff = ["outbound.send", "auto.followup"].every((k) => !ctx.features[k]?.enabled);

  return (
    <>
      <PageHeader title={c.display_name} sub={<>Eingang {dt(l.created_at)} · {campaign ? <Link className="text-info underline" href={`/app/campaigns/${campaign.id}`}>{campaign.name}</Link> : "ohne Kampagne"}</>}
        actions={<>{l.is_test && <Badge>Testanfrage</Badge>}<Badge tone={l.priority === "hoch" ? "ok" : l.priority === "daten_ergaenzen" ? "warn" : "neutral"}>Priorität: {PRIORITY[l.priority]}</Badge></>} />
      {salesOff && <Notice tone="info">Die Kontaktaufnahme erfolgt persönlich durch Mitarbeiter. Automatischer Versand, Follow-ups und Angebotsabwicklung sind für diese Firma gesperrt.</Notice>}
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card title="Anfrage">
          <dl className="grid grid-cols-[10rem_1fr] gap-y-1.5 text-[14px]">
            <dt className="text-muted">PLZ</dt><dd>{c.postal_code ?? "–"}</dd>
            <dt className="text-muted">Beratungswunsch</dt><dd>{PV_OPTIONS.find(([v]) => v === req.pv_consultation)?.[1] ?? "keine Angabe"}</dd>
            <dt className="text-muted">Flachdach (Selbstauskunft)</dt><dd>{req.flat_roof === "ja" ? "Ja" : req.flat_roof === "nein" ? "Nein" : "keine Angabe"}</dd>
            <dt className="text-muted">Eigentümer</dt><dd>{req.owner === "ja" ? "Ja" : req.owner === "nein" ? "Nein" : "keine Angabe"}</dd>
            <dt className="text-muted">Zeitraum</dt><dd>{TIMEFRAME_OPTIONS.find(([v]) => v && v === req.timeframe)?.[1] ?? "keine Angabe"}</dd>
            <dt className="text-muted">Nachricht</dt><dd className="whitespace-pre-line">{req.message ?? "–"}</dd>
            <dt className="text-muted">Marketing-Einwilligung</dt><dd>{c.marketing_opt_in ? "Ja (optional erteilt)" : "Nein"}</dd>
          </dl>
          <div className="mt-4 border-t border-line pt-3">
            {contact ? (
              <div className="text-[14px]"><div>E-Mail: <a className="text-info underline" href={`mailto:${contact.email}`}>{contact.email}</a></div>
                <div>Telefon: {contact.phone ? <a className="text-info underline" href={`tel:${contact.phone}`}>{contact.phone}</a> : "–"}</div>
                <p className="mt-1 text-[12px] text-muted">Der Abruf wurde im Audit-Protokoll vermerkt.</p></div>
            ) : <LinkButton href={`/app/leads/${id}?reveal=1`}>Kontaktdaten anzeigen</LinkButton>}
          </div>
        </Card>
        <Card title="Bewertung" actions={s && <span className="text-[12.5px] text-muted">Regel {s.scoring_version}</span>}>
          {s ? (
            <>
              <div className="mb-3 flex gap-6">
                <div><div className="text-[13px] text-muted">Score</div><div className="tabular text-2xl font-semibold">{s.score ?? "–"}</div></div>
                <div><div className="text-[13px] text-muted">Datenabdeckung</div><div className="tabular text-2xl font-semibold">{Math.round(Number(s.coverage) * 100)} %</div></div>
                <div><div className="text-[13px] text-muted">Einstufung</div><div className="mt-1"><Badge tone={s.priority === "hoch" ? "ok" : s.priority === "daten_ergaenzen" ? "warn" : "neutral"}>{PRIORITY[s.priority]}</Badge></div></div>
              </div>
              <ul className="space-y-1 text-[14px]">
                {(s.reasons as { text: string; points: number }[]).map((r, i) => <li key={i} className="flex justify-between gap-3"><span>{r.text}</span><span className="tabular text-muted">+{r.points}</span></li>)}
              </ul>
              {(s.missing_fields as string[]).length > 0 && <p className="mt-2 text-[13px] text-warn">Fehlende Angaben (nicht negativ gewertet): {(s.missing_fields as string[]).map((f) => LABEL[f] ?? f).join(", ")}</p>}
              <p className="mt-2 text-[12px] text-muted">Die Bewertung ist ein Vorschlag zur Priorisierung. Eine Selbstauskunft ersetzt keine technische Prüfung.</p>
            </>
          ) : <p className="text-muted">Keine Bewertung vorhanden.</p>}
          {canWrite && ctx.features["lead.classify"]?.enabled && (
            <form action={rescoreLead} className="mt-4 grid grid-cols-2 gap-3 border-t border-line pt-3">
              <input type="hidden" name="id" value={id} />
              <Field label="PLZ"><input name="postal_code" defaultValue={req.postal_code} className={inputClass} /></Field>
              <Field label="Beratungswunsch"><select name="pv_consultation" defaultValue={req.pv_consultation ?? ""} className={inputClass}><option value="">–</option>{PV_OPTIONS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></Field>
              <Field label="Flachdach"><select name="flat_roof" defaultValue={req.flat_roof ?? ""} className={inputClass}>{ROOF_OPTIONS.map(([v, t]) => <option key={t} value={v}>{t}</option>)}</select></Field>
              <Field label="Zeitraum"><select name="timeframe" defaultValue={req.timeframe ?? ""} className={inputClass}>{TIMEFRAME_OPTIONS.map(([v, t]) => <option key={t} value={v}>{t}</option>)}</select></Field>
              <div className="col-span-2"><Button type="submit" variant="secondary">Angaben ergänzen & neu bewerten</Button></div>
            </form>
          )}
        </Card>
        <Card title="Bearbeitung">
          <form action={updateLead} className="space-y-3">
            <input type="hidden" name="id" value={id} />
            <fieldset disabled={!canWrite} className="space-y-3">
              <Field label="Status"><select name="status" defaultValue={l.status} className={inputClass}>{Object.entries(LEAD_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
              <Field label="Zuständig"><select name="assigned_user_id" defaultValue={l.assigned_user_id ?? ""} className={inputClass}><option value="">– offen –</option>{members?.map((m) => <option key={m.id} value={m.id}>{m.display_name}</option>)}</select></Field>
              <Field label="Ergebnis" hint="Nur bestätigte Ergebnisse eintragen; Umsatz kommt später aus dem kaufmännischen OS.">
                <select name="outcome" defaultValue={l.outcome ?? ""} className={inputClass}><option value="">– noch keins –</option>{Object.entries(OUTCOME).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
              <Field label="Notizen"><textarea name="notes" defaultValue={l.notes ?? ""} rows={3} className={inputClass} /></Field>
              {canWrite && <Button type="submit">Speichern</Button>}
            </fieldset>
          </form>
        </Card>
        <Card title="Bewertungsverlauf">
          <Table head={["Zeit", "Score", "Abdeckung", "Einstufung", "Durch"]}>
            {(scores ?? []).map((x) => (
              <tr key={x.id}><td className={`${td} tabular`}>{dt(x.created_at)}</td><td className={`${td} tabular`}>{x.score ?? "–"}</td>
                <td className={`${td} tabular`}>{Math.round(Number(x.coverage) * 100)} %</td><td className={td}>{PRIORITY[x.priority]}</td>
                <td className={td}>{x.reviewed_by ? members?.find((m) => m.id === x.reviewed_by)?.display_name : "automatisch"}</td></tr>
            ))}
          </Table>
        </Card>
      </div>
    </>
  );
}
