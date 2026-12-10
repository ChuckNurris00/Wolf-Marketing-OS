/**
 * End-to-End-Durchlauf des Kaufmaennischen OS im echten Browser (manuelle Bedienung, ohne KI):
 * Einrichtung -> Stammdaten -> Kalkulation -> Angebot -> Freigabe -> Annahme -> Auftrag -> Leistungsnachweis
 * -> Rechnung (Pflichtangaben-Pruefung) -> Freigabe -> PDF -> Zahlung -> Schnittstelle.
 * Aufruf: BASE_URL=http://localhost:3100 SUPABASE_URL=http://127.0.0.1:54321 SUPABASE_SECRET_KEY=... TEST_DATABASE_URL=... node tests/e2e/kos-flow.mjs
 * Alle Daten sind synthetisch (Test-Steuersatz, Testfirma, @example.com).
 */
import { chromium } from "playwright-core";
import { execSync } from "node:child_process";
import { createHash, createHmac, randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";

const BASE = process.env.BASE_URL ?? "http://localhost:3100";
const API = process.env.SUPABASE_URL ?? "http://127.0.0.1:54321";
const SECRET = process.env.SUPABASE_SECRET_KEY;
const DB = process.env.TEST_DATABASE_URL ?? "postgresql://postgres@127.0.0.1:54322/kos_e2e";
const OUT = process.env.E2E_OUT ?? "/tmp/kos-e2e";
if (!SECRET) throw new Error("SUPABASE_SECRET_KEY setzen");
mkdirSync(OUT, { recursive: true });
const run = randomUUID().slice(0, 6);
const email = `kos-e2e-${run}@example.com`;
const password = `E2e-Passwort-${run}!`;
const token = `kos-setup-${run}`;
const psql = (sql) => execSync(`psql "${DB}" -tAc "${sql.replace(/"/g, '\\"')}"`).toString().trim();
const step = (m) => console.log(`✓ ${m}`);

const res = await fetch(`${API}/auth/v1/admin/users`, {
  method: "POST", headers: { apikey: SECRET, authorization: `Bearer ${SECRET}`, "content-type": "application/json" },
  body: JSON.stringify({ email, password, email_confirm: true, user_metadata: { display_name: "Joel (E2E)" } }),
});
if (!res.ok) throw new Error(`Admin-User: ${res.status} ${await res.text()}`);
const org = psql("select id from organizations where legal_name = 'Wolf Pilotgruppe'");
psql(`insert into app.bootstrap_tokens (organization_id, token_sha256, expires_at) values ('${org}', '${createHash("sha256").update(token).digest("hex")}', now() + interval '1 hour')`);
step("Testnutzer und Einrichtungscode angelegt");

const browser = await chromium.launch({ executablePath: process.env.CHROME ?? "/opt/pw-browsers/chromium", args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1400, height: 950 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const shot = (n) => page.screenshot({ path: `${OUT}/${n}.png`, fullPage: true });
const form = (button) => page.locator("form", { has: page.getByRole("button", { name: button, exact: true }) }).first();
const click = async (name) => {
  await page.getByRole("button", { name, exact: true }).first().click();
  await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(async () => { await shot("fehler-klick"); throw new Error(`Klick „${name}“: Seite lädt nicht fertig (${page.url()})`); });
};
const flashOk = async (re) => {
  for (let i = 0; i < 40; i++) {
    const t = await page.locator('[role="status"]').first().innerText({ timeout: 500 }).catch(() => "");
    if (re.test(t)) return;
    await page.waitForTimeout(250);
  }
  const t = await page.locator('[role="status"]').first().innerText().catch(() => "(keine Meldung)");
  await shot("fehler");
  throw new Error(`Erwartet ${re}, war: ${t}`);
};
const flashErr = flashOk;

// Login + Einrichtung
await page.goto(`${BASE}/login`);
await page.getByLabel("E-Mail", { exact: true }).fill(email);
await page.getByLabel("Passwort", { exact: true }).fill(password);
await click("Anmelden");
await page.waitForURL(/\/setup/);
await page.getByLabel("Einrichtungscode", { exact: true }).fill(token);
await click("Einlösen");
await page.waitForURL(/\/app/);
step("Login und Einrichtung (Owner der Pilotfirmen)");

// Firma waehlen: Wolf Mietservice
await page.locator("aside select[name=company_id]").selectOption({ label: "Wolf Mietservice" });
await click("Firma wechseln");
await shot("01-cockpit-leer");
if (!(await page.getByText("Firmenstammdaten (Firmenname, Anschrift").isVisible())) throw new Error("Hinweis auf fehlende Stammdaten fehlt");
step("Cockpit zeigt fehlende Stammdaten statt erfundener Werte");

// Steuersatz (synthetisch) + Vermietungsmodul
await page.goto(`${BASE}/app/settings`);
const tf = form("Steuersatz anlegen");
await tf.locator("[name=label]").fill("Testsatz (synthetisch)");
await tf.locator("[name=rate_percent]").fill("19");
await click("Steuersatz anlegen");
await flashOk(/Steuersatz angelegt/);
await page.locator("input[name=industry_modules][value=rental]").check();
await click("Speichern");
await flashOk(/gespeichert/);
step("Steuersatz und Branchenmodul Vermietung angelegt");

// Kunde
await page.goto(`${BASE}/app/customers`);
const cf = form("Kunde anlegen");
await cf.locator("[name=name]").fill("Testkunde Muster GmbH");
await cf.locator("[name=street]").fill("Testweg 1");
await cf.locator("[name=postal_code]").fill("00000");
await cf.locator("[name=city]").fill("Teststadt");
await click("Kunde anlegen");
await flashOk(/Kunde angelegt/);
step("Kunde angelegt");

// Leistung
await page.goto(`${BASE}/app/items`);
const itf = form("Anlegen");
await itf.locator("[name=name]").fill("Testgerät Tagesmiete");
await itf.locator("select[name=kind]").selectOption("rental");
await itf.locator("[name=unit]").fill("Tag");
await itf.locator("[name=cost]").fill("40,00");
await itf.locator("[name=price]").fill("90,00");
await itf.locator("[name=min_price]").fill("60,00");
await itf.locator("select[name=default_tax_rate_id]").selectOption({ label: "Testsatz (synthetisch) (19 %)" });
await click("Anlegen");
await flashOk(/Leistung angelegt/);
step("Leistung mit Kosten, Listen- und Mindestpreis angelegt");

// Kalkulation
await page.goto(`${BASE}/app/calculations`);
const kf = form("Anlegen");
await kf.locator("[name=title]").fill("Vermietung Testprojekt");
await kf.locator("select[name=customer_id]").selectOption({ label: "Testkunde Muster GmbH" });
await kf.locator("[name=overhead_pct]").fill("10");
await kf.locator("[name=risk_pct]").fill("5");
await kf.locator("[name=margin_pct]").fill("40");
await click("Anlegen");
await flashOk(/Kalkulation angelegt/);
const lf = form("Hinzufügen");
await lf.locator("select[name=item_id]").selectOption({ label: "Testgerät Tagesmiete" });
await lf.locator("[name=quantity]").fill("3");
await click("Hinzufügen");
await flashOk(/Position hinzugefügt/);
await shot("02-kalkulation");
const offer = await page.getByText("Angebotspreis netto").locator("xpath=following-sibling::dd[1]").innerText();
// 3*40=120; +10%=132; +5% von 132=6,60 -> 138,60; +40% = 194,04
if (!offer.includes("194,04")) throw new Error(`Kalkulation falsch: ${offer}`);
step(`Kalkulation deterministisch: Angebotspreis ${offer}`);
await click("Angebot aus Kalkulation erstellen");
await page.waitForURL(/\/app\/quotes\//);
step("Angebotsentwurf aus Kalkulation");

// Angebot freigeben
await click("Zur Freigabe einreichen");
await flashOk(/Zur Freigabe eingereicht/);
await shot("03-angebot-freigabe");
await click("Freigeben");
await flashOk(/Freigegeben/);
const quoteTitle = await page.locator("h1").innerText();
if (!/Angebot AN-\d{5}/.test(quoteTitle)) throw new Error(`Nummer fehlt: ${quoteTitle}`);
step(`Human Approval erteilt, Nummer vergeben: ${quoteTitle.split("\n")[0]}`);
const pdfQ = await page.request.get(page.url().replace("/app/quotes/", "/api/pdf/quote/"));
if (pdfQ.status() !== 200 || (await pdfQ.body()).subarray(0, 4).toString() !== "%PDF") throw new Error("Angebots-PDF fehlt");
step("Angebots-PDF erzeugt");
await form("Als versendet markieren").locator("[name=channel]").fill("E-Mail");
await click("Als versendet markieren");
await form("Annahme dokumentieren").locator("[name=signer]").fill("Max Test");
await click("Annahme dokumentieren");
await flashOk(/Annahme dokumentiert/);
await click("Auftrag anlegen");
await page.waitForURL(/\/app\/orders\//);
step("Versand markiert, Annahme dokumentiert, Auftrag angelegt");

// Auftrag + Leistungsnachweis
await click("Ausführung beginnen");
await click("Auftrag abschließen");
await flashErr(/Leistungsnachweis/);
const rf = form("Nachweis erfassen");
await rf.locator("[name=performed_by]").fill("Team Test");
await rf.locator("[name=hours]").fill("2,5");
await rf.locator("[name=description]").fill("Gerät geliefert, eingewiesen und abgeholt");
await rf.locator("[name=checklist]").fill("[x] Übergabeprotokoll\n[x] Rücknahme geprüft");
await click("Nachweis erfassen");
await click("Einreichen");
await flashOk(/Zur Abnahme eingereicht/);
await page.getByPlaceholder("Abnahme durch (Kunde, optional)").fill("Max Test");
await click("Abnehmen");
await flashOk(/Leistung abgenommen/);
await click("Auftrag abschließen");
await flashOk(/Status geändert/);
await shot("04-auftrag-nachweis");
step("Abschluss ohne Nachweis blockiert; Nachweis abgenommen; Auftrag abgeschlossen");

// Rechnung
await click("Schlussrechnung erstellen");
await page.waitForURL(/\/app\/invoices\//);
const invUrl = page.url();
await click("Zur Freigabe einreichen");
await flashErr(/Pflichtangaben fehlen: Firmenname, Firmenanschrift, Steuernummer\/USt-IdNr\., Fälligkeit/);
step("Rechnung ohne Pflichtangaben blockiert (nichts erfunden)");
await page.goto(`${BASE}/app/settings`);
const sf = page.locator("form", { has: page.locator("[name=legal_name]") });
await sf.locator("[name=legal_name]").fill("Testfirma E2E (synthetisch)");
await sf.locator("[name=street]").fill("Prüfweg 2");
await sf.locator("[name=postal_code]").fill("00000");
await sf.locator("[name=city]").fill("Teststadt");
await sf.locator("[name=tax_number]").fill("TEST/000/0000");
await sf.locator("[name=payment_terms_days]").fill("14");
await sf.getByRole("button", { name: "Speichern", exact: true }).click();
await page.waitForLoadState("networkidle");
await page.goto(invUrl);
await click("Zur Freigabe einreichen");
await flashOk(/Zur Freigabe eingereicht/);
await click("Freigeben");
await flashOk(/Freigegeben/);
const invTitle = await page.locator("h1").innerText();
if (!/RE-00001/.test(invTitle)) throw new Error(`Rechnungsnummer: ${invTitle}`);
const pdfI = await page.request.get(invUrl.replace("/app/invoices/", "/api/pdf/invoice/"));
if (pdfI.status() !== 200) throw new Error("Rechnungs-PDF fehlt");
await shot("05-rechnung-gestellt");
step(`Rechnung gestellt: ${invTitle.split("\n")[0]}, PDF erzeugt`);
await form("Zahlung erfassen").locator("[name=amount]").fill("100,00");
await click("Zahlung erfassen");
await flashOk(/Zahlung erfasst/);
await page.getByRole("button", { name: "Zahlung erfassen", exact: true }).click();
await page.locator("h1", { hasText: "Bezahlt" }).waitFor({ timeout: 15000 });
step("Teil- und Restzahlung erfasst, Rechnung bezahlt");

// Schnittstelle
await page.goto(`${BASE}/app/settings/integrations`);
await click("Verbindung anlegen");
const txt = await page.locator('[role="status"], .font-mono').allInnerTexts();
const all = txt.join("\n");
const conn = /connectionId: ([0-9a-f-]{36})/.exec(all)?.[1];
const key = /API-Key \(Bearer\): (kos_[0-9a-f]+)/.exec(all)?.[1];
const whsec = /Webhook-Secret \(HMAC\): (whsec_[0-9a-f]+)/.exec(all)?.[1];
if (!conn || !key || !whsec) throw new Error("Zugangsdaten nicht angezeigt");
await shot("06-schnittstellen");
const companyId = psql("select id from companies where slug = 'wolf-mietservice'");
const opp = randomUUID();
const body = JSON.stringify({ id: randomUUID(), schemaVersion: "1.0", type: "quote.requested", source: "Marketing OS", organizationId: org,
  companyId, aggregateId: opp, aggregateVersion: 1, occurredAt: new Date().toISOString(), correlationId: randomUUID(), testData: false,
  data: { opportunityId: opp, requestId: randomUUID() } });
const ts = String(Math.floor(Date.now() / 1000));
const sig = createHmac("sha256", whsec).update(`${ts}.${body}`).digest("hex");
const wh = await fetch(`${BASE}/webhooks/v1/${conn}/events`, { method: "POST", headers: { "x-os-timestamp": ts, "x-os-signature": sig, "content-type": "application/json" }, body });
if (wh.status !== 202) throw new Error(`Webhook ${wh.status} ${await wh.text()}`);
const bad = await fetch(`${BASE}/webhooks/v1/${conn}/events`, { method: "POST", headers: { "x-os-timestamp": ts, "x-os-signature": "00" }, body });
if (bad.status !== 401) throw new Error(`Falsche Signatur nicht abgewiesen: ${bad.status}`);
const ev = await fetch(`${BASE}/api/v1/events?after=0&format=raw`, { headers: { authorization: `Bearer ${key}` } });
const evj = await ev.json();
if (!evj.events.some((e) => e.type === "request.received")) throw new Error("Ereignis fehlt");
const unauth = await fetch(`${BASE}/api/v1/events`, { headers: { authorization: "Bearer falsch" } });
if (unauth.status !== 401) throw new Error("Unautorisierter Abruf nicht abgewiesen");
step("Signierter Webhook (202), falsche Signatur (401), Ereignisabruf mit Bearer, ohne gültigen Schlüssel 401");

await page.goto(`${BASE}/app/calculations`);
await shot("07-kalkulationen-mit-anfrage");
await page.goto(`${BASE}/app`);
await shot("08-cockpit");
if (errors.length) throw new Error(`Seitenfehler: ${errors.join("; ")}`);
step("Keine Seitenfehler im Browser");
await browser.close();
console.log(`Screenshots: ${OUT}`);
