import Link from "next/link";
import { requireCompany } from "@/lib/context";
import { createClient } from "@/lib/supabase/server";
import { Badge, Card, Empty, Notice, PageHeader, Table, td } from "@/components/ui";
import { ASSET_STATUS, KIND, dt } from "@/lib/format";

export const metadata = { title: "Content Studio" };

const PROVIDERS = [
  { name: "Claude (Anthropic)", use: "Texte, Konzepte, Prüfung", state: "im Worker integriert, API-Schlüssel nötig" },
  { name: "Higgsfield", use: "Bild, Video, Animation", state: "geplant – Zugang über Cowork vorhanden, Produktions-API und Rechteklärung offen" },
  { name: "Eigene Uploads", use: "Fotos, Videos, Logos", state: "aktiv über Medienbibliothek" },
];

export default async function ContentStudio({ searchParams }: { searchParams: Promise<{ kind?: string; status?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireCompany();
  const supabase = await createClient();
  let q = supabase.from("content_assets").select("id, name, kind, status, campaign_id, updated_at, campaigns(name)")
    .eq("company_id", ctx.company.id).order("updated_at", { ascending: false }).limit(200);
  if (sp.kind) q = q.eq("kind", sp.kind);
  if (sp.status) q = q.eq("status", sp.status);
  const { data } = await q;
  return (
    <>
      <PageHeader title="Content Studio" sub={`${ctx.company.name} – alle Inhalte mit Versionen, Prüfung und Freigabe. KI-Entwürfe entstehen über Aufträge an Copywriter und Creative Director.`} />
      <form className="mb-4 flex flex-wrap gap-2 text-[14px]">
        <select name="kind" defaultValue={sp.kind ?? ""} className="rounded-lg border border-line px-2 py-1.5"><option value="">Alle Formate</option>{Object.entries(KIND).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <select name="status" defaultValue={sp.status ?? ""} className="rounded-lg border border-line px-2 py-1.5"><option value="">Alle Status</option>{Object.entries(ASSET_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <button className="rounded-lg border border-line px-3">Filtern</button>
      </form>
      <Card>
        {data?.length ? (
          <Table head={["Inhalt", "Format", "Kampagne", "Status", "Geändert"]}>
            {data.map((a) => (
              <tr key={a.id}>
                <td className={td}><Link className="font-medium text-info underline" href={`/app/content/${a.id}`}>{a.name}</Link></td>
                <td className={td}>{KIND[a.kind] ?? a.kind}</td>
                <td className={td}>{a.campaign_id ? <Link className="underline" href={`/app/campaigns/${a.campaign_id}`}>{(a.campaigns as unknown as { name: string } | null)?.name}</Link> : "–"}</td>
                <td className={td}><Badge tone={a.status === "approved" || a.status === "published" ? "ok" : a.status === "review" ? "warn" : "neutral"}>{ASSET_STATUS[a.status]}</Badge></td>
                <td className={`${td} tabular`}>{dt(a.updated_at)}</td>
              </tr>
            ))}
          </Table>
        ) : <Empty title="Noch keine Inhalte">Landingpage und Flyer legen Sie in einer Kampagne an; weitere Entwürfe erzeugen KI-Aufträge.</Empty>}
      </Card>
      <Card title="Produktionsanbieter (anbieterunabhängige Schnittstelle)" className="mt-5">
        <Table head={["Anbieter", "Einsatz", "Status"]}>
          {PROVIDERS.map((p) => <tr key={p.name}><td className={`${td} font-medium`}>{p.name}</td><td className={td}>{p.use}</td><td className={td}>{p.state}</td></tr>)}
        </Table>
        <Notice tone="info">Generierte Medien werden mit Herkunft, Anbieter, Rechten und Version in der Medienbibliothek gespeichert und brauchen vor Veröffentlichung eine Freigabe.</Notice>
      </Card>
    </>
  );
}
