/**
 * End-to-End-Smoke des M1-Pilotablaufs im echten Browser gegen laufende App + lokale Supabase.
 * Aufruf: BASE_URL=http://localhost:3000 node tests/e2e/pilot-flow.mjs
 * Voraussetzung: lokaler Supabase-Stack, App gestartet, Seed-Migration 0004.
 */
import { chromium } from "playwright-core";
import { execSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const API = process.env.SUPABASE_URL ?? "http://127.0.0.1:54321";
const SECRET = process.env.SUPABASE_SECRET_KEY;
if (!SECRET) throw new Error("SUPABASE_SECRET_KEY setzen (lokal: npx supabase status)");
const DB = process.env.TEST_DATABASE_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const OUT = process.env.E2E_OUT ?? "/tmp/e2e";
mkdirSync(OUT, { recursive: true });

const run = randomUUID().slice(0, 6);
const email = `joel-e2e-${run}@example.com`;
const password = `E2e-Passwort-${run}!`;
const token = `setup-${run}`;
const psql = (sql) => execSync(`psql "${DB}" -tAc "${sql.replace(/"/g, '\\"')}"`).toString().trim();
const step = (m) => console.log(`✓ ${m}`);

// Nutzer anlegen (bestaetigt) und Einrichtungscode hinterlegen
const res = await fetch(`${API}/auth/v1/admin/users`, {
  method: "POST",
  headers: { apikey: SECRET, authorization: `Bearer ${SECRET}`, "content-type": "application/json" },
  body: JSON.stringify({ email, password, email_confirm: true, user_metadata: { display_name: "Joel (E2E)" } }),
});
if (!res.ok) throw new Error(`Admin-User: ${res.status} ${await res.text()}`);
const org = psql("select id from organizations where legal_name = 'Wolf Pilotgruppe'");
psql(`insert into app.bootstrap_tokens (organization_id, token_sha256, expires_at) values ('${org}', '${createHash("sha256").update(token).digest("hex")}', now() + interval '1 hour')`);
step("Testnutzer und Einrichtungscode angelegt");

const browser = await chromium.launch({ executablePath: process.env.CHROME ?? "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1360, height: 900 } });
page.on("pageerror", (e) => console.error("PAGE ERROR", e.message));
const shot = (n) => page.screenshot({ path: `${OUT}/${n}.png`, fullPage: true });
const expectText = async (t) => { await page.getByText(t, { exact: false }).first().waitFor({ timeout: 15000 }); };

await page.goto(`${BASE}/app`);
await page.fill('input[name="email"]', email);
await page.fill('input[name="password"]', password);
await page.click('button[type="submit"]');
await page.waitForURL(/\/setup/);
await page.fill('input[name="token"]', token);
await page.click('button[type="submit"]');
await page.waitForURL(/\/app/);
await expectText("Command Center");
step("Anmeldung und Einrichtung → Command Center");

// Firma Wolf Smart Energy waehlen
const wse = psql("select id from companies where slug = 'wolf-smart-energy'");
await page.selectOption('aside select[name="company_id"]', wse);
await page.click('aside button:has-text("Firma wechseln")');
await page.waitForLoadState("networkidle");
await shot("01-command-center");

// Kampagne anlegen
await page.goto(`${BASE}/app/campaigns/new`);
await page.fill('input[name="name"]', `PV-Flachdach Daimlerstraße E2E ${run}`);
await page.click('button:has-text("Kampagne anlegen")');
await page.waitForURL(/\/app\/campaigns\/[0-9a-f-]{36}/);
const campaignId = page.url().match(/campaigns\/([0-9a-f-]{36})/)[1];
step("Kampagne angelegt");

// Landingpage aus Vorlage
await page.goto(`${BASE}/app/campaigns/${campaignId}/content`);
await page.fill('input[name="slug"]', `pv-e2e-${run}`);
await page.click('button:has-text("Landingpage aus Vorlage anlegen")');
await page.waitForURL(/\/app\/content\//);
const lpAsset = page.url().match(/content\/([0-9a-f-]{36})/)[1];
await expectText("Offene Platzhalter");
step("Vorlage blockiert Freigabe wegen offener Platzhalter");
await page.fill('input[name="legal_responsible"]', "Wolf Smart Energy (E2E-Testangabe)");
await page.fill('textarea[name="imprint_text"]', "Testimpressum E2E");
await page.fill('textarea[name="privacy_text"]', "Testdatenschutzhinweis E2E");
await page.click('button:has-text("Als neue Version speichern")');
await expectText("Automatische Prüfung bestanden");
await page.click('button:has-text("Veröffentlichung beantragen")');
await expectText("Freigabe beantragt");
await page.click('button[name="decision"][value="approved"]');
await expectText("ist freigegeben");
await page.click('button:has-text("veröffentlichen")');
await expectText("online seit");
await shot("02-content-editor");
step("Landingpage geprüft, freigegeben und veröffentlicht");

// QR-Code
await page.goto(`${BASE}/app/campaigns/${campaignId}/tracking`);
await page.fill('input[name="variant"]', "flyer-a5");
await page.click('button:has-text("Erzeugen")');
await expectText("QR-Code");
const code = psql(`select public_code from tracking_links where campaign_id = '${campaignId}' limit 1`);
const qr = await fetch(`${BASE}/api/qr/${code}`);
if (qr.headers.get("content-type") !== "image/png") throw new Error("QR kein PNG");
await shot("03-tracking");
step(`QR-Code ${code} erzeugt (PNG ok)`);

// Flyer mit QR
await page.goto(`${BASE}/app/campaigns/${campaignId}/content`);
await page.click('button:has-text("Flyer aus Vorlage anlegen")');
await page.waitForURL(/\/app\/content\//);
await page.selectOption('select[name="tracking_code"]', code);
await page.fill('input[name="phone"]', "02241 000000 (Test)");
await page.fill('input[name="legal_responsible"]', "Wolf Smart Energy (E2E-Testangabe)");
await page.click('button:has-text("Als neue Version speichern")');
await expectText("Automatische Prüfung bestanden");
const flyerVersion = psql(`select v.id from content_versions v join content_assets a on a.active_version_id = v.id where a.campaign_id = '${campaignId}' and a.kind = 'print'`);
const pdfRes = await page.request.get(`${BASE}/api/flyer/${flyerVersion}`);
const pdf = await pdfRes.body();
if (pdfRes.status() !== 200 || pdf.subarray(0, 4).toString() !== "%PDF") throw new Error("Flyer-PDF fehlgeschlagen");
await page.click('button:has-text("Druckfreigabe beantragen")');
await page.click('button[name="decision"][value="approved"]');
await expectText("Druck-PDF ohne Wasserzeichen");
step(`Flyer-PDF erzeugt (${pdf.length} Bytes) und zum Druck freigegeben`);

// Oeffentlicher Ablauf: QR-Scan → Landingpage → Formular (neuer, nicht angemeldeter Kontext)
const pub = await browser.newPage({ viewport: { width: 390, height: 844 } });
await pub.goto(`${BASE}/r/${code}`);
await pub.waitForURL(/\/l\//);
await pub.getByText("Unverbindliche Beratung anfragen").waitFor();
await pub.waitForTimeout(2800);
await pub.fill('input[name="name"]', "Erika E2E");
await pub.fill('input[name="email"]', `erika-${run}@example.com`);
await pub.fill('input[name="postal_code"]', "53757");
await pub.selectOption('select[name="pv_consultation"]', "ja");
await pub.selectOption('select[name="flat_roof"]', "ja");
await pub.selectOption('select[name="timeframe"]', "0-6");
await pub.check('input[name="privacy_ack"]');
await pub.screenshot({ path: `${OUT}/04-landing-mobile.png`, fullPage: true });
await pub.click('button:has-text("Beratung anfragen") >> nth=-1');
await pub.getByText("Vielen Dank").waitFor({ timeout: 15000 });
step("QR → Landingpage → Anfrage gesendet (mobil)");

// Lead im System
await page.goto(`${BASE}/app/leads?tests=1&campaign=${campaignId}`);
await page.getByText("Erika E2E").first().click();
await expectText("Score");
await expectText("100");
await page.click('a:has-text("Kontaktdaten anzeigen")');
await expectText(`erika-${run}@example.com`);
await page.selectOption('select[name="assigned_user_id"]', { label: "Joel (E2E)" });
await page.selectOption('select[name="status"]', "reviewed");
await page.click('button:has-text("Speichern")');
await expectText("Lead aktualisiert");
await shot("05-lead");
step("Lead bewertet (Score 100, hoch), Kontakt entschlüsselt, zugewiesen");

// Budget + KI-Auftrag ohne API-Key → blockiert
await page.goto(`${BASE}/app/costs`);
await page.fill('input[name="limit"]', "5,00");
await page.selectOption('form:has(input[name="limit"]) select[name="category"]', "ai");
await page.click('button:has-text("Budget anlegen")');
await expectText("Budget angelegt");
await page.goto(`${BASE}/app/content/${lpAsset}`);
await page.click('button:has-text("Entwurf beauftragen")');
await expectText("KI-Entwurf beauftragt");
const tick = await fetch(`${BASE}/api/worker/tick`, { method: "POST", headers: { authorization: `Bearer ${process.env.WORKER_SECRET ?? "local-worker-secret-0123456789abcdef0123"}` } });
const tickJson = await tick.json();
const state = tickJson.results?.[0]?.state;
if (!process.env.ANTHROPIC_API_KEY && state !== "blocked") throw new Error(`Erwartet blocked, war ${JSON.stringify(tickJson)}`);
const unauth = await fetch(`${BASE}/api/worker/tick`, { method: "POST" });
if (unauth.status !== 401) throw new Error("Worker-Tick ohne Secret nicht abgewiesen");
await page.goto(`${BASE}/app/jobs`);
await expectText(state === "blocked" ? "Blockiert" : "Fertig");
await shot("06-jobs");
step(`KI-Auftrag reserviert Budget, Worker-Ergebnis: ${state}; Tick ohne Secret → 401`);

// Bericht
await page.goto(`${BASE}/app/campaigns/${campaignId}/report`);
await expectText("Umsatz noch nicht verfügbar");
await shot("07-report");
step("Kampagnenbericht (Testdaten getrennt, kein erfundener Umsatz)");

// Fremder Zugriff: abgemeldeter Aufruf
const anon = await browser.newPage();
const r = await anon.goto(`${BASE}/app/leads`);
if (!anon.url().includes("/login")) throw new Error("Geschützte Seite ohne Login erreichbar");
step("Geschützte Seiten leiten ohne Anmeldung auf Login um");

await browser.close();
console.log(`\nE2E bestanden. Screenshots: ${OUT}`);
