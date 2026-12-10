import { requireCompany } from "@/lib/context";
import { createClient } from "@/lib/supabase/server";
import { Badge, Card, Empty, PageHeader, Table, td } from "@/components/ui";
import { MediaUpload } from "@/components/media-upload";
import { d } from "@/lib/format";
import { setMediaApproval } from "../os-actions";

export const metadata = { title: "Medienbibliothek" };

const APPROVAL: Record<string, [string, "ok" | "warn" | "err"]> = { unreviewed: ["Rechte ungeprüft", "warn"], approved: ["freigegeben", "ok"], rejected: ["gesperrt", "err"] };
const size = (b: number) => (b > 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.ceil(b / 1e3)} KB`);

export default async function Media({ searchParams }: { searchParams: Promise<{ tag?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireCompany();
  const supabase = await createClient();
  let q = supabase.from("media_files").select("id, storage_path, file_name, mime_type, size_bytes, origin, provider, rights, approval_state, tags, created_at, campaign_id")
    .eq("company_id", ctx.company.id).order("created_at", { ascending: false }).limit(100);
  if (sp.tag) q = q.contains("tags", [sp.tag]);
  const [{ data }, { data: campaigns }] = await Promise.all([q, supabase.from("campaigns").select("id, name").eq("company_id", ctx.company.id)]);
  const files = data ?? [];
  const signed = files.length
    ? (await supabase.storage.from("media").createSignedUrls(files.map((f) => f.storage_path), 600)).data ?? []
    : [];
  const url = new Map(signed.map((s) => [s.path, s.signedUrl]));
  const can = ctx.permissions.has("content.write");
  const canApprove = ctx.permissions.has("approval.decide");
  return (
    <>
      <PageHeader title="Medienbibliothek" sub={`${ctx.company.name} – Bilder, Videos, Logos und Dokumente mit Herkunft, Rechten und Freigabestatus (privater Speicher, Links 10 Minuten gültig).`} />
      {can && (
        <Card title="Datei hochladen" className="mb-5">
          <MediaUpload companyId={ctx.company.id} campaigns={campaigns ?? []} />
        </Card>
      )}
      <Card>
        {files.length ? (
          <Table head={["Vorschau", "Datei", "Herkunft / Rechte", "Status", ""]}>
            {files.map((f) => {
              const r = f.rights as { owner?: string; license?: string; note?: string };
              const u = url.get(f.storage_path);
              return (
                <tr key={f.id}>
                  <td className={td}>{u && f.mime_type.startsWith("image/") ? <img src={u} alt={f.file_name} className="h-16 w-24 rounded object-cover" /> : <span className="text-[12px] text-muted">{f.mime_type}</span>}</td>
                  <td className={td}>{u ? <a href={u} target="_blank" rel="noopener noreferrer" className="text-info underline">{f.file_name}</a> : f.file_name}<div className="text-[12.5px] text-muted">{size(f.size_bytes)} · {d(f.created_at)}{(f.tags as string[]).length ? ` · ${(f.tags as string[]).join(", ")}` : ""}</div></td>
                  <td className={`${td} text-[13.5px]`}>{f.origin}{f.provider ? ` (${f.provider})` : ""}<div className="text-muted">{[r.owner, r.license, r.note].filter(Boolean).join(" · ") || "keine Rechteangaben"}</div></td>
                  <td className={td}><Badge tone={APPROVAL[f.approval_state][1]}>{APPROVAL[f.approval_state][0]}</Badge></td>
                  <td className={td}>{canApprove && (
                    <form action={setMediaApproval} className="flex gap-1"><input type="hidden" name="id" value={f.id} />
                      {f.approval_state !== "approved" && <button name="state" value="approved" className="text-[13px] text-info underline">freigeben</button>}
                      {f.approval_state !== "rejected" && <button name="state" value="rejected" className="text-[13px] text-err underline">sperren</button>}
                    </form>)}</td>
                </tr>
              );
            })}
          </Table>
        ) : <Empty title="Keine Medien">Laden Sie Fotos von Referenzanlagen, Logos oder Videos hoch.</Empty>}
      </Card>
    </>
  );
}
