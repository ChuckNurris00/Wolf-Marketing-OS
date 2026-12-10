/**
 * KOS-Integrationstests gegen echte Postgres-Migrationen (gemeinsamer Plattformkern + KOS 0101–0103).
 * Prozess: Kalkulation -> Angebot -> Freigabe -> Annahme -> Auftrag -> Leistungsnachweis -> Rechnung -> Zahlung -> Storno
 * Plus: Mandantentrennung, Vier-Augen + Owner-Uebersteuerung, Sperren, Doppelabrechnung, API/Webhook, letzter Owner.
 */
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import type { Client } from "pg";
import { randomUUID, createHmac } from "node:crypto";
import { connect, createAuthUser, asUser, sha256 } from "./helpers";

let db: Client;
const run = randomUUID().slice(0, 8);
let ownerAuth: string, otherAuth: string, reviewerAuth: string, opsAuth: string;
let org: string, miet: string, rein: string, foreignOrg: string;
let tax: string, cust: string, item: string, calc: string, quote: string, order: string, invoice: string;

const q = async (sql: string, params: unknown[] = []) => (await db.query(sql, params)).rows;
const as = <T>(auth: string | null, fn: () => Promise<T>, commit = true) => asUser(db, auth, fn, commit);
const one = async (auth: string, sql: string, params: unknown[] = []) => (await as(auth, () => q(sql, params)))[0];

beforeAll(async () => {
  db = await connect();
  ownerAuth = await createAuthUser(db, `kos-owner-${run}@example.com`);
  otherAuth = await createAuthUser(db, `kos-other-${run}@example.com`);
  reviewerAuth = await createAuthUser(db, `kos-reviewer-${run}@example.com`);
  opsAuth = await createAuthUser(db, `kos-ops-${run}@example.com`);
  org = (await q(`select id from organizations where legal_name = 'Wolf Pilotgruppe'`))[0].id;
  miet = (await q(`select id from companies where slug = 'wolf-mietservice'`))[0].id;
  rein = (await q(`select id from companies where slug = 'wolf-reinigungsservice'`))[0].id;
  await q(`insert into app.bootstrap_tokens (organization_id, token_sha256, expires_at) values ($1, $2, now() + interval '1 hour')`,
    [org, sha256(`kos-token-${run}`)]);
  await as(ownerAuth, () => q(`select bootstrap_claim($1)`, [`kos-token-${run}`]));
  await as(ownerAuth, () => q(`select grant_company_access($1, $2, 'reviewer')`, [miet, `kos-reviewer-${run}@example.com`]));
  await as(ownerAuth, () => q(`select grant_company_access($1, $2, 'operations')`, [miet, `kos-ops-${run}@example.com`]));
  foreignOrg = (await q(`insert into organizations (legal_name) values ($1) returning id`, [`KOS Fremd ${run}`]))[0].id;
  const fc = (await q(`insert into companies (organization_id, name, legal_controller, slug) values ($1,'Fremd','x',$2) returning id`,
    [foreignOrg, `kos-fremd-${run}`]))[0].id;
  const other = (await q(`select id from users where auth_user_id = $1`, [otherAuth]))[0].id;
  const owner = (await q(`select id from roles where code = 'owner'`))[0].id;
  await q(`insert into organization_memberships (organization_id, user_id, role_id) values ($1,$2,$3)`, [foreignOrg, other, owner]);
  await q(`insert into company_memberships (organization_id, company_id, user_id, role_id) values ($1,$2,$3,$4)`, [foreignOrg, fc, other, owner]);
});
afterAll(async () => { await db.end(); });

describe("Einrichtung und Stammdaten", () => {
  it("Owner richtet Mietservice ein: Einstellungen leer (nichts erfunden), Nummernkreise angelegt", async () => {
    await as(ownerAuth, () => q(`select kos_ensure_settings($1)`, [miet]));
    const s = await one(ownerAuth, `select legal_name, tax_number, payment_terms_days, autonomy from kos_company_settings where company_id = $1`, [miet]);
    expect(s.legal_name).toBeNull();
    expect(s.tax_number).toBeNull();
    expect(s.payment_terms_days).toBeNull();
    expect(Object.values(s.autonomy)).toEqual(["human", "human", "human", "human"]);
    const r = await as(ownerAuth, () => q(`select doc_type, prefix from kos_number_ranges where company_id = $1 order by doc_type`, [miet]));
    expect(r.map((x) => x.doc_type)).toEqual(["credit_note", "invoice", "order", "quote"]);
  });

  it("Automatische Freigabe kann nicht eingeschaltet werden (KOS-011)", async () => {
    await expect(q(`update kos_company_settings set autonomy = '{"quote":"auto"}' where company_id = $1`, [miet]))
      .rejects.toThrow(/noch nicht freigeschaltet/);
  });

  it("Steuersatz wird vom Nutzer angelegt; Kunde, Leistung", async () => {
    tax = (await one(ownerAuth, `insert into kos_tax_rates (organization_id, company_id, label, rate_percent) values ($1,$2,'Testsatz',19) returning id`, [org, miet])).id;
    cust = (await one(ownerAuth, `insert into kos_customers (organization_id, company_id, name, street, postal_code, city) values ($1,$2,'Testkunde GmbH','Teststr. 1','00000','Teststadt') returning id`, [org, miet])).id;
    item = (await one(ownerAuth, `insert into kos_items (organization_id, company_id, name, kind, unit, cost_cents, price_cents, min_price_cents, default_tax_rate_id) values ($1,$2,'Testgerät Miete','rental','Tag',4000,9000,6000,$3) returning id`, [org, miet, tax])).id;
    expect(cust && item && tax).toBeTruthy();
  });

  it("Mandantentrennung: Fremder sieht und schreibt nichts im Mietservice", async () => {
    expect(await as(otherAuth, () => q(`select id from kos_customers where company_id = $1`, [miet]))).toHaveLength(0);
    await expect(as(otherAuth, () => q(`insert into kos_customers (organization_id, company_id, name) values ($1,$2,'Hack')`, [org, miet])))
      .rejects.toThrow(/row-level security/);
    await expect(as(otherAuth, () => q(`select kos_dashboard($1)`, [miet]))).rejects.toThrow(/Keine Berechtigung/);
  });

  it("Firmenübergreifende Referenz ist unmöglich (Angebot in Reinigung mit Kunde aus Mietservice)", async () => {
    await expect(as(ownerAuth, () => q(`insert into kos_quotes (organization_id, company_id, customer_id, title) values ($1,$2,$3,'x')`, [org, rein, cust])))
      .rejects.toThrow(/foreign key/);
  });

  it("Lesende Rolle (Reviewer) kann keine Stammdaten anlegen", async () => {
    await expect(as(reviewerAuth, () => q(`insert into kos_customers (organization_id, company_id, name) values ($1,$2,'x')`, [org, miet])))
      .rejects.toThrow(/row-level security/);
  });
});

describe("Kalkulation (deterministisch)", () => {
  it("Zuschlagskalkulation rechnet nachvollziehbar", async () => {
    calc = (await one(opsAuth, `insert into kos_calculations (organization_id, company_id, customer_id, title, overhead_pct, risk_pct, margin_pct) values ($1,$2,$3,'Testkalkulation',10,5,20) returning id`, [org, miet, cust])).id;
    await as(opsAuth, () => q(`insert into kos_calc_lines (organization_id, company_id, calculation_id, position, item_id, description, quantity, unit, unit_cost_cents) values ($1,$2,$3,1,$4,'Gerät 3 Tage',3,'Tag',4000)`, [org, miet, calc, item]));
    await as(opsAuth, () => q(`insert into kos_calc_lines (organization_id, company_id, calculation_id, position, description, quantity, unit, unit_cost_cents, unit_price_cents, tax_rate_id) values ($1,$2,$3,2,'Lieferung',1,'pausch.',2000,5000,$4)`, [org, miet, calc, tax]));
    const r = (await one(opsAuth, `select kos_calculation_result($1) r`, [calc])).r;
    // Einzelkosten 12000+2000=14000; GK 10% =1400; Wagnis 5% von 15400 = 770; Selbstkosten 16170; Ziel +20% = 19404
    expect(r.direct_cost).toBe(14000);
    expect(r.overhead).toBe(1400);
    expect(r.risk).toBe(770);
    expect(r.cost_price).toBe(16170);
    expect(r.target_net).toBe(19404);
    // Faktor 19404/14000 = 1.386; Gerät 4000*1.386=5544 je Tag (unter Mindestpreis 6000) ; Lieferung manuell 5000
    expect(r.lines[0].suggested_unit).toBe(5544);
    expect(r.lines[0].below_min).toBe(true);
    expect(r.offer_net).toBe(3 * 5544 + 5000);
    expect(r.below_cost).toBe(false);
  });

  it("Angebot aus Kalkulation übernimmt Preise und Steuersätze", async () => {
    quote = (await one(opsAuth, `select kos_create_quote_from_calculation($1) id`, [calc])).id;
    const lines = await as(opsAuth, () => q(`select unit_price_cents, tax_rate_percent from kos_lines where quote_id = $1 order by position`, [quote]));
    expect(lines.map((l) => Number(l.unit_price_cents))).toEqual([5544, 5000]);
    expect(lines.map((l) => Number(l.tax_rate_percent))).toEqual([19, 19]);
  });
});

describe("Angebot mit Human Approval, Vier-Augen und Owner-Übersteuerung", () => {
  let ap: string;
  it("Einreichung berechnet Summen, markiert Risiken und sperrt den Entwurf", async () => {
    ap = (await one(opsAuth, `select kos_request_approval('quote', $1) id`, [quote])).id;
    const a = await one(ownerAuth, `select risk_flags, summary from kos_approvals where id = $1`, [ap]);
    expect(a.risk_flags).toContain("below_min_price");
    expect(a.summary.net).toBe(21632);
    expect(a.summary.tax).toBe(4110); // 21632 * 19% = 4110.08
    expect(a.summary.gross).toBe(25742);
    await expect(as(opsAuth, () => q(`update kos_lines set unit_price_cents = 1 where quote_id = $1`, [quote]))).rejects.toThrow(/gesperrt/);
    await expect(as(opsAuth, () => q(`update kos_quotes set title = 'x' where id = $1`, [quote]))).rejects.toThrow(/nicht im Entwurf/);
  });

  it("Auftragsabwicklung (ohne Freigaberecht) kann nicht freigeben", async () => {
    await expect(as(opsAuth, () => q(`select kos_decide_approval($1,'approved')`, [ap]))).rejects.toThrow(/Keine Freigabeberechtigung/);
  });

  it("Vier-Augen: Antragsteller darf nicht selbst; Owner übersteuert mit Begründung", async () => {
    await q(`update kos_company_settings set four_eyes = true where company_id = $1`, [miet]);
    const ap2Quote = (await one(ownerAuth, `select kos_quote_new_version($1) id`, [quote]).catch(() => null));
    expect(ap2Quote).toBeNull(); // neue Version erst nach Freigabe
    // Owner reicht selbst etwas ein -> darf nicht selbst freigeben
    await as(ownerAuth, () => q(`select kos_withdraw_approval($1)`, [ap]));
    const ap3 = (await one(ownerAuth, `select kos_request_approval('quote', $1) id`, [quote])).id;
    await expect(as(ownerAuth, () => q(`select kos_decide_approval($1,'approved')`, [ap3]))).rejects.toThrow(/Vier-Augen/);
    await expect(as(ownerAuth, () => q(`select kos_override_approval($1,'approved','kurz')`, [ap3]))).rejects.toThrow(/Begründung/);
    await expect(as(reviewerAuth, () => q(`select kos_override_approval($1,'approved','Reviewer will übersteuern')`, [ap3]))).rejects.toThrow(/Inhaber/);
    await as(ownerAuth, () => q(`select kos_override_approval($1,'approved','Zweite Person im Urlaub, Preis geprüft')`, [ap3]));
    const qq = await one(ownerAuth, `select status, number from kos_quotes where id = $1`, [quote]);
    expect(qq.status).toBe("approved");
    expect(qq.number).toMatch(/^AN-\d{5}$/);
    const audit = await one(ownerAuth, `select action, metadata from audit_logs where subject_id = $1 and action like 'kos.approval.override%'`, [quote]);
    expect(audit.metadata.override).toBe(true);
    await q(`update kos_company_settings set four_eyes = false where company_id = $1`, [miet]);
  });

  it("Versand wird markiert, Kunde nimmt an (mit Namen), Auftrag entsteht genau einmal", async () => {
    await as(opsAuth, () => q(`select kos_quote_mark_sent($1,'E-Mail')`, [quote]));
    await expect(as(opsAuth, () => q(`select kos_quote_record_decision($1,'accepted')`, [quote]))).rejects.toThrow(/wer auf Kundenseite/);
    await as(opsAuth, () => q(`select kos_quote_record_decision($1,'accepted','Max Test','telefonisch bestätigt')`, [quote]));
    order = (await one(opsAuth, `select kos_create_order_from_quote($1) id`, [quote])).id;
    await expect(as(opsAuth, () => q(`select kos_create_order_from_quote($1)`, [quote]))).rejects.toThrow(/bereits ein Auftrag/);
    const o = await one(opsAuth, `select number, status from kos_orders where id = $1`, [order]);
    expect(o.number).toMatch(/^AU-/);
    expect(o.status).toBe("open");
  });
});

describe("Leistungsnachweis und Abschluss (KOS-016)", () => {
  let rec: string;
  it("Abschluss ohne abgenommenen Nachweis ist gesperrt", async () => {
    await as(opsAuth, () => q(`select kos_set_order_status($1,'in_progress')`, [order]));
    await expect(as(opsAuth, () => q(`select kos_set_order_status($1,'completed')`, [order]))).rejects.toThrow(/Leistungsnachweis/);
  });
  it("Nachweis einreichen, Prüfer nimmt ab, Auftrag abschließen", async () => {
    rec = (await one(opsAuth, `insert into kos_service_records (organization_id, company_id, order_id, performed_on, hours, description, checklist) values ($1,$2,$3,current_date,2,'Gerät geliefert und abgeholt','[{"label":"Übergabe","done":true}]') returning id`, [org, miet, order])).id;
    await as(opsAuth, () => q(`select kos_submit_service_record($1)`, [rec]));
    await expect(as(opsAuth, () => q(`select kos_decide_service_record($1,'accepted')`, [rec]))).rejects.toThrow(/Abnahmeberechtigung/);
    await as(reviewerAuth, () => q(`select kos_decide_service_record($1,'accepted','Max Test')`, [rec]));
    await as(opsAuth, () => q(`select kos_set_order_status($1,'completed')`, [order]));
    expect((await one(opsAuth, `select status from kos_orders where id = $1`, [order])).status).toBe("completed");
  });
});

describe("Rechnung, Zahlung, Storno (KOS-017/018)", () => {
  it("Schlussrechnung: Pflichtangaben werden geprüft statt erfunden", async () => {
    invoice = (await one(ownerAuth, `select kos_create_invoice_from_order($1,'final') id`, [order])).id;
    await expect(as(ownerAuth, () => q(`select kos_create_invoice_from_order($1,'final')`, [order]))).rejects.toThrow(/Doppelabrechnung/);
    await expect(as(ownerAuth, () => q(`select kos_request_approval('invoice',$1)`, [invoice]))).rejects.toThrow(/Firmenname.*Firmenanschrift.*Steuernummer.*Fälligkeit/);
    await as(ownerAuth, () => q(`update kos_company_settings set legal_name='Test Firma', street='A 1', postal_code='00000', city='B', tax_number='TEST-123', payment_terms_days=14 where company_id=$1`, [miet]));
  });
  it("Rechnung wird erst mit Freigabe gestellt, Nummer lückenlos, Auftrag abgerechnet", async () => {
    const ap = (await one(ownerAuth, `select kos_request_approval('invoice',$1) id`, [invoice])).id;
    await as(ownerAuth, () => q(`select kos_decide_approval($1,'approved')`, [ap]));
    const i = await one(ownerAuth, `select number, status, gross_cents, due_date - issue_date as days, issuer_snapshot from kos_invoices where id = $1`, [invoice]);
    expect(i.number).toMatch(/^RE-00001$/);
    expect(i.status).toBe("issued");
    expect(Number(i.gross_cents)).toBe(25742);
    expect(i.days).toBe(14);
    expect(i.issuer_snapshot.legal_name).toBe("Test Firma");
    expect((await one(ownerAuth, `select status from kos_orders where id = $1`, [order])).status).toBe("invoiced");
    await expect(as(ownerAuth, () => q(`update kos_lines set quantity = 99 where invoice_id = $1`, [invoice]))).rejects.toThrow(/unveränderlich/);
  });
  it("Zahlungen: Teil, Überzahlung abgewiesen, Rest -> bezahlt", async () => {
    await as(ownerAuth, () => q(`select kos_record_payment($1, 10000, current_date, 'Überweisung', 'Test')`, [invoice]));
    await expect(as(ownerAuth, () => q(`select kos_record_payment($1, 999999, current_date)`, [invoice]))).rejects.toThrow(/übersteigt/);
    await as(ownerAuth, () => q(`select kos_record_payment($1, 15742, current_date)`, [invoice]));
    expect((await one(ownerAuth, `select status from kos_invoices where id = $1`, [invoice])).status).toBe("paid");
  });
  it("Storno über Stornorechnung; Original bleibt, wird storniert; Auftrag wieder abrechenbar", async () => {
    const cn = (await one(ownerAuth, `select kos_create_credit_note($1,'Testkorrektur') id`, [invoice])).id;
    const ap = (await one(ownerAuth, `select kos_request_approval('invoice',$1) id`, [cn])).id;
    await as(ownerAuth, () => q(`select kos_decide_approval($1,'approved')`, [ap]));
    const c = await one(ownerAuth, `select number, gross_cents from kos_invoices where id = $1`, [cn]);
    expect(c.number).toMatch(/^GS-/);
    expect(Number(c.gross_cents)).toBe(-25742);
    expect((await one(ownerAuth, `select status from kos_invoices where id = $1`, [invoice])).status).toBe("cancelled");
    expect((await one(ownerAuth, `select status from kos_orders where id = $1`, [order])).status).toBe("completed");
  });
});

describe("Schnittstelle zum Marketing & Sales OS (KOS-030)", () => {
  let key: string, conn: string, secret: string;
  it("API-Schlüssel nur für Admins; Intake legt Kunde und Kalkulationsentwurf an (idempotent)", async () => {
    await expect(as(opsAuth, () => q(`select kos_create_api_key($1,'x')`, [miet]))).rejects.toThrow(/Keine Berechtigung/);
    const k = (await one(ownerAuth, `select kos_create_api_key($1,'MSO') k`, [miet])).k;
    key = k.api_key; conn = k.connection_id; secret = k.webhook_secret;
    const payload = { external_ref: randomUUID(), customer: { name: "API Kunde" }, request: { title: "Anfrage Test" } };
    const a = (await as(null, () => q(`select kos_api_intake($1,$2) r`, [key, payload])))[0].r;
    const b = (await as(null, () => q(`select kos_api_intake($1,$2) r`, [key, payload])))[0].r;
    expect(a).toEqual(b);
    await expect(as(null, () => q(`select kos_api_intake('falsch',$1)`, [payload]))).rejects.toThrow(/ungültig/);
    const ev = (await as(null, () => q(`select kos_api_events($1,0,500) r`, [key])))[0].r;
    expect(ev.map((e: { type: string }) => e.type)).toEqual(expect.arrayContaining(["quote.approved", "order.created", "invoice.issued", "request.received"]));
  });
  it("Signierter Webhook quote.requested: gültig 202, Duplikat 200, falsche Signatur 401, falsche Firma 403", async () => {
    const env = { id: randomUUID(), schemaVersion: "1.0", type: "quote.requested", source: "Marketing OS", organizationId: org,
      companyId: miet, aggregateId: "x", aggregateVersion: 1, occurredAt: new Date().toISOString(), correlationId: randomUUID(),
      testData: false, data: { opportunityId: randomUUID(), requestId: randomUUID() } };
    const body = JSON.stringify(env);
    const ts = String(Math.floor(Date.now() / 1000));
    const sig = createHmac("sha256", secret).update(`${ts}.${body}`).digest("hex");
    const r1 = (await as(null, () => q(`select kos_webhook_receive($1,$2,$3,$4) r`, [conn, ts, sig, body])))[0].r;
    expect(r1.status).toBe(202);
    expect(r1.calculation_id).toBeTruthy();
    const r2 = (await as(null, () => q(`select kos_webhook_receive($1,$2,$3,$4) r`, [conn, ts, sig, body])))[0].r;
    expect(r2).toMatchObject({ status: 200, duplicate: true });
    const r3 = (await as(null, () => q(`select kos_webhook_receive($1,$2,$3,$4) r`, [conn, ts, "00", body])))[0].r;
    expect(r3.status).toBe(401);
    const bad = JSON.stringify({ ...env, id: randomUUID(), companyId: rein });
    const sig2 = createHmac("sha256", secret).update(`${ts}.${bad}`).digest("hex");
    const r4 = (await as(null, () => q(`select kos_webhook_receive($1,$2,$3,$4) r`, [conn, ts, sig2, bad])))[0].r;
    expect(r4.status).toBe(403);
  });
  it("anon hat keinen Tabellenzugriff auf KOS-Daten", async () => {
    await expect(as(null, () => q(`select * from kos_customers`))).rejects.toThrow(/permission denied/);
  });
});

describe("Handlungsfähigkeit (KOS-006)", () => {
  it("Der letzte aktive Inhaber kann nicht entfernt werden", async () => {
    const owner = (await q(`select id from users where auth_user_id = $1`, [ownerAuth]))[0].id;
    // Es gibt in der Testdatenbank evtl. weitere Owner aus anderen Läufen; daher eigene Firma prüfen
    const fo = (await q(`select cm.id from company_memberships cm join users u on u.id = cm.user_id where u.auth_user_id = $1`, [otherAuth]))[0].id;
    await expect(q(`update company_memberships set status = 'revoked' where id = $1`, [fo])).rejects.toThrow(/letzte aktive Inhaber/);
    expect(owner).toBeTruthy();
  });
});
