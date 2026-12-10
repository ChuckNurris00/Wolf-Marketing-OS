import { Stat } from "@/components/ui";
import { eur, num } from "@/lib/format";

export type Overview = Record<string, unknown> & { formulas: Record<string, string>; contribution_margin_note?: string | null };

const pct = (v: unknown) => (v === null || v === undefined ? null : `${num(Number(v) * 100, 1)} %`);
const money = (v: unknown) => (v === null || v === undefined ? null : eur(v as number));
const plain = (v: unknown) => (v === null || v === undefined ? null : num(v as number));

/** Kennzahlen mit Formel. Fehlende Werte werden als fehlend markiert – nie geschätzt (§17). */
export function ControllingKpis({ o, compact = false }: { o: Overview; compact?: boolean }) {
  const f = o.formulas ?? {};
  const kpis: { label: string; value: string | null; note?: string; missing: string }[] = [
    { label: "Leads", value: plain(o.leads), missing: "–" , note: `${plain(o.qualified_leads) ?? 0} qualifiziert` },
    { label: "QR-Scans / Seitenaufrufe", value: `${plain(o.qr_scans) ?? 0} / ${plain(o.visits) ?? 0}`, missing: "–" },
    { label: "Conversion-Rate", value: pct(o.conversion_rate), note: f.conversion_rate, missing: "keine Besuche erfasst" },
    { label: "Kosten pro Lead", value: money(o.cost_per_lead_micros), note: f.cost_per_lead, missing: "noch keine Leads" },
    { label: "Marketingkosten", value: money(o.marketing_costs_micros), note: `davon KI ${money(o.ai_costs_micros)}, Werbung ${money(o.ad_costs_micros)}`, missing: "–" },
    { label: "Gewonnene Aufträge", value: plain(o.orders_won), note: `Abschlussquote ${pct(o.close_rate) ?? "fehlt"}`, missing: "–" },
    { label: "Auftragsvolumen", value: money(o.order_volume_micros), note: "aus Kaufmännischem OS", missing: "fehlt – Kaufmännisches OS nicht live" },
    { label: "Umsatz (Rechnungen)", value: money(o.revenue_micros), note: "aus Kaufmännischem OS", missing: "fehlt – Kaufmännisches OS nicht live" },
    { label: "ROAS", value: o.roas == null ? null : `${num(o.roas as number, 2)}×`, note: f.roas, missing: "fehlt – Umsatz oder Werbekosten fehlen" },
    { label: "Marketing-ROI", value: pct(o.marketing_roi), note: f.marketing_roi, missing: "fehlt – Umsatz fehlt" },
    { label: "Kosten pro Kunde", value: money(o.cost_per_customer_micros), note: f.cost_per_customer, missing: "noch kein gewonnener Auftrag" },
    { label: "Deckungsbeitrag", value: money(o.contribution_margin_micros), note: f.contribution_margin, missing: o.contribution_margin_note ?? "fehlt" },
    { label: "Reichweite / Impressionen", value: o.reach == null && o.impressions == null ? null : `${plain(o.reach) ?? "–"} / ${plain(o.impressions) ?? "–"}`, note: "manuell oder per Plattform-API erfasst", missing: "keine Messwerte erfasst" },
  ];
  const shown = compact ? kpis.filter((k) => ["Leads", "Kosten pro Lead", "Umsatz (Rechnungen)", "ROAS"].includes(k.label)) : kpis;
  return (
    <div className={`grid gap-3 ${compact ? "grid-cols-2 lg:grid-cols-4" : "grid-cols-2 lg:grid-cols-4"}`}>
      {shown.map((k) => (
        <Stat key={k.label} label={k.label} value={k.value ?? <span className="text-[15px] font-medium text-warn">Daten fehlen</span>}
          note={k.value == null ? k.missing : k.note} />
      ))}
    </div>
  );
}
