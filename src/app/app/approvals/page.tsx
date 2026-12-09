import Link from "next/link";
import { requireCompany } from "@/lib/context";
import { createClient } from "@/lib/supabase/server";
import { Badge, Card, Empty, Field, PageHeader, Table, inputClass, td, buttonClass } from "@/components/ui";
import { APPROVAL_STATE, dt } from "@/lib/format";
import { decideApproval } from "../actions";

export const metadata = { title: "Freigaben" };

export default async function Approvals() {
  const ctx = await requireCompany();
  const supabase = await createClient();
  const { data: rows } = await supabase.from("approvals").select("*").eq("company_id", ctx.company.id).order("created_at", { ascending: false }).limit(100);
  const vIds = [...new Set((rows ?? []).map((r) => r.content_version_id).filter(Boolean))] as string[];
  const { data: versions } = vIds.length ? await supabase.from("content_versions").select("id, version, asset_id, origin").in("id", vIds) : { data: [] as { id: string; version: number; asset_id: string; origin: string }[] };
  const aIds = [...new Set((versions ?? []).map((v) => v.asset_id))];
  const { data: assets } = aIds.length ? await supabase.from("content_assets").select("id, name, kind, active_version_id").in("id", aIds) : { data: [] as { id: string; name: string; kind: string; active_version_id: string }[] };
  const { data: users } = await supabase.from("users").select("id, display_name");
  const name = (id?: string | null) => users?.find((u) => u.id === id)?.display_name ?? "–";
  const pending = (rows ?? []).filter((r) => r.state === "pending");
  const done = (rows ?? []).filter((r) => r.state !== "pending");
  const canDecide = ctx.permissions.has("approval.decide");
  const info = (r: { content_version_id: string | null }) => {
    const v = versions?.find((x) => x.id === r.content_version_id);
    const a = assets?.find((x) => x.id === v?.asset_id);
    return { v, a };
  };
  return (
    <>
      <PageHeader title="Freigaben" sub="Jede Freigabe gilt genau für eine Version, ein Ziel und eine Policy-Version." />
      <Card title={`Offen (${pending.length})`} className="mb-5">
        {pending.length ? (
          <div className="space-y-4">
            {pending.map((r) => {
              const { v, a } = info(r);
              return (
                <div key={r.id} className="rounded-lg border border-line p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="font-medium">{r.action_type === "landingpage.publish" ? "Landingpage veröffentlichen" : "Flyer zum Druck freigeben"}: <Link className="text-info underline" href={`/app/content/${a?.id}`}>{a?.name} v{v?.version}</Link></div>
                      <div className="text-[13px] text-muted">Ziel {r.target_account} · beantragt von {name(r.requester_id)} am {dt(r.created_at)} · läuft ab {dt(r.expires_at)}</div>
                      <div className="text-[12px] text-muted">Digest {r.payload_digest.slice(0, 16)}… · {v?.origin === "ai" ? "KI-Entwurf" : "Mitarbeiter"}</div>
                    </div>
                    <div className="flex gap-2">
                      {a?.kind === "landingpage" ? <a className={buttonClass.secondary} target="_blank" href={`/app/content/${a?.id}/preview?v=${v?.id}`}>Vorschau</a>
                        : <a className={buttonClass.secondary} target="_blank" href={`/api/flyer/${v?.id}`}>PDF ansehen</a>}
                    </div>
                  </div>
                  {canDecide ? (
                    <form action={decideApproval} className="mt-3 flex flex-wrap items-end gap-2">
                      <input type="hidden" name="approval_id" value={r.id} /><input type="hidden" name="back" value="/app/approvals" />
                      <div className="min-w-64 flex-1"><Field label="Kommentar"><input name="comment" className={inputClass} /></Field></div>
                      <button name="decision" value="approved" className={buttonClass.primary}>Freigeben</button>
                      <button name="decision" value="rejected" className={buttonClass.danger}>Ablehnen</button>
                    </form>
                  ) : <p className="mt-2 text-[13px] text-muted">Keine Freigabeberechtigung.</p>}
                </div>
              );
            })}
          </div>
        ) : <Empty title="Keine offenen Freigaben" />}
      </Card>
      <Card title="Verlauf">
        {done.length ? (
          <Table head={["Inhalt", "Aktion", "Status", "Entschieden von", "Zeitpunkt"]}>
            {done.map((r) => {
              const { v, a } = info(r);
              return (
                <tr key={r.id}>
                  <td className={td}>{a?.name} v{v?.version}</td>
                  <td className={td}>{r.action_type}</td>
                  <td className={td}><Badge tone={r.state === "approved" || r.state === "consumed" ? "ok" : r.state === "rejected" ? "err" : "neutral"}>{APPROVAL_STATE[r.state]}</Badge>{r.self_approved && <span className="ml-1 text-[12px] text-muted">Selbstfreigabe</span>}</td>
                  <td className={td}>{name(r.decision_by)}</td>
                  <td className={`${td} tabular`}>{dt(r.decided_at ?? r.updated_at)}</td>
                </tr>
              );
            })}
          </Table>
        ) : <Empty title="Noch keine Entscheidungen" />}
      </Card>
    </>
  );
}
