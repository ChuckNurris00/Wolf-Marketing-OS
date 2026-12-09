import Link from "next/link";
import { notFound } from "next/navigation";
import { requireCompany } from "@/lib/context";
import { createClient } from "@/lib/supabase/server";
import { Badge, Button, Card, Field, LinkButton, Notice, PageHeader, Table, inputClass, td, buttonClass } from "@/components/ui";
import { APPROVAL_STATE, ASSET_STATUS, KIND, dt, eur, JOB_STATE } from "@/lib/format";
import type { LandingBody, PrintBody } from "@/lib/content";
import { estimateDraftCostMicros } from "@/lib/ai/pricing";
import { saveVersion, requestApproval, publishLanding, unpublishLanding, restoreVersion, enqueueDraft, decideApproval } from "../../actions";
import { LandingFields, PrintFields } from "./editor-fields";

export default async function ContentEditor({ params }: { params: Promise<{ assetId: string }> }) {
  const { assetId } = await params;
  const ctx = await requireCompany();
  const supabase = await createClient();
  const { data: a } = await supabase.from("content_assets").select("*").eq("id", assetId).maybeSingle();
  if (!a || a.company_id !== ctx.company.id) notFound();
  const [{ data: versions }, { data: lp }, { data: codes }, { data: campaign }, jobsRes] = await Promise.all([
    supabase.from("content_versions").select("id, version, sha256, origin, validation_state, validation_report, created_at, body").eq("asset_id", assetId).order("version", { ascending: false }),
    supabase.from("landing_pages").select("*").eq("asset_id", assetId).maybeSingle(),
    supabase.from("tracking_links").select("public_code, variant_key, status").eq("campaign_id", a.campaign_id),
    supabase.from("campaigns").select("id, name").eq("id", a.campaign_id).single(),
    supabase.rpc("list_jobs", { p_company: ctx.company.id, p_campaign: a.campaign_id }),
  ]);
  const vIds = (versions ?? []).map((v) => v.id);
  const { data: approvals } = vIds.length
    ? await supabase.from("approvals").select("*").in("content_version_id", vIds).order("created_at", { ascending: false })
    : { data: [] as Record<string, never>[] };
  const active = versions?.find((v) => v.id === a.active_version_id) ?? versions?.[0];
  if (!active) notFound();
  const report = (active.validation_report ?? []) as string[];
  const pending = (approvals ?? []).find((p) => p.content_version_id === active.id && p.state === "pending");
  const approved = (approvals ?? []).find((p) => p.content_version_id === active.id && (p.state === "approved" || p.state === "consumed"));
  const can = (p: string) => ctx.permissions.has(p);
  const action = a.kind === "landingpage" ? "landingpage.publish" : "print.release";
  const jobs = ((jobsRes.data ?? []) as { id: string; kind: string; state: string; error: { message?: string } | null; created_at: string }[]).slice(0, 3);
  const live = lp?.status === "published";
  const liveIsActive = live && lp?.published_version_id === active.id;

  return (
    <>
      <PageHeader title={a.name}
        sub={<>{KIND[a.kind]} · Kampagne <Link className="text-info underline" href={`/app/campaigns/${a.campaign_id}/content`}>{campaign?.name}</Link></>}
        actions={<>
          <Badge tone={a.status === "published" || a.status === "approved" ? "ok" : a.status === "review" ? "warn" : "neutral"}>{ASSET_STATUS[a.status]}</Badge>
          {a.kind === "landingpage" && <a className={buttonClass.secondary} href={`/app/content/${assetId}/preview?v=${active.id}`} target="_blank">Vorschau öffnen</a>}
          {a.kind === "print" && <a className={buttonClass.secondary} href={`/api/flyer/${active.id}`} target="_blank">PDF (v{active.version})</a>}
          {live && <a className={buttonClass.secondary} href={`/l/${lp!.slug}`} target="_blank">Live-Seite</a>}
        </>} />

      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-5">
          <Card title={`Bearbeiten – aktuelle Version v${active.version}`}>
            <form action={saveVersion}>
              <input type="hidden" name="asset_id" value={assetId} /><input type="hidden" name="kind" value={a.kind} />
              <fieldset disabled={!can("content.write")}>
                {a.kind === "landingpage" ? <LandingFields b={active.body as LandingBody} /> : <PrintFields b={active.body as PrintBody} codes={codes ?? []} />}
                {can("content.write") && <div className="mt-5 flex items-center gap-3"><Button type="submit">Als neue Version speichern</Button>
                  <span className="text-[13px] text-muted">Jede Änderung erzeugt eine neue, unveränderliche Version und erfordert eine neue Freigabe.</span></div>}
              </fieldset>
            </form>
          </Card>
        </div>

        <div className="space-y-5">
          <Card title="Prüfung & Freigabe">
            {report.length ? (
              <div className="mb-4 space-y-1">
                {report.map((r, i) => <div key={i} className="rounded-lg bg-warn-soft px-3 py-1.5 text-[13.5px] text-warn">{r}</div>)}
              </div>
            ) : <div className="mb-4"><Badge tone="ok">Automatische Prüfung bestanden</Badge>
              <p className="mt-2 text-[12.5px] text-muted">Prüft Pflichtangaben, Platzhalter und unzulässige Garantie-Aussagen. Ersetzt keine rechtliche Prüfung.</p></div>}
            <div className="text-[12.5px] text-muted">SHA-256 der Version: <code className="break-all">{active.sha256}</code></div>
            <div className="mt-4 space-y-3">
              {pending ? (
                <>
                  <Notice tone="warn">Freigabe beantragt am {dt(pending.created_at)} für {pending.target_account}</Notice>
                  {can("approval.decide") && (
                    <form action={decideApproval} className="space-y-2">
                      <input type="hidden" name="approval_id" value={pending.id} /><input type="hidden" name="back" value={`/app/content/${assetId}`} />
                      <Field label="Kommentar (optional)"><input name="comment" className={inputClass} /></Field>
                      <div className="flex gap-2">
                        <button name="decision" value="approved" className={buttonClass.primary}>Freigeben</button>
                        <button name="decision" value="rejected" className={buttonClass.danger}>Ablehnen</button>
                      </div>
                    </form>
                  )}
                </>
              ) : approved ? (
                <Notice tone="ok">Version v{active.version} ist freigegeben ({APPROVAL_STATE[approved.state]}){approved.self_approved ? " – Selbstfreigabe protokolliert" : ""}.</Notice>
              ) : can("content.write") && report.length === 0 ? (
                <form action={requestApproval}>
                  <input type="hidden" name="asset_id" value={assetId} /><input type="hidden" name="version_id" value={active.id} />
                  <input type="hidden" name="action_type" value={action} />
                  <Button type="submit">{a.kind === "landingpage" ? "Veröffentlichung beantragen" : "Druckfreigabe beantragen"}</Button>
                </form>
              ) : null}

              {a.kind === "landingpage" && lp && can("publish.execute") && (
                <div className="flex flex-wrap gap-2 border-t border-line pt-3">
                  {approved && !liveIsActive && (
                    <form action={publishLanding}>
                      <input type="hidden" name="landing_page_id" value={lp.id} /><input type="hidden" name="back" value={`/app/content/${assetId}`} />
                      <Button type="submit">v{active.version} veröffentlichen</Button>
                    </form>
                  )}
                  {live && (
                    <form action={unpublishLanding}>
                      <input type="hidden" name="landing_page_id" value={lp.id} /><input type="hidden" name="back" value={`/app/content/${assetId}`} />
                      <Button type="submit" variant="danger">Offline nehmen</Button>
                    </form>
                  )}
                </div>
              )}
              {a.kind === "landingpage" && lp && (
                <p className="text-[13px] text-muted">Adresse: <code>/l/{lp.slug}</code> · {live ? `online seit ${dt(lp.published_at)}${liveIsActive ? "" : " (ältere Version ist live)"}` : "nicht veröffentlicht"}</p>
              )}
              {a.kind === "print" && approved && (
                <Notice tone="info">Druck-PDF ohne Wasserzeichen verfügbar. Bestellung bei der Druckerei erfolgt manuell; Kosten danach unter Controlling erfassen.</Notice>
              )}
            </div>
          </Card>

          {ctx.features["ai.assist"]?.enabled && can("content.write") && (
            <Card title="KI-Textentwurf">
              <form action={enqueueDraft} className="space-y-3">
                <input type="hidden" name="asset_id" value={assetId} /><input type="hidden" name="campaign_id" value={a.campaign_id} />
                <input type="hidden" name="kind" value={a.kind} />
                <Field label="Wunsch (optional)"><textarea name="instructions" rows={2} className={inputClass} placeholder="z. B. kürzer, persönlicher, Fokus auf Beratung vor Ort" /></Field>
                <Button type="submit" variant="secondary">Entwurf beauftragen (max. ca. {eur(estimateDraftCostMicros())})</Button>
                <p className="text-[12.5px] text-muted">Erzeugt eine neue Version zur Prüfung. Rechtsangaben, QR-Code und Farben bleiben unverändert. Benötigt ein aktives KI-Budget.</p>
              </form>
              {jobs.length > 0 && (
                <ul className="mt-3 space-y-1 text-[13px]">
                  {jobs.map((j) => <li key={j.id} className="flex justify-between gap-2"><span>{dt(j.created_at)}</span>
                    <span><Badge tone={j.state === "succeeded" ? "ok" : ["failed", "blocked", "dead_letter"].includes(j.state) ? "err" : "info"}>{JOB_STATE[j.state]}</Badge></span></li>)}
                </ul>
              )}
              {jobs.some((j) => j.state === "blocked") && <p className="mt-2 text-[12.5px] text-err">{jobs.find((j) => j.state === "blocked")?.error?.message}</p>}
            </Card>
          )}
        </div>
      </div>

      <Card title="Versionen" className="mt-5">
        <Table head={["Version", "Herkunft", "Prüfung", "Erstellt", ""]}>
          {versions!.map((v) => (
            <tr key={v.id}>
              <td className={`${td} tabular`}>v{v.version}{v.id === a.active_version_id && <> <Badge tone="info">aktuell</Badge></>}{lp?.published_version_id === v.id && <> <Badge tone="ok">live</Badge></>}</td>
              <td className={td}>{v.origin === "ai" ? "KI-Entwurf" : v.origin === "template" ? "Vorlage" : "Mitarbeiter"}</td>
              <td className={td}>{v.validation_state === "passed" ? "bestanden" : `${(v.validation_report as string[]).length} offen`}</td>
              <td className={`${td} tabular`}>{dt(v.created_at)}</td>
              <td className={td}>
                <div className="flex gap-2">
                  {a.kind === "landingpage" ? <Link className="text-info underline" target="_blank" href={`/app/content/${assetId}/preview?v=${v.id}`}>Ansehen</Link>
                    : <a className="text-info underline" target="_blank" href={`/api/flyer/${v.id}`}>PDF</a>}
                  {v.id !== a.active_version_id && can("content.write") && (
                    <form action={restoreVersion}><input type="hidden" name="asset_id" value={assetId} /><input type="hidden" name="version_id" value={v.id} />
                      <button className="text-info underline">Wiederherstellen</button></form>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </Table>
      </Card>

      {!!approvals?.length && (
        <Card title="Freigabeverlauf" className="mt-5">
          <Table head={["Version", "Aktion", "Status", "Entscheidung", "Kommentar"]}>
            {approvals.map((p) => (
              <tr key={p.id}>
                <td className={`${td} tabular`}>v{versions!.find((v) => v.id === p.content_version_id)?.version}</td>
                <td className={td}>{p.action_type}</td>
                <td className={td}><Badge>{APPROVAL_STATE[p.state]}</Badge></td>
                <td className={`${td} tabular`}>{dt(p.decided_at)}{p.self_approved ? " (Selbstfreigabe)" : ""}</td>
                <td className={td}>{p.decision_comment ?? "–"}</td>
              </tr>
            ))}
          </Table>
        </Card>
      )}
      <div className="mt-5"><LinkButton href={`/app/campaigns/${a.campaign_id}/content`}>Zurück zur Kampagne</LinkButton></div>
    </>
  );
}
