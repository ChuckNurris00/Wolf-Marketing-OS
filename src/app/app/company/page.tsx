import Link from "next/link";
import { requireCompany } from "@/lib/context";
import { createClient } from "@/lib/supabase/server";
import { Badge, Button, Card, Empty, Field, Notice, PageHeader, inputClass, LinkButton } from "@/components/ui";
import { FACT_STATUS, KNOWLEDGE_CATEGORY, d, factTone } from "@/lib/format";
import { addKnowledge, confirmKnowledge, reviseKnowledge } from "../os-actions";

export const metadata = { title: "Unternehmen" };

type Item = { id: string; lineage_id: string; version: number; category: string; title: string; body: string; fact_status: string; source_kind: string; source_ref: string | null; valid_until: string | null; confirmed_at: string | null; created_at: string; created_by_task: string | null };

export default async function CompanyPage({ searchParams }: { searchParams: Promise<{ c?: string; q?: string; h?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireCompany();
  const supabase = await createClient();
  let q = supabase.from("knowledge_items").select("id, lineage_id, version, category, title, body, fact_status, source_kind, source_ref, valid_until, confirmed_at, created_at, created_by_task")
    .eq("company_id", ctx.company.id).eq("is_current", true).order("category").order("title").limit(300);
  if (sp.c) q = q.eq("category", sp.c);
  if (sp.q) q = q.textSearch("tsv", sp.q, { type: "websearch", config: "german" });
  const [{ data }, { data: history }] = await Promise.all([
    q,
    sp.h ? supabase.from("knowledge_items").select("id, version, title, body, fact_status, created_at").eq("lineage_id", sp.h).order("version", { ascending: false }) : Promise.resolve({ data: null }),
  ]);
  const items = (data ?? []) as Item[];
  const can = ctx.permissions.has("knowledge.write");
  const assumptions = items.filter((i) => i.fact_status === "ai_assumption").length;
  return (
    <>
      <PageHeader title="Unternehmen" sub={`${ctx.company.name} – Unternehmensgedächtnis mit Herkunft und Versionen. KI-Annahmen gelten erst nach Bestätigung als Fakt.`}
        actions={<><LinkButton href="/app/settings">Profil & Rechtliches</LinkButton><LinkButton href={`/api/export/${ctx.company.id}`}>Datenexport (JSON)</LinkButton></>} />
      {assumptions > 0 && <Notice tone="warn">{assumptions} KI-Annahme(n) warten auf Prüfung. Bestätigen oder korrigieren Sie sie, bevor Agenten sie als Fakten nutzen.</Notice>}
      <form className="my-4 flex flex-wrap gap-2">
        <select name="c" defaultValue={sp.c ?? ""} className="rounded-lg border border-line px-2 py-1.5 text-[14px]">
          <option value="">Alle Kategorien</option>{Object.entries(KNOWLEDGE_CATEGORY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <input name="q" defaultValue={sp.q ?? ""} placeholder="Suche im Gedächtnis" className="rounded-lg border border-line px-2 py-1.5 text-[14px]" />
        <button className="rounded-lg border border-line px-3 text-[14px]">Filtern</button>
      </form>
      {history && (
        <Card title="Versionsverlauf" className="mb-5" actions={<Link href="/app/company" className="text-info underline">schließen</Link>}>
          <ol className="space-y-2 text-[14px]">{history.map((h) => <li key={h.id}><strong>v{h.version}</strong> · {FACT_STATUS[h.fact_status]} · {d(h.created_at)} – {h.title}<div className="whitespace-pre-wrap text-muted">{h.body}</div></li>)}</ol>
        </Card>
      )}
      <div className="space-y-3">
        {items.length === 0 && <Empty title="Keine Einträge">Legen Sie Stammdaten, Leistungen, Zielgruppen, Preise oder Entscheidungen an.</Empty>}
        {items.map((i) => (
          <Card key={i.id} title={<span className="flex flex-wrap items-center gap-2">{i.title} <Badge tone={factTone(i.fact_status)}>{FACT_STATUS[i.fact_status]}</Badge> <Badge>{KNOWLEDGE_CATEGORY[i.category]}</Badge></span>}
            actions={<span className="text-[12.5px] text-muted">v{i.version} · {d(i.created_at)} · <Link href={`/app/company?h=${i.lineage_id}`} className="underline">Verlauf</Link></span>}>
            <p className="whitespace-pre-wrap text-[14px]">{i.body}</p>
            <p className="mt-2 text-[12.5px] text-muted">Quelle: {i.source_kind}{i.source_ref ? ` (${i.source_ref})` : ""}{i.created_by_task && <> · <Link href={`/app/tasks/${i.created_by_task}`} className="underline">aus Auftrag</Link></>}{i.valid_until ? ` · gültig bis ${d(i.valid_until)}` : ""}</p>
            {can && (
              <details className="mt-3">
                <summary className="cursor-pointer text-[13.5px] text-info">Bearbeiten (neue Version)</summary>
                <form action={reviseKnowledge} className="mt-2 space-y-2">
                  <input type="hidden" name="id" value={i.id} />
                  <input name="title" defaultValue={i.title} className={inputClass} />
                  <textarea name="body" defaultValue={i.body} rows={4} className={inputClass} />
                  <label className="flex items-center gap-2 text-[13.5px]"><input type="checkbox" name="confirm" /> zugleich als bestätigt markieren</label>
                  <Button type="submit" variant="secondary">Neue Version speichern</Button>
                </form>
              </details>
            )}
            {can && i.fact_status !== "confirmed" && (
              <form action={confirmKnowledge} className="mt-2"><input type="hidden" name="id" value={i.id} /><Button type="submit" variant="secondary">Als Fakt bestätigen</Button></form>
            )}
          </Card>
        ))}
      </div>
      {can && (
        <Card title="Neuer Eintrag" className="mt-5">
          <form action={addKnowledge} className="grid gap-3 md:grid-cols-2">
            <Field label="Kategorie"><select name="category" className={inputClass}>{Object.entries(KNOWLEDGE_CATEGORY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
            <Field label="Herkunft"><select name="fact_status" className={inputClass}><option value="human_input">Eigene Angabe</option><option value="external_research">Externe Recherche</option></select></Field>
            <Field label="Titel"><input name="title" required minLength={2} maxLength={300} className={inputClass} /></Field>
            <Field label="Quelle / Beleg (optional)"><input name="source_ref" className={inputClass} placeholder="URL, Dokument, Person" /></Field>
            <div className="md:col-span-2"><Field label="Inhalt"><textarea name="body" required rows={4} maxLength={20000} className={inputClass} /></Field></div>
            <Field label="Gültig bis (optional)"><input name="valid_until" type="date" className={inputClass} /></Field>
            <div className="flex items-end justify-end"><Button type="submit">Speichern</Button></div>
          </form>
        </Card>
      )}
    </>
  );
}
