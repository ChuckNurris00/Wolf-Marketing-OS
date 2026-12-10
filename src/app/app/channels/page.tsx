import { requireCompany } from "@/lib/context";
import { createClient } from "@/lib/supabase/server";
import { Badge, Button, Card, Empty, Field, Notice, PageHeader, Table, inputClass, td } from "@/components/ui";
import { eur } from "@/lib/format";
import { addChannel, setChannelStatus } from "../os-actions";

export const metadata = { title: "Marketingkanäle" };

const STATE: Record<string, string> = { manual: "manuell", api_planned: "API geplant", api_available: "API verfügbar" };
const CH_STATUS: Record<string, [string, "ok" | "neutral" | "warn" | "info"]> = { planned: ["geplant", "info"], active: ["aktiv", "ok"], paused: ["pausiert", "warn"], retired: ["beendet", "neutral"] };

export default async function Channels() {
  const ctx = await requireCompany();
  const supabase = await createClient();
  const [{ data: defs }, { data: mine }] = await Promise.all([
    supabase.from("channel_definitions").select("id, key, label, category, capabilities, integration_state").order("sort_order"),
    supabase.from("company_channels").select("id, label, status, strategy, custom_capabilities, monthly_budget_micros, definition_id, channel_definitions(key, label, category, capabilities, integration_state)")
      .eq("company_id", ctx.company.id).order("created_at"),
  ]);
  const can = ctx.permissions.has("strategy.write");
  const custom = defs?.find((d) => d.key === "custom");
  return (
    <>
      <PageHeader title="Marketingkanäle" sub={`${ctx.company.name} – jeder Kanal als eigener Arbeitsbereich mit Strategie, Budget und Integrationsstatus.`} />
      <Notice tone="info">Veröffentlichung und Anzeigensteuerung laufen derzeit manuell. Automatische Plattformanbindungen (Meta, Google, TikTok, LinkedIn …) brauchen OAuth-Zugänge und App-Prüfungen der Plattformen – siehe Integrationen.</Notice>
      <Card title="Aktive Kanäle dieser Firma" className="mt-5">
        {mine?.length ? (
          <Table head={["Kanal", "Strategie", "Fähigkeiten", "Monatsbudget", "Anbindung", "Status"]}>
            {mine.map((c) => {
              const def = c.channel_definitions as unknown as { label: string; capabilities: string[]; integration_state: string } | null;
              const caps = (c.custom_capabilities as string[] | null) ?? def?.capabilities ?? [];
              return (
                <tr key={c.id}>
                  <td className={td}><strong>{c.label}</strong><div className="text-[12.5px] text-muted">{def?.label}</div></td>
                  <td className={`${td} max-w-[260px] whitespace-pre-wrap`}>{c.strategy ?? "–"}</td>
                  <td className={td}>{caps.join(", ")}</td>
                  <td className={`${td} tabular`}>{c.monthly_budget_micros != null ? eur(c.monthly_budget_micros) : "–"}</td>
                  <td className={td}><Badge>{STATE[def?.integration_state ?? "manual"]}</Badge></td>
                  <td className={td}>
                    {can ? (
                      <form action={setChannelStatus} className="flex gap-1"><input type="hidden" name="id" value={c.id} />
                        <select name="status" defaultValue={c.status} className="rounded border border-line px-1 text-[13px]">{Object.entries(CH_STATUS).map(([k, v]) => <option key={k} value={k}>{v[0]}</option>)}</select>
                        <button className="text-[13px] text-info underline">ok</button></form>
                    ) : <Badge tone={CH_STATUS[c.status][1]}>{CH_STATUS[c.status][0]}</Badge>}
                  </td>
                </tr>
              );
            })}
          </Table>
        ) : <Empty title="Noch keine Kanäle aktiviert">Wählen Sie unten aus dem Katalog oder bauen Sie einen eigenen Kanal.</Empty>}
      </Card>
      {can && (
        <div className="mt-5 grid gap-5 lg:grid-cols-2">
          <Card title="Kanal aus Katalog hinzufügen">
            <form action={addChannel} className="space-y-2">
              <Field label="Kanal"><select name="definition_id" className={inputClass}>{(defs ?? []).filter((d) => d.key !== "custom").map((d) => <option key={d.id} value={d.id}>{d.label} ({STATE[d.integration_state]})</option>)}</select></Field>
              <Field label="Bezeichnung"><input name="label" required className={inputClass} placeholder="z. B. Instagram WSE" /></Field>
              <Field label="Kanalstrategie"><textarea name="strategy" rows={2} className={inputClass} /></Field>
              <Field label="Monatsbudget (EUR, optional)"><input name="monthly_budget" inputMode="decimal" className={inputClass} /></Field>
              <Button type="submit">Hinzufügen</Button>
            </form>
          </Card>
          {custom && (
            <Card title="Channel Builder – eigener Kanal">
              <form action={addChannel} className="space-y-2">
                <input type="hidden" name="definition_id" value={custom.id} />
                <Field label="Name des Kanals"><input name="label" required className={inputClass} placeholder="z. B. Messestand, Baumarkt-Aushang, Partner-Newsletter" /></Field>
                <Field label="Fähigkeiten" hint="Kommagetrennt, z. B. aushang, gespraech, flyer"><input name="capabilities" className={inputClass} /></Field>
                <Field label="Strategie / Ablauf"><textarea name="strategy" rows={3} className={inputClass} /></Field>
                <Field label="Monatsbudget (EUR, optional)"><input name="monthly_budget" inputMode="decimal" className={inputClass} /></Field>
                <Button type="submit">Kanal anlegen</Button>
              </form>
            </Card>
          )}
        </div>
      )}
    </>
  );
}
