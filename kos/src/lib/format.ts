/** Geldbetraege werden als ganze Cent (bigint) gespeichert und deterministisch gerechnet. */
export const eur = (cents: number | string | null | undefined) => {
  if (cents === null || cents === undefined || cents === "") return "–";
  return new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" }).format(Number(cents) / 100);
};

/** "1.234,50" oder "1234.5" -> 123450 Cent; leer -> null */
export const toCents = (v: string | null | undefined): number | null => {
  const s = String(v ?? "").trim().replace(/\s|€/g, "");
  if (!s) return null;
  const norm = s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s;
  const n = Number(norm);
  if (!Number.isFinite(n)) throw new Error(`Ungültiger Betrag: ${v}`);
  return Math.round(n * 100);
};

export const toNum = (v: string | null | undefined): number | null => {
  const s = String(v ?? "").trim();
  if (!s) return null;
  const norm = s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s;
  const n = Number(norm);
  if (!Number.isFinite(n)) throw new Error(`Ungültige Zahl: ${v}`);
  return n;
};

export const centsInput = (c: number | string | null | undefined) =>
  c === null || c === undefined || c === "" ? "" : (Number(c) / 100).toFixed(2).replace(".", ",");

export const num = (n: number | string | null | undefined, digits = 3) =>
  n === null || n === undefined ? "–" : new Intl.NumberFormat("de-DE", { maximumFractionDigits: digits }).format(Number(n));

export const pct = (n: number | string | null | undefined) =>
  n === null || n === undefined ? "–" : `${new Intl.NumberFormat("de-DE", { maximumFractionDigits: 2 }).format(Number(n))} %`;

export const dt = (iso: string | null | undefined) =>
  iso ? new Intl.DateTimeFormat("de-DE", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Berlin" }).format(new Date(iso)) : "–";

export const d = (iso: string | null | undefined) =>
  iso ? new Intl.DateTimeFormat("de-DE", { dateStyle: "medium", timeZone: "Europe/Berlin" }).format(new Date(iso)) : "–";

import type { Tone } from "@/components/ui";

export const QUOTE_STATUS: Record<string, [string, Tone]> = {
  draft: ["Entwurf", "neutral"], pending_approval: ["In Freigabe", "warn"], approved: ["Freigegeben", "info"],
  sent: ["Versendet", "info"], accepted: ["Angenommen", "ok"], declined: ["Abgelehnt", "err"], expired: ["Abgelaufen", "neutral"],
  cancelled: ["Storniert", "neutral"], superseded: ["Ersetzt durch neue Version", "neutral"],
};
export const ORDER_STATUS: Record<string, [string, Tone]> = {
  open: ["Offen", "info"], in_progress: ["In Ausführung", "warn"], completed: ["Abgeschlossen", "ok"],
  invoiced: ["Abgerechnet", "ok"], cancelled: ["Storniert", "neutral"],
};
export const INVOICE_STATUS: Record<string, [string, Tone]> = {
  draft: ["Entwurf", "neutral"], pending_approval: ["In Freigabe", "warn"], issued: ["Gestellt (offen)", "info"],
  partially_paid: ["Teilweise bezahlt", "warn"], paid: ["Bezahlt", "ok"], cancelled: ["Storniert", "neutral"],
};
export const INVOICE_KIND: Record<string, string> = {
  invoice: "Rechnung", partial: "Abschlagsrechnung", final: "Schlussrechnung", credit_note: "Stornorechnung",
};
export const RECORD_STATUS: Record<string, [string, Tone]> = {
  draft: ["Entwurf", "neutral"], submitted: ["Zur Abnahme", "warn"], accepted: ["Abgenommen", "ok"], rejected: ["Nachbesserung", "err"],
};
export const APPROVAL_STATE: Record<string, [string, Tone]> = {
  pending: ["Offen", "warn"], approved: ["Freigegeben", "ok"], rejected: ["Abgelehnt", "err"], withdrawn: ["Zurückgezogen", "neutral"],
};
export const RISK_FLAGS: Record<string, string> = {
  no_validity: "Keine Gültigkeitsdauer", discount: "Rabatt gewährt", below_direct_cost: "Preis unter Einzelkosten",
  below_cost_price: "Preis unter Selbstkosten (Kalkulation)", below_min_price: "Mindestpreis einer Leistung unterschritten",
  credit_note: "Stornorechnung", no_order: "Rechnung ohne Auftrag",
};
export const ITEM_KIND: Record<string, string> = {
  service: "Dienstleistung", product: "Produkt", rental: "Mietartikel", material: "Material", labor: "Arbeitszeit",
  subscription: "Abo / wiederkehrend", other: "Sonstiges",
};
export const CUSTOMER_KIND: Record<string, string> = { business: "Unternehmen", private: "Privat", public: "Öffentliche Hand" };
export const MODULES: Record<string, string> = {
  rental: "Vermietung (Mietzeiträume je Position)", cleaning: "Reinigung (Einsatz-Checklisten)", digital: "Digitalleistungen (Projekte/Abos)",
};
