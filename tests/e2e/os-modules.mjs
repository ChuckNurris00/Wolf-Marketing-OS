/**
 * End-to-End-Smoke der OS-Module (Masterauftrag) im echten Browser gegen laufende App + lokale Supabase.
 * Aufruf: BASE_URL=http://localhost:3000 SUPABASE_SECRET_KEY=… node tests/e2e/os-modules.mjs
 */
import { chromium } from "playwright-core";
import { execSync } from "node:child_process";
import { createHash, createHmac, randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const API = process.env.SUPABASE_URL ?? "http://127.0.0.1:54321";
const SECRET = process.env.SUPABASE_SECRET_KEY;
if (!SECRET) throw new Error("SUPABASE_SECRET_KEY setzen (lokal: npx supabase status)");
const DB = process.env.TEST_DATABASE_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const OUT = process.env.E2E_OUT ?? "/tmp/e2e-os";
mkdirSync(OUT, { recursive: true });
const run = randomUUID().slice(0, 6);
const email = `os-e2e-${run}@example.com`;
const password = `E2e-Passwort-${run}!`;
const token = `setup-${run}`;
const psql = (sql) => execSync(`psql "${DB}" -tAc "${sql.replace(/"/g, '\\"')}"`).toString().trim();
const step = (m) => console.log(`✓ ${m}`);

const res = await fetch(`${API}/auth/v1/admin/users`, {
  method: "POST", headers: { apikey: SECRET, authorization: `Bearer ${SECRET}`, "content-type": "application/json" },
  body: JSON.stringify({ email, password, email_confirm: true, user_metadata: { display_name: "OS-E2E" } }),
});
if (!res.ok) throw new Error(`Admin-User: ${res.status} ${await res.text()}`);
const org = psql("select id from organizations where legal_name = 'Wolf Pilotgruppe'");
psql(`insert into app.bootstrap_tokens (organization_id, token_sha256, expires_at) values ('${org}', '${createHash("sha256").update(token).digest("hex")}', now() + interval '1 hour')`);

const browser = await chromium.launch({ executablePath: process.env.CHROME ?? "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1360, height: 900 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const shot = (n) => page.screenshot({ path: `${OUT}/${n}.png`, fullPage: true });
const expectText = async (t) => {
  try { await page.getByText(t, { exact: false }).first().waitFor({ timeout: 15000 }); }
  catch (e) { await shot("fehler"); throw new Error(`Text "${t}" nicht gefunden auf ${page.url()}`); }
};

await page.goto(`${BASE}/app`);
await page.fill('input[name="email"]', email);
await page.fill('input[name="password"]', password);
await page.click('button[type="submit"]');
await page.waitForURL(/\/setup/);
await page.fill('input[name="token"]', token);
await page.click('button[type="submit"]');
await page.waitForURL(/\/app/);
const wse = psql("select id from companies where slug = 'wolf-smart-energy'");
await page.selectOption('aside select[name="company_id"]', wse);
await page.click('aside button:has-text("Firma wechseln")');
await page.waitForLoadState("networkidle");
await expectText("Kennzahlen letzte 30 Tage");
await expectText("Daten fehlen");
await shot("01-command-center");
step("Command Center mit Kennzahlen (fehlende Daten markiert)");

// Navigation §6: jede Seite lädt ohne Fehler
const pages = [["/app/command", "KI-Kommandozentrale"], ["/app/company", "Unternehmensgedächtnis"], ["/app/strategy", "Strategien"],
  ["/app/channels", "Channel Builder"], ["/app/content", "Content Studio"], ["/app/media", "Medienbibliothek"], ["/app/sales", "Verkaufschancen"],
  ["/app/agents", "Skill-Register"], ["/app/tasks", "Neuer Auftrag"], ["/app/costs", "Conversion-Rate"], ["/app/reports", "Archiv"],
  ["/app/integrations", "Integrationsregister"], ["/app/settings/autonomy", "Autonomie und Budgetmodus"]];
for (const [p, t] of pages) {
  const r = await page.goto(`${BASE}${p}`);
  if (!r.ok()) throw new Error(`${p} → HTTP ${r.status()}`);
  await expectText(t);
}
step(`Alle ${pages.length} Module der Navigation laden`);

// Unternehmensgedächtnis
await page.goto(`${BASE}/app/company`);
await page.selectOption('select[name="category"]', "leistung");
await page.locator('form:has(button:has-text("Speichern")) input[name="title"]').last().fill(`Wallbox-Installation ${run}`);
await page.locator('form:has(button:has-text("Speichern")) textarea[name="body"]').last().fill("Installation von Wallboxen inkl. Anmeldung beim Netzbetreiber.");
await page.locator('button:has-text("Speichern")').last().click();
await expectText("Eintrag gespeichert");
await page.click(`text=Wallbox-Installation ${run} >> xpath=ancestor::section//button[contains(., "Als Fakt bestätigen")]`);
await expectText("Als bestätigt markiert");
await shot("02-unternehmen");
step("Wissen anlegen, versionieren, bestätigen");

// Strategie + Ziel
await page.goto(`${BASE}/app/strategy`);
await page.locator('form:has(button:has-text("Speichern")) input[name="title"]').last().fill(`Strategie Flachdach ${run}`);
await page.locator('form:has(button:has-text("Speichern")) textarea[name="objective"]').last().fill("50 qualifizierte Leads in Sankt Augustin");
await page.locator('button:has-text("Speichern")').last().click();
await expectText("Strategie als Vorschlag gespeichert");
await page.click('button:has-text("Freigeben")');
await expectText("Strategie freigegeben");
step("Strategie vorschlagen und freigeben");

// Kanal + Channel Builder
await page.goto(`${BASE}/app/channels`);
await page.locator('form:has(button:has-text("Kanal anlegen")) input[name="label"]').last().fill(`Baumarkt-Aushang ${run}`);
await page.locator('form:has(button:has-text("Kanal anlegen")) input[name="capabilities"]').last().fill("aushang, flyer");
await page.click('button:has-text("Kanal anlegen")');
await expectText("Kanal angelegt");
step("Channel Builder: eigener Kanal");

// Menschliche Aufgabe: anlegen und mit Nachweis erledigen
await page.goto(`${BASE}/app/tasks`);
await page.locator('form:has(button:has-text("Auftrag anlegen")) input[name="title"]').last().fill(`Dachfotos liefern ${run}`);
await page.selectOption('select[name="kind"]', "human");
await page.click('button:has-text("Auftrag anlegen")');
await expectText("Auftrag angelegt");
await page.fill('input[name="note"]', "12 Fotos hochgeladen");
await page.click('button:has-text("Erledigt melden")');
await expectText("Fertiggestellt");
await shot("03-auftrag");
step("Menschliche Aufgabe mit Nachweis abgeschlossen (Zustandsmaschine)");

// KI-Agentenauftrag ohne Budget → Freigabe → blockiert (ehrlich)
await page.goto(`${BASE}/app/tasks`);
await page.locator('form:has(button:has-text("Auftrag anlegen")) input[name="title"]').last().fill(`Zielgruppenanalyse ${run}`);
await page.selectOption('select[name="agent_code"]', "strategie_analyst");
await page.click('button:has-text("Auftrag anlegen")');
await expectText("Freigabe ausstehend");
await page.click('button:has-text("Freigeben")');
await expectText("Blockiert");
step("KI-Auftrag: Stufe 2 → Freigabe; ohne KI-Budget blockiert statt Scheinerfolg");

// Kommandozentrale
await page.goto(`${BASE}/app/command`);
await page.fill('textarea[name="text"]', "Plane eine Kampagne für Flachdach-Eigentümer in Sankt Augustin");
await page.click('button:has-text("Senden")');
await expectText("Auftrag konnte nicht gestartet werden");
await shot("04-kommandozentrale");
step("Kommandozentrale: Anweisung gespeichert, ohne Budget klar blockiert");

// Testadapter Kaufmännisches OS
await page.goto(`${BASE}/app/integrations`);
await page.click('button:has-text("Testvorgang anlegen")');
await expectText("Testvorgang angelegt");
await page.selectOption('select[name="type"]', "order.won");
await page.fill('input[name="amount"]', "14900");
await page.click('button:has-text("Test-Event senden")');
await expectText("Test-Event verarbeitet");
await expectText("Gewonnen");
await shot("05-testadapter");
step("Testadapter: order.won als Testdaten verarbeitet");

// Verbindung anlegen, Geheimnisse einmalig, dann signierter Webhook-Eingang
await page.goto(`${BASE}/app/integrations`);
await page.locator('form:has(button:has-text("Verbindung anlegen")) input[name="label"]').last().fill(`KOS Test ${run}`);
await page.click('button:has-text("Verbindung anlegen")');
await expectText("Nur einmal sichtbar");
const txt = await page.locator("text=Webhook-Secret (HMAC)").first().innerText();
const secret = txt.split(":").pop().trim();
const connId = (await page.locator("text=Verbindungs-ID").first().innerText()).split(":").pop().trim();
await page.reload();
if (await page.getByText("Nur einmal sichtbar").count()) throw new Error("Geheimnisse nach Neuladen noch sichtbar");
const opp = psql(`select id from opportunities where company_id = '${wse}' and test_data order by created_at desc limit 1`);
const env = { id: randomUUID(), schemaVersion: "1.0", type: "invoice.issued", source: "kos", organizationId: org, companyId: wse,
  aggregateId: `R-${run}`, aggregateVersion: 1, occurredAt: new Date().toISOString(), correlationId: randomUUID(), testData: true,
  data: { invoiceId: `R-${run}`, opportunityId: opp, netAmount: { amountMicros: "14900000000", currency: "EUR" } } };
const body = JSON.stringify(env);
const ts = String(Math.floor(Date.now() / 1000));
const post = (sig) => fetch(`${BASE}/webhooks/v1/${connId}/events`, { method: "POST", headers: { "content-type": "application/json", "x-os-timestamp": ts, "x-os-signature": sig }, body });
const ok = await post(createHmac("sha256", secret).update(`${ts}.${body}`).digest("hex"));
if (ok.status !== 202) throw new Error(`Webhook erwartet 202, war ${ok.status} ${await ok.text()}`);
const dup = await post(createHmac("sha256", secret).update(`${ts}.${body}`).digest("hex"));
if (dup.status !== 200) throw new Error(`Duplikat erwartet 200, war ${dup.status}`);
const bad = await post("00".repeat(32));
if (bad.status !== 401) throw new Error(`Falsche Signatur erwartet 401, war ${bad.status}`);
step("Webhook-Eingang: 202 neu, 200 Duplikat, 401 falsche Signatur; Geheimnisse nur einmal sichtbar");

// Bericht
await page.goto(`${BASE}/app/reports`);
await page.click('button:has-text("Jetzt erstellen")');
await expectText("Bericht erstellt");
await expectText("Kritische Punkte");
await shot("06-bericht");
step("Managementbericht erstellt");

// Autonomie
await page.goto(`${BASE}/app/settings/autonomy`);
await page.selectOption('select[name="scope_kind"]', "channel");
await page.fill('input[name="scope_ref"]', "seo");
await page.selectOption('select[name="autonomy"]', "3");
await page.locator('button:has-text("Speichern")').last().click();
await expectText("Regel gespeichert");
step("Autonomieregel gespeichert (versioniert, protokolliert)");

// Medien-Upload
const png = Buffer.from("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360000002000154a24f5d0000000049454e44ae426082", "hex");
writeFileSync(`${OUT}/pixel.png`, png);
await page.goto(`${BASE}/app/media`);
await page.setInputFiles('input[type="file"]', `${OUT}/pixel.png`);
await page.fill('input[name="rights_owner"]', "Wolf Smart Energy");
await page.click('button:has-text("Hochladen")');
await expectText("Hochgeladen");
await expectText("pixel.png");
await shot("07-medien");
step("Medien-Upload in privaten Speicher mit Rechteangaben");

// Datenexport
const exp = await page.request.get(`${BASE}/api/export/${wse}`);
if (exp.status() !== 200 || (await exp.json()).format !== "mso-export-1") throw new Error("Export fehlgeschlagen");
step("Firmen-Datenexport (JSON)");

await page.goto(`${BASE}/app/costs?tests=1`);
await expectText("Gewonnene Aufträge");
await shot("08-controlling");

if (errors.length) throw new Error(`Seitenfehler: ${errors.join(" | ")}`);
await browser.close();
console.log(`\nOS-E2E bestanden. Screenshots: ${OUT}`);
