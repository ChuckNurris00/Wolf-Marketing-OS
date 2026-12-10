export const eur = (micros: number | string | null | undefined) => {
  if (micros === null || micros === undefined) return "unbekannt";
  return new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" }).format(Number(micros) / 1_000_000);
};

export const toMicros = (euro: string) => {
  const n = Number(String(euro).replace(/\./g, "").replace(",", "."));
  if (!Number.isFinite(n)) throw new Error("Ungueltiger Betrag");
  return Math.round(n * 1_000_000);
};

export const dt = (iso: string | null | undefined, tz = "Europe/Berlin") =>
  iso
    ? new Intl.DateTimeFormat("de-DE", { dateStyle: "medium", timeStyle: "short", timeZone: tz }).format(new Date(iso))
    : "–";

export const d = (iso: string | null | undefined, tz = "Europe/Berlin") =>
  iso ? new Intl.DateTimeFormat("de-DE", { dateStyle: "medium", timeZone: tz }).format(new Date(iso)) : "–";

export const CAMPAIGN_STATUS: Record<string, string> = {
  draft: "Entwurf", planned: "Geplant", producing: "In Produktion", review: "Freigabe ausstehend",
  approved: "Freigegeben", active: "Läuft", paused: "Pausiert", completed: "Fertig", archived: "Archiviert",
};
export const ASSET_STATUS: Record<string, string> = {
  draft: "Entwurf", review: "Freigabe ausstehend", approved: "Freigegeben", published: "Veröffentlicht", archived: "Archiviert",
};
export const APPROVAL_STATE: Record<string, string> = {
  pending: "Freigabe ausstehend", approved: "Freigegeben", rejected: "Abgelehnt", expired: "Abgelaufen",
  revoked: "Ersetzt", consumed: "Verwendet (veröffentlicht)",
};
export const JOB_STATE: Record<string, string> = {
  queued: "Warteschlange", running: "Läuft", retry_wait: "Wiederholung geplant", succeeded: "Fertig",
  failed: "Fehlgeschlagen", blocked: "Blockiert", cancelled: "Abgebrochen", dead_letter: "Fehlgeschlagen (Prüfung nötig)",
};
export const LEAD_STATUS: Record<string, string> = {
  new: "Neu", reviewed: "Gesichtet", qualified: "Qualifiziert", disqualified: "Nicht passend", converted: "Gewonnen", closed: "Geschlossen",
};
export const PRIORITY: Record<string, string> = {
  hoch: "Hoch", mittel: "Mittel", niedrig: "Niedrig", daten_ergaenzen: "Daten ergänzen", unbewertet: "Unbewertet",
};
export const OUTCOME: Record<string, string> = {
  beratung_vereinbart: "Beratung vereinbart", angebot: "Angebot erstellt", auftrag: "Auftrag", kein_interesse: "Kein Interesse",
  nicht_erreichbar: "Nicht erreichbar",
};
export const KIND: Record<string, string> = {
  landingpage: "Landingpage", print: "Flyer (Druck)", text: "Text", image: "Bild", video: "Video", audio: "Audio",
};
export const PV_OPTIONS = [
  ["ja", "Ja, ich wünsche eine Beratung"],
  ["nur_info", "Zunächst nur Informationen"],
  ["nein", "Nein"],
] as const;
export const ROOF_OPTIONS = [["ja", "Ja"], ["nein", "Nein"], ["", "Weiß ich nicht"]] as const;
export const TIMEFRAME_OPTIONS = [["0-6", "In den nächsten 6 Monaten"], ["6-12", "In 6–12 Monaten"], ["12+", "Später als 12 Monate"], ["", "Noch offen"]] as const;

export const TASK_STATUS: Record<string, string> = {
  draft: "Entwurf", approval_pending: "Freigabe ausstehend", queued: "Warteschlange", running: "Ausführung",
  quality_check: "Qualitätsprüfung", done: "Fertiggestellt", paused: "Pausiert", failed: "Fehlgeschlagen",
  blocked: "Blockiert", cancelled: "Abgebrochen", rework: "Nachbesserung erforderlich",
};
export const taskTone = (s: string) =>
  s === "done" ? "ok" : ["failed", "blocked"].includes(s) ? "err" : ["approval_pending", "rework", "paused"].includes(s) ? "warn" : s === "cancelled" ? "neutral" : "info";
/** Erlaubte Bedienaktionen je Status (Spiegel der DB-Matrix; die DB prüft verbindlich). */
export const TASK_ACTIONS: Record<string, [string, string][]> = {
  draft: [["start", "Starten"], ["cancel", "Abbrechen"]],
  approval_pending: [["approve", "Freigeben"], ["reject", "Ablehnen"], ["rework", "Nachbesserung"], ["cancel", "Abbrechen"]],
  queued: [["pause", "Pausieren"], ["cancel", "Abbrechen"]],
  running: [["cancel", "Abbrechen"]],
  quality_check: [],
  paused: [["resume", "Fortsetzen"], ["cancel", "Abbrechen"]],
  blocked: [["resume", "Fortsetzen"], ["cancel", "Abbrechen"]],
  failed: [["retry", "Erneut versuchen"], ["cancel", "Abbrechen"]],
  rework: [["retry", "Erneut ausführen"], ["cancel", "Abbrechen"]],
  done: [], cancelled: [],
};
export const TASK_KIND: Record<string, string> = { agent: "KI-Agent", human: "Mensch", deterministic: "Automatisierung" };
export const RISK: Record<string, string> = { low: "niedrig", medium: "mittel", high: "hoch", critical: "kritisch" };
export const AUTONOMY: Record<number, string> = {
  1: "Stufe 1 – Vorschlag, Mensch führt aus", 2: "Stufe 2 – KI arbeitet vor, Mensch gibt frei",
  3: "Stufe 3 – KI führt aus, Mensch kontrolliert", 4: "Stufe 4 – autonom im Rahmen",
};
export const FACT_STATUS: Record<string, string> = {
  confirmed: "Bestätigt", human_input: "Menschliche Eingabe", ai_assumption: "KI-Annahme", external_research: "Externe Recherche",
};
export const factTone = (s: string) => (s === "confirmed" ? "ok" : s === "ai_assumption" ? "warn" : "info");
export const KNOWLEDGE_CATEGORY: Record<string, string> = {
  stammdaten: "Stammdaten", geschaeftsmodell: "Geschäftsmodell", leistung: "Leistungen", preis: "Preise", zielgruppe: "Zielgruppen",
  wettbewerber: "Wettbewerber", corporate_design: "Corporate Design", strategie: "Strategie", kampagnenhistorie: "Kampagnenhistorie",
  kundenerkenntnis: "Kundenerkenntnisse", entscheidung: "Entscheidungen", arbeitsmethode: "Arbeitsmethoden", erfahrung: "Erfahrungen",
  dokument: "Dokumente", sonstiges: "Sonstiges",
};
export const OPP_STAGE: Record<string, string> = {
  open: "Offen", qualified: "Qualifiziert", quote_requested: "Angebot angefordert", quote_received: "Angebot erstellt", won: "Gewonnen", lost: "Verloren",
};
export const DEPARTMENT: Record<string, string> = {
  leitung: "7.1 Leitung (CMSO)", strategie: "7.2 Strategie & Analyse", creative: "7.3 Kreation & Content",
  marketing: "7.4 Kanäle & Distribution", vertrieb: "7.5 Vertrieb & Leads", controlling: "7.6 Controlling & Budget",
  qualitaet: "7.7 Qualität & Compliance", technologie: "7.8 Technologie-Scout", organisation: "7.8 Organisationsentwicklung",
};
export const num = (v: number | string | null | undefined, digits = 0) =>
  v === null || v === undefined ? null : new Intl.NumberFormat("de-DE", { maximumFractionDigits: digits }).format(Number(v));
