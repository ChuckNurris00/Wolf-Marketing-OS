import { PDFDocument, StandardFonts, degrees, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import type { Row } from "@/lib/types";

const A4: [number, number] = [595.28, 841.89];
const M = 56;
const fmtEur = (c: number) => new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" }).format(c / 100);
const fmtNum = (n: number) => new Intl.NumberFormat("de-DE", { maximumFractionDigits: 3 }).format(n);
const fmtDate = (s?: string | null) => (s ? new Intl.DateTimeFormat("de-DE", { dateStyle: "medium", timeZone: "Europe/Berlin" }).format(new Date(s)) : "");
/** Standardschrift kann nur WinAnsi: alles andere ersetzen. */
const clean = (s: unknown) => String(s ?? "").replace(/[‐-―]/g, "-").replace(/[“”„]/g, '"').replace(/[‘’‚]/g, "'")
  .replace(/[^\x20-\x7E\xA0-\xFF€\n]/g, "?");

function wrap(text: string, font: PDFFont, size: number, width: number): string[] {
  const out: string[] = [];
  for (const para of clean(text).split("\n")) {
    let line = "";
    for (const word of para.split(/\s+/)) {
      const t = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(t, size) > width && line) { out.push(line); line = word; } else line = t;
    }
    out.push(line);
  }
  return out;
}

export type PdfInput = {
  kind: "quote" | "invoice"; title: string; number: string | null; date: string | null; draft: boolean; missing: string[];
  issuer: Row; customer: Row; meta: [string, string][]; intro?: string | null; closing?: string | null;
  lines: Row[]; discountPct: number; totals: { net: number; tax: number; gross: number; by_rate: { rate: number; net: number; tax: number }[] };
  taxNotes: string[];
};

export async function renderPdf(d: PdfInput): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(clean(`${d.title} ${d.number ?? "Entwurf"}`));
  pdf.setProducer("Kaufmännisches OS");
  const f = await pdf.embedFont(StandardFonts.Helvetica);
  const b = await pdf.embedFont(StandardFonts.HelveticaBold);
  let page: PDFPage = pdf.addPage(A4);
  let y = A4[1] - M;
  const W = A4[0] - 2 * M;
  const text = (s: string, x: number, yy: number, size = 9.5, font = f, color = rgb(0.09, 0.14, 0.2)) =>
    page.drawText(clean(s), { x, y: yy, size, font, color });
  const right = (s: string, xr: number, yy: number, size = 9.5, font = f) => text(s, xr - font.widthOfTextAtSize(clean(s), size), yy, size, font);
  const ensure = (h: number) => { if (y - h < M + 60) { footer(); page = pdf.addPage(A4); y = A4[1] - M; watermark(); } };
  const iss = d.issuer;
  const footer = () => {
    const parts = [iss.legal_name, [iss.street, [iss.postal_code, iss.city].filter(Boolean).join(" ")].filter(Boolean).join(", "),
      iss.tax_number ? `St.-Nr. ${iss.tax_number}` : "", iss.vat_id ? `USt-IdNr. ${iss.vat_id}` : "", iss.register_info ?? "",
      iss.managing_directors ? `Inhaber/GF: ${iss.managing_directors}` : "",
      iss.iban ? `${iss.bank_name ?? "Bank"} · IBAN ${iss.iban}${iss.bic ? ` · BIC ${iss.bic}` : ""}` : "", iss.email ?? "", iss.phone ?? "", iss.document_footer ?? ""]
      .filter(Boolean).join(" · ");
    const ls = wrap(parts || "Firmenstammdaten fehlen", f, 7.5, W);
    ls.slice(0, 4).forEach((l, i) => text(l, M, M - 8 + (ls.length - 1 - i) * 9.5, 7.5, f, rgb(0.32, 0.38, 0.47)));
  };
  const watermark = () => {
    if (!d.draft) return;
    page.drawText(d.missing.length ? "ENTWURF – NICHT GÜLTIG" : "ENTWURF", { x: 120, y: 380, size: 46, font: b, color: rgb(0.85, 0.2, 0.2), opacity: 0.15, rotate: degrees(35) });
  };
  watermark();
  // Absenderzeile + Empfaenger
  text([iss.legal_name, iss.street, [iss.postal_code, iss.city].filter(Boolean).join(" ")].filter(Boolean).join(" · ") || "Absender fehlt", M, y, 7.5, f, rgb(0.32, 0.38, 0.47));
  y -= 18;
  const c = d.customer;
  for (const l of [c.name, c.contact_person, c.street, [c.postal_code, c.city].filter(Boolean).join(" "), c.country].filter(Boolean)) { text(String(l), M, y, 10); y -= 13; }
  // Metadaten rechts
  let my = A4[1] - M - 18;
  for (const [k, v] of d.meta) { text(k, 360, my, 8.5, f, rgb(0.32, 0.38, 0.47)); right(v, A4[0] - M, my, 8.5); my -= 12; }
  y = Math.min(y, my) - 28;
  text(`${d.title}${d.number ? ` ${d.number}` : ""}`, M, y, 15, b);
  y -= 22;
  if (d.intro) for (const l of wrap(d.intro, f, 9.5, W)) { ensure(12); text(l, M, y); y -= 12.5; }
  y -= 8;
  // Tabelle
  const cols = [M, M + 28, M + 268, M + 318, M + 360, M + 420, A4[0] - M];
  const head = () => {
    page.drawRectangle({ x: M, y: y - 4, width: W, height: 16, color: rgb(0.95, 0.96, 0.98) });
    text("Pos.", cols[0] + 2, y, 8.5, b); text("Beschreibung", cols[1], y, 8.5, b); right("Menge", cols[3] - 4, y, 8.5, b);
    text("Einheit", cols[3] + 2, y, 8.5, b); right("Einzelpreis", cols[5] - 30, y, 8.5, b); right("USt", cols[5] + 8, y, 8.5, b); right("Gesamt", cols[6], y, 8.5, b);
    y -= 18;
  };
  head();
  for (const l of d.lines) {
    const desc = wrap(String(l.description) + (l.period_from || l.period_to ? `\nZeitraum ${fmtDate(l.period_from)} – ${fmtDate(l.period_to)}` : ""), f, 9, cols[2] - cols[1] + 10);
    ensure(desc.length * 11 + 6);
    const net = Math.round(Number(l.quantity) * Number(l.unit_price_cents) * (1 - d.discountPct / 100));
    text(String(l.position), cols[0] + 2, y, 9); right(fmtNum(Number(l.quantity)), cols[3] - 4, y, 9); text(String(l.unit), cols[3] + 2, y, 9);
    right(fmtEur(Number(l.unit_price_cents)), cols[5] - 30, y, 9);
    right(l.tax_rate_percent === null ? "fehlt" : `${fmtNum(Number(l.tax_rate_percent))} %`, cols[5] + 8, y, 9); right(fmtEur(net), cols[6], y, 9);
    desc.forEach((dl, i) => text(dl, cols[1], y - i * 11, 9));
    y -= desc.length * 11 + 5;
    page.drawLine({ start: { x: M, y: y + 2 }, end: { x: A4[0] - M, y: y + 2 }, thickness: 0.3, color: rgb(0.86, 0.89, 0.92) });
  }
  ensure(80);
  y -= 8;
  const tl = (k: string, v: string, bold = false) => { text(k, 340, y, 9.5, bold ? b : f); right(v, A4[0] - M, y, 9.5, bold ? b : f); y -= 14; };
  if (d.discountPct > 0) tl(`enthaltener Rabatt ${fmtNum(d.discountPct)} %`, "");
  tl("Summe netto", fmtEur(d.totals.net));
  for (const r of d.totals.by_rate) tl(`zzgl. ${fmtNum(r.rate)} % USt auf ${fmtEur(r.net)}`, fmtEur(r.tax));
  tl("Gesamtbetrag", fmtEur(d.totals.gross), true);
  y -= 8;
  for (const n of d.taxNotes) for (const l of wrap(n, f, 9, W)) { ensure(12); text(l, M, y, 9); y -= 12; }
  if (d.closing) { y -= 4; for (const l of wrap(d.closing, f, 9.5, W)) { ensure(12); text(l, M, y); y -= 12.5; } }
  if (d.draft && d.missing.length) { y -= 8; ensure(14); text(`Pflichtangaben fehlen: ${d.missing.join(", ")}`, M, y, 9, b, rgb(0.7, 0.14, 0.1)); }
  footer();
  return pdf.save();
}
