/** Inhaltsschemata (Version 1) fuer Landingpage und Flyer. Gespeichert als unveraenderliche Content-Version. */
export type LandingBody = {
  schema: "landingpage.v1";
  headline: string;
  subheadline?: string;
  intro?: string;
  benefits?: string[];
  cta: string;
  form_title?: string;
  success_text?: string;
  accent_color?: string;
  legal: { responsible: string; imprint_text?: string; imprint_url?: string; privacy_text?: string; privacy_url?: string };
};

export type PrintBody = {
  schema: "print.v1";
  format: "A5";
  headline: string;
  subheadline?: string;
  body?: string;
  benefits?: string[];
  cta: string;
  tracking_code?: string;
  accent_color?: string;
  contact: { phone?: string; email?: string; web?: string };
  legal: { responsible: string };
};

const s = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const lines = (f: FormData, k: string) => s(f, k).split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 8);
const color = (v: string) => (/^#[0-9a-fA-F]{6}$/.test(v) ? v : "#096B58");

export function landingFromForm(f: FormData): LandingBody {
  return {
    schema: "landingpage.v1",
    headline: s(f, "headline"),
    subheadline: s(f, "subheadline") || undefined,
    intro: s(f, "intro") || undefined,
    benefits: lines(f, "benefits"),
    cta: s(f, "cta"),
    form_title: s(f, "form_title") || undefined,
    success_text: s(f, "success_text") || undefined,
    accent_color: color(s(f, "accent_color")),
    legal: {
      responsible: s(f, "legal_responsible"),
      imprint_text: s(f, "imprint_text") || undefined,
      imprint_url: s(f, "imprint_url") || undefined,
      privacy_text: s(f, "privacy_text") || undefined,
      privacy_url: s(f, "privacy_url") || undefined,
    },
  };
}

export function printFromForm(f: FormData): PrintBody {
  return {
    schema: "print.v1",
    format: "A5",
    headline: s(f, "headline"),
    subheadline: s(f, "subheadline") || undefined,
    body: s(f, "body") || undefined,
    benefits: lines(f, "benefits"),
    cta: s(f, "cta"),
    tracking_code: s(f, "tracking_code") || undefined,
    accent_color: color(s(f, "accent_color")),
    contact: { phone: s(f, "phone") || undefined, email: s(f, "email") || undefined, web: s(f, "web") || undefined },
    legal: { responsible: s(f, "legal_responsible") },
  };
}

/** Startvorlagen fuer den Daimlerstrassen-Pilot: bewusst ohne Ertrags-/Preisversprechen, offene Angaben markiert. */
export function landingTemplate(companyName: string): LandingBody {
  return {
    schema: "landingpage.v1",
    headline: "Flachdach in Sankt Augustin? Wir prüfen, ob Photovoltaik für Ihr Dach in Frage kommt.",
    subheadline: `${companyName} berät Eigentümerinnen und Eigentümer persönlich und unverbindlich.`,
    intro: "Ob sich eine PV-Anlage auf Ihrem Dach eignet, hängt von Statik, Ausrichtung, Verschattung und Ihrem Verbrauch ab. Wir schauen uns das gemeinsam mit Ihnen an – ohne Verpflichtung.",
    benefits: ["Persönliche Beratung durch unser Team vor Ort", "Prüfung der Eignung Ihres Flachdachs", "Transparente nächste Schritte, keine Vertragsbindung durch die Anfrage"],
    cta: "Beratung anfragen",
    form_title: "Unverbindliche Beratung anfragen",
    success_text: "Vielen Dank! Ein Mitarbeiter meldet sich persönlich bei Ihnen.",
    accent_color: "#096B58",
    legal: { responsible: "[Verantwortliche Stelle bestätigen]", imprint_text: "[Impressum ergänzen]", privacy_text: "[Datenschutzhinweis ergänzen]" },
  };
}

export function printTemplate(companyName: string, code?: string): PrintBody {
  return {
    schema: "print.v1",
    format: "A5",
    headline: "Ihr Flachdach kann mehr.",
    subheadline: "Lassen Sie unverbindlich prüfen, ob Photovoltaik für Ihr Haus in Frage kommt.",
    body: `${companyName} berät Eigentümer in der Daimlerstraße und Umgebung persönlich.`,
    benefits: ["Persönliche Beratung", "Eignungsprüfung Ihres Dachs", "Unverbindlich"],
    cta: "QR-Code scannen und Beratung anfragen",
    tracking_code: code,
    accent_color: "#096B58",
    contact: { phone: "[Telefon ergänzen]", email: "", web: "" },
    legal: { responsible: "[Verantwortliche Stelle bestätigen]" },
  };
}
