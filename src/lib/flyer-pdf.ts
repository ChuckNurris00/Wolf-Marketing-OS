import { PDFDocument, StandardFonts, rgb, degrees, type PDFFont } from "pdf-lib";
import type { PrintBody } from "@/lib/content";
import { qrPng, trackingUrl } from "@/lib/qr";

const MM = 72 / 25.4;
const W = 148 * MM; // DIN A5
const H = 210 * MM;
const BLEED = 3 * MM; // Beschnittzugabe (druckereispezifisch nach Auswahl anpassen)

/** Nur Zeichen, die die Standard-Helvetica (WinAnsi) darstellen kann. */
function clean(t = "") {
  return t.replace(/[‘’]/g, "'").replace(/[“”„]/g, '"').replace(/…/g, "...")
    .replace(/[^\x20-\x7E -ÿ–—€•]/g, "");
}

function wrap(text: string, font: PDFFont, size: number, width: number) {
  const words = clean(text).split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const t = line ? `${line} ${w}` : w;
    if (font.widthOfTextAtSize(t, size) > width && line) { lines.push(line); line = w; } else line = t;
  }
  if (line) lines.push(line);
  return lines;
}

function hex(c?: string) {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(c ?? "") ?? ["", "09", "6b", "58"];
  return rgb(parseInt(m[1], 16) / 255, parseInt(m[2], 16) / 255, parseInt(m[3], 16) / 255);
}

/** Deterministischer, druckfaehiger A5-Flyer (mit 3 mm Beschnitt) aus einer freigegebenen Version. */
export async function renderFlyer(body: PrintBody, opts: { company: string; version: number; digest: string; draft: boolean }) {
  const doc = await PDFDocument.create();
  doc.setTitle(clean(`${opts.company} – ${body.headline}`));
  doc.setCreator("Marketing & Sales OS");
  doc.setSubject(`Version ${opts.version} · SHA-256 ${opts.digest}`);
  const page = doc.addPage([W + 2 * BLEED, H + 2 * BLEED]);
  page.setTrimBox(BLEED, BLEED, W, H);
  page.setBleedBox(0, 0, W + 2 * BLEED, H + 2 * BLEED);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const reg = await doc.embedFont(StandardFonts.Helvetica);
  const accent = hex(body.accent_color);
  const ink = rgb(0.09, 0.14, 0.2);
  const muted = rgb(0.32, 0.38, 0.47);
  const x0 = BLEED + 12 * MM;
  const inner = W - 24 * MM;

  // Farbfeld oben bis in den Beschnitt
  page.drawRectangle({ x: 0, y: BLEED + H - 62 * MM, width: W + 2 * BLEED, height: 62 * MM + BLEED, color: accent });
  let y = BLEED + H - 16 * MM;
  page.drawText(clean(opts.company), { x: x0, y, size: 11, font: bold, color: rgb(1, 1, 1) });
  y -= 13 * MM;
  for (const l of wrap(body.headline, bold, 24, inner)) { page.drawText(l, { x: x0, y, size: 24, font: bold, color: rgb(1, 1, 1) }); y -= 28; }
  if (body.subheadline) {
    y -= 2;
    for (const l of wrap(body.subheadline, reg, 12, inner)) { page.drawText(l, { x: x0, y, size: 12, font: reg, color: rgb(1, 1, 1) }); y -= 15; }
  }

  y = BLEED + H - 74 * MM;
  if (body.body) for (const l of wrap(body.body, reg, 11, inner)) { page.drawText(l, { x: x0, y, size: 11, font: reg, color: ink }); y -= 15; }
  y -= 6;
  for (const b of body.benefits ?? []) {
    page.drawCircle({ x: x0 + 3, y: y + 3.5, size: 2.6, color: accent });
    for (const [i, l] of wrap(b, reg, 11.5, inner - 14).entries()) { page.drawText(l, { x: x0 + 12, y: y - i * 14, size: 11.5, font: reg, color: ink }); }
    y -= 20;
  }

  // QR-Bereich unten mit Ruhezone
  const qrSize = 34 * MM;
  const qrY = BLEED + 26 * MM;
  if (body.tracking_code) {
    const png = await doc.embedPng(await qrPng(body.tracking_code, 800));
    page.drawRectangle({ x: x0 - 2, y: qrY - 2, width: qrSize + 4, height: qrSize + 4, color: rgb(1, 1, 1) });
    page.drawImage(png, { x: x0, y: qrY, width: qrSize, height: qrSize });
    page.drawText(clean(trackingUrl(body.tracking_code).replace(/^https?:\/\//, "")), { x: x0, y: qrY - 10, size: 7, font: reg, color: muted });
  } else {
    page.drawRectangle({ x: x0, y: qrY, width: qrSize, height: qrSize, borderColor: rgb(0.7, 0.1, 0.1), borderWidth: 1 });
    page.drawText("QR fehlt", { x: x0 + 8, y: qrY + qrSize / 2, size: 10, font: bold, color: rgb(0.7, 0.1, 0.1) });
  }
  const tx = x0 + qrSize + 8 * MM;
  const tw = inner - qrSize - 8 * MM;
  let ty = qrY + qrSize - 12;
  for (const l of wrap(body.cta, bold, 13, tw)) { page.drawText(l, { x: tx, y: ty, size: 13, font: bold, color: accent }); ty -= 16; }
  ty -= 4;
  const contact = [body.contact.phone && `Telefon: ${body.contact.phone}`, body.contact.email, body.contact.web].filter(Boolean) as string[];
  for (const c of contact) { page.drawText(clean(c), { x: tx, y: ty, size: 11, font: reg, color: ink }); ty -= 14; }

  page.drawText(clean(`V.i.S.d.P.: ${body.legal.responsible}`), { x: x0, y: BLEED + 9 * MM, size: 7, font: reg, color: muted });
  page.drawText(clean(`Version ${opts.version} · ${opts.digest.slice(0, 12)}`), { x: BLEED + W - 12 * MM - 70, y: BLEED + 9 * MM, size: 6, font: reg, color: muted });

  if (opts.draft) {
    page.drawText("ENTWURF – NICHT FREIGEGEBEN", { x: BLEED + 18 * MM, y: BLEED + H / 2 - 40, size: 22, font: bold, color: rgb(0.85, 0.1, 0.1), opacity: 0.35, rotate: degrees(35) });
  }
  return doc.save();
}
