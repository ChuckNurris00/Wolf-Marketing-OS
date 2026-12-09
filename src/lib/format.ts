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
