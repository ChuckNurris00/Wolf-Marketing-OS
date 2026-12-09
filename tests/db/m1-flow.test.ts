/**
 * Integrationstests gegen echte Postgres/Supabase-Migrationen (lokaler Stack).
 * Prueft: Mandantentrennung (RLS + zusammengesetzte FKs), Bootstrap, Freigabe an Version/Ziel,
 * oeffentliche Leadannahme, Scoring, Budgetreservierung, Worker-Lease, Rechteentzug.
 */
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import type { Client } from "pg";
import { randomUUID } from "node:crypto";
import { connect, createAuthUser, asUser, asService, sha256 } from "./helpers";

let db: Client;
const run = randomUUID().slice(0, 8);
let ownerAuth: string, otherAuth: string, reviewerAuth: string;
let pilotOrg: string, wse: string, miet: string, foreignOrg: string, foreignCompany: string;
let campaignId: string, lpAssetId: string, lpId: string, slug: string, code: string;

const q = async (sql: string, params: unknown[] = []) => (await db.query(sql, params)).rows;

beforeAll(async () => {
  db = await connect();
  ownerAuth = await createAuthUser(db, `owner-${run}@example.com`);
  otherAuth = await createAuthUser(db, `other-${run}@example.com`);
  reviewerAuth = await createAuthUser(db, `reviewer-${run}@example.com`);
  pilotOrg = (await q(`select id from organizations where legal_name = 'Wolf Pilotgruppe'`))[0].id;
  wse = (await q(`select id from companies where slug = 'wolf-smart-energy'`))[0].id;
  miet = (await q(`select id from companies where slug = 'wolf-mietservice'`))[0].id;
  await q(`insert into app.bootstrap_tokens (organization_id, token_sha256, expires_at) values ($1, $2, now() + interval '1 hour')`,
    [pilotOrg, sha256(`token-${run}`)]);
  // Fremde Organisation mit eigener Firma und eigenem Nutzer
  foreignOrg = (await q(`insert into organizations (legal_name) values ($1) returning id`, [`Fremd ${run}`]))[0].id;
  foreignCompany = (await q(`insert into companies (organization_id, name, legal_controller, slug) values ($1, 'Fremdfirma', 'x', $2) returning id`,
    [foreignOrg, `fremd-${run}`]))[0].id;
  const other = (await q(`select id from users where auth_user_id = $1`, [otherAuth]))[0].id;
  const mm = (await q(`select id from roles where code = 'marketing_manager'`))[0].id;
  await q(`insert into organization_memberships (organization_id, user_id, role_id) values ($1,$2,$3)`, [foreignOrg, other, mm]);
  await q(`insert into company_memberships (organization_id, company_id, user_id, role_id) values ($1,$2,$3,$4)`,
    [foreignOrg, foreignCompany, other, mm]);
});

afterAll(async () => {
  await db.end();
});

describe("Bootstrap und Scope", () => {
  it("ohne Mitgliedschaft sieht ein Nutzer keine Firma", async () => {
    const rows = await asUser(db, ownerAuth, () => q(`select id from companies`));
    expect(rows).toHaveLength(0);
  });

  it("falscher Bootstrap-Code wird abgelehnt", async () => {
    await expect(asUser(db, ownerAuth, () => q(`select bootstrap_claim('falsch')`))).rejects.toThrow(/ungueltig/);
  });

  it("Bootstrap-Code macht den Nutzer zum Owner aller Pilotfirmen, nur einmal", async () => {
    await asUser(db, ownerAuth, () => q(`select bootstrap_claim($1)`, [`token-${run}`]), true);
    const rows = await asUser(db, ownerAuth, () => q(`select slug from companies where organization_id = $1 order by slug`, [pilotOrg]));
    expect(rows.map((r) => r.slug)).toEqual(["gw-digital", "wolf-mietservice", "wolf-reinigungsservice", "wolf-smart-energy"]);
    await expect(asUser(db, otherAuth, () => q(`select bootstrap_claim($1)`, [`token-${run}`]))).rejects.toThrow(/bereits verwendet/);
  });

  it("fremder Nutzer sieht nur seine eigene Firma", async () => {
    const rows = await asUser(db, otherAuth, () => q(`select id from companies`));
    expect(rows.map((r) => r.id)).toEqual([foreignCompany]);
  });

  it("anon hat keinen Tabellenzugriff", async () => {
    await expect(asUser(db, null, () => q(`select * from leads`))).rejects.toThrow(/permission denied/);
    await expect(asUser(db, null, () => q(`select * from companies`))).rejects.toThrow(/permission denied/);
  });
});

describe("Kampagne, Content, Freigabe, Veroeffentlichung", () => {
  it("Owner legt Kampagne an; Fremder kann in WSE nichts anlegen", async () => {
    campaignId = await asUser(db, ownerAuth, async () =>
      (await q(`insert into campaigns (organization_id, company_id, name, objective) values ($1,$2,'Daimlerstrasse Test','PV-Beratung anfragen') returning id`,
        [pilotOrg, wse]))[0].id, true);
    expect(campaignId).toBeTruthy();
    await expect(asUser(db, otherAuth, () =>
      q(`insert into campaigns (organization_id, company_id, name, objective) values ($1,$2,'Hack','x')`, [pilotOrg, wse]))
    ).rejects.toThrow(/row-level security/);
    const seen = await asUser(db, otherAuth, () => q(`select id from campaigns where id = $1`, [campaignId]));
    expect(seen).toHaveLength(0);
  });

  it("zusammengesetzter FK verhindert Querbezug zwischen Firmen derselben Organisation", async () => {
    await expect(q(`insert into content_assets (organization_id, company_id, campaign_id, kind, name) values ($1,$2,$3,'text','x')`,
      [pilotOrg, miet, campaignId])).rejects.toThrow(/foreign key/);
  });

  it("unvollstaendige Landingpage kann nicht zur Freigabe", async () => {
    await expect(asUser(db, ownerAuth, async () => {
      const a = (await q(`select create_asset($1,'landingpage','LP',$2,$3) as id`, [campaignId, { headline: "Nur Titel" }, `bad-${run}`]))[0].id;
      const v = (await q(`select active_version_id from content_assets where id = $1`, [a]))[0].active_version_id;
      await q(`select request_approval($1,'landingpage.publish')`, [v]);
    })).rejects.toThrow(/offene Pruefpunkte/);
  });

  it("Garantie-Aussagen werden bei der Pruefung markiert", async () => {
    const report = await asUser(db, ownerAuth, async () => {
      const a = (await q(`select create_asset($1,'text','Claim',$2) as id`, [campaignId, { text: "Garantiert 100% Rendite" }]))[0].id;
      return (await q(`select v.validation_report from content_versions v join content_assets a on a.active_version_id = v.id where a.id = $1`, [a]))[0].validation_report;
    });
    expect(JSON.stringify(report)).toMatch(/Garantie/);
  });

  it("Freigabe ist an Version gebunden; neue Version braucht neue Freigabe", async () => {
    slug = `daimler-${run}`;
    const body = {
      headline: "Flachdach in der Daimlerstrasse? Wir pruefen die PV-Moeglichkeit.",
      cta: "Beratung anfragen",
      legal: { responsible: "Wolf Smart Energy (Testangabe)", imprint_text: "Test", privacy_text: "Test" },
    };
    await asUser(db, ownerAuth, async () => {
      lpAssetId = (await q(`select create_asset($1,'landingpage','Landingpage Daimlerstrasse',$2,$3) as id`, [campaignId, body, slug]))[0].id;
      lpId = (await q(`select id from landing_pages where asset_id = $1`, [lpAssetId]))[0].id;
    }, true);
    // Ohne Freigabe keine Veroeffentlichung
    await expect(asUser(db, ownerAuth, () => q(`select publish_landing_page($1)`, [lpId]))).rejects.toThrow(/Keine gueltige Freigabe/);
    // Freigabe beantragen und erteilen
    const v1 = (await q(`select active_version_id from content_assets where id = $1`, [lpAssetId]))[0].active_version_id;
    const ap = await asUser(db, ownerAuth, async () => (await q(`select request_approval($1,'landingpage.publish') as id`, [v1]))[0].id, true);
    await asUser(db, ownerAuth, () => q(`select decide_approval($1,'approved','ok')`, [ap]), true);
    // Danach neue Version -> alte Freigabe passt nicht mehr
    await asUser(db, ownerAuth, () => q(`select create_content_version($1,$2)`, [lpAssetId, { ...body, cta: "Jetzt anfragen" }]), true);
    await expect(asUser(db, ownerAuth, () => q(`select publish_landing_page($1)`, [lpId]))).rejects.toThrow(/Keine gueltige Freigabe/);
    // Neue Freigabe fuer neue Version
    const v2 = (await q(`select active_version_id from content_assets where id = $1`, [lpAssetId]))[0].active_version_id;
    const ap2 = await asUser(db, ownerAuth, async () => (await q(`select request_approval($1,'landingpage.publish') as id`, [v2]))[0].id, true);
    await asUser(db, ownerAuth, () => q(`select decide_approval($1,'approved',null)`, [ap2]), true);
    await asUser(db, ownerAuth, () => q(`select publish_landing_page($1)`, [lpId]), true);
    const lp = (await q(`select status, published_version_id from landing_pages where id = $1`, [lpId]))[0];
    expect(lp.status).toBe("published");
    expect(lp.published_version_id).toBe(v2);
    const self = (await q(`select self_approved from approvals where id = $1`, [ap2]))[0].self_approved;
    expect(self).toBe(true);
  });

  it("Content-Versionen sind unveraenderlich", async () => {
    await expect(q(`update content_versions set body = '{}' where asset_id = $1`, [lpAssetId])).rejects.toThrow(/unveraenderlich/);
  });

  it("Vier-Augen-Prinzip blockiert Selbstfreigabe, wenn aktiviert", async () => {
    await q(`update company_features set enabled = true where company_id = $1 and feature_key = 'approval.four_eyes'`, [wse]);
    try {
      await expect(asUser(db, ownerAuth, async () => {
        const a = (await q(`select create_asset($1,'landingpage','LP4',$2,$3) as id`, [campaignId,
          { headline: "H", cta: "C", legal: { responsible: "R", imprint_text: "I", privacy_text: "P" } }, `vier-${run}`]))[0].id;
        const v = (await q(`select active_version_id from content_assets where id = $1`, [a]))[0].active_version_id;
        const ap = (await q(`select request_approval($1,'landingpage.publish') as id`, [v]))[0].id;
        await q(`select decide_approval($1,'approved',null)`, [ap]);
      })).rejects.toThrow(/Vier-Augen/);
    } finally {
      await q(`update company_features set enabled = false where company_id = $1 and feature_key = 'approval.four_eyes'`, [wse]);
    }
  });

  it("gesperrte Vertriebsfunktionen lassen sich nicht aktivieren", async () => {
    await expect(q(`update company_features set enabled = true where company_id = $1 and feature_key = 'outbound.send'`, [wse]))
      .rejects.toThrow(/gesperrt/);
  });
});

describe("Oeffentlicher Pfad: QR, Landingpage, Lead, Scoring", () => {
  it("QR-Code loest auf veroeffentlichte Seite auf und zaehlt Scan", async () => {
    code = await asUser(db, ownerAuth, async () => (await q(`select create_tracking_link($1,'print','flyer-a5') as c`, [lpId]))[0].c, true);
    const r = await asUser(db, null, async () => (await q(`select resolve_tracking_code($1) as r`, [code]))[0].r, true);
    expect(r).toEqual({ ok: true, slug });
    const bad = await asUser(db, null, async () => (await q(`select resolve_tracking_code('ZZZZZZZZ') as r`))[0].r);
    expect(bad).toEqual({ ok: false });
  });

  it("anon liest nur die freigegebene Version", async () => {
    const page = await asUser(db, null, async () => (await q(`select public_landing_page($1, false) as p`, [slug]))[0].p);
    expect(page.body.cta).toBe("Jetzt anfragen");
    expect(page.version).toBe(2);
  });

  it("Lead wird angenommen, verschluesselt gespeichert und deterministisch bewertet", async () => {
    const res = await asUser(db, null, async () => (await q(`select submit_lead($1,$2,$3) as r`, [slug, {
      name: "Erika Muster", email: `lead-${run}@example.com`, postal_code: "53757", pv_consultation: "ja",
      flat_roof: "ja", timeframe: "6-12", privacy_ack: true,
    }, code]))[0].r, true);
    expect(res).toEqual({ ok: true });
    const lead = (await q(`select l.*, c.email_ciphertext from leads l join contacts c on c.id = l.contact_id where l.landing_page_id = $1`, [lpId]))[0];
    expect(lead.email_ciphertext).not.toContain("@");
    expect(lead.is_test).toBe(true);
    expect(lead.priority).toBe("hoch");
    const score = (await q(`select * from lead_scores where lead_id = $1`, [lead.id]))[0];
    expect(score.score).toBe(90); // 30+30+20+10 von 100
    expect(Number(score.coverage)).toBe(1);
    // Doppelte Anfrage am selben Tag wird dedupliziert
    const dup = await asUser(db, null, async () => (await q(`select submit_lead($1,$2) as r`, [slug, {
      name: "Erika Muster", email: `LEAD-${run}@example.com`, privacy_ack: true }]))[0].r, true);
    expect(dup).toEqual({ ok: true, duplicate: true });
    // Kontakt nur mit Leserecht entschluesselbar
    const contact = await asUser(db, ownerAuth, async () => (await q(`select lead_contact($1) as c`, [lead.id]))[0].c, true);
    expect(contact.email).toBe(`lead-${run}@example.com`);
    await expect(asUser(db, otherAuth, () => q(`select lead_contact($1)`, [lead.id]))).rejects.toThrow(/Keine Berechtigung/);
  });

  it("fehlende Angaben werden nicht negativ gewertet (Coverage < 0.6 -> Daten ergaenzen)", async () => {
    await asUser(db, null, () => q(`select submit_lead($1,$2)`, [slug, {
      name: "Max Info", email: `info-${run}@example.com`, pv_consultation: "ja", privacy_ack: true }]), true);
    const s = (await q(`select s.* from lead_scores s join leads l on l.id = s.lead_id join contacts c on c.id = l.contact_id
      where c.display_name = 'Max Info' and l.landing_page_id = $1`, [lpId]))[0];
    expect(s.score).toBe(100);
    expect(Number(s.coverage)).toBe(0.3);
    expect(s.priority).toBe("daten_ergaenzen");
  });

  it("ohne Datenschutzbestaetigung und mit Honeypot keine Anlage", async () => {
    const r1 = await asUser(db, null, async () => (await q(`select submit_lead($1,$2) as r`, [slug, { name: "X Y", email: `x-${run}@example.com` }]))[0].r);
    expect(r1).toEqual({ ok: false, error: "privacy" });
    const before = (await q(`select count(*)::int n from leads where landing_page_id = $1`, [lpId]))[0].n;
    await asUser(db, null, () => q(`select submit_lead($1,$2)`, [slug, { name: "Bot", email: `bot-${run}@example.com`, privacy_ack: true, website: "spam" }]), true);
    const after = (await q(`select count(*)::int n from leads where landing_page_id = $1`, [lpId]))[0].n;
    expect(after).toBe(before);
  });

  it("Kampagnenbericht zaehlt Testdaten getrennt und erfindet keinen Umsatz", async () => {
    const r = await asUser(db, ownerAuth, async () => (await q(`select campaign_report($1) as r`, [campaignId]))[0].r);
    expect(r.leads).toBe(0);
    expect(r.test_leads).toBe(2);
    expect(r.revenue).toBeNull();
    expect(r.cost_per_lead_micros).toBeNull();
  });
});

describe("Budget und Worker-Runtime", () => {
  it("ohne Budget kein KI-Auftrag; Budgetgrenze wird hart durchgesetzt", async () => {
    await expect(asUser(db, ownerAuth, () => q(`select enqueue_job($1,'content.draft_copy','{}',100000)`, [campaignId])))
      .rejects.toThrow(/Kein aktives KI-Budget/);
    await asUser(db, ownerAuth, () => q(`insert into budgets (organization_id, company_id, campaign_id, category, limit_micros, period_start, period_end)
      values ($1,$2,$3,'ai',1000000, now() - interval '1 day', now() + interval '30 days')`, [pilotOrg, wse, campaignId]), true);
    await expect(asUser(db, ownerAuth, () => q(`select enqueue_job($1,'content.draft_copy','{}',2000000)`, [campaignId])))
      .rejects.toThrow(/Budgetgrenze/);
  });

  it("Worker claimt mit Lease, Fencing verhindert doppelten Abschluss, Kosten werden gebucht", async () => {
    const job = await asUser(db, ownerAuth, async () =>
      (await q(`select enqueue_job($1,'content.draft_copy',$2,400000,$3) as id`, [campaignId, { asset_id: lpAssetId }, `t-${run}`]))[0].id, true);
    // Idempotent: gleicher logischer Schluessel -> gleicher Job
    const again = await asUser(db, ownerAuth, async () =>
      (await q(`select enqueue_job($1,'content.draft_copy',$2,400000,$3) as id`, [campaignId, { asset_id: lpAssetId }, `t-${run}`]))[0].id, true);
    expect(again).toBe(job);
    // Anderer Nutzer darf Worker-RPC nicht aufrufen
    await expect(asUser(db, ownerAuth, () => q(`select worker_claim_job('x',60)`))).rejects.toThrow(/permission denied/);
    let claimed: any;
    for (let i = 0; i < 20; i++) {
      claimed = await asService(db, async () => (await q(`select worker_claim_job('w1',60) as j`))[0].j);
      if (!claimed || claimed.id === job) break;
      // fremde Testjobs aus frueheren Laeufen abschliessen
      await asService(db, () => q(`select worker_fail_job($1,$2,'w1','{"t":1}',false,false)`, [claimed.id, claimed.lease_token]));
    }
    expect(claimed.id).toBe(job);
    expect(claimed.context.campaign.name).toBe("Daimlerstrasse Test");
    const body = { headline: "KI-Entwurf", cta: "Anfragen", legal: { responsible: "R", imprint_text: "I", privacy_text: "P" } };
    const wrong = await asService(db, async () => (await q(`select worker_complete_job($1,$2,'w1',$3,$4) as r`,
      [job, randomUUID(), { body }, { cost_micros: 1 }]))[0].r);
    expect(wrong).toEqual({ ok: false, error: "lease_lost" });
    const ok = await asService(db, async () => (await q(`select worker_complete_job($1,$2,'w1',$3,$4) as r`,
      [job, claimed.lease_token, { body, summary: "ok" }, { cost_micros: 12345, provider: "anthropic", model: "test", request_id: `req-${run}` }]))[0].r);
    expect(ok.ok).toBe(true);
    const v = (await q(`select origin, version from content_versions where id = $1`, [ok.content_version_id]))[0];
    expect(v.origin).toBe("ai");
    const cost = (await q(`select amount_micros, state from cost_events where provider_usage_key = $1`, [`req-${run}`]))[0];
    expect(Number(cost.amount_micros)).toBe(12345);
    const res = (await q(`select state from budget_reservations where job_id = $1`, [job]))[0];
    expect(res.state).toBe("settled");
    // KI-Version veraendert die freigegebene veroeffentlichte Version nicht
    const lp = (await q(`select published_version_id from landing_pages where id = $1`, [lpId]))[0];
    expect(lp.published_version_id).not.toBe(ok.content_version_id);
  });

  it("Kostenereignisse sind unveraenderlich", async () => {
    await expect(q(`update cost_events set amount_micros = 0 where provider_usage_key = $1`, [`req-${run}`])).rejects.toThrow(/unveraenderlich/);
  });
});

describe("Rechteentzug", () => {
  it("vergebener Zugriff wirkt, entzogener Zugriff wirkt sofort", async () => {
    const reviewer = (await q(`select id from users where auth_user_id = $1`, [reviewerAuth]))[0].id;
    await asUser(db, ownerAuth, () => q(`select grant_company_access($1,$2,'sales_agent')`, [wse, `reviewer-${run}@example.com`]), true);
    const seen = await asUser(db, reviewerAuth, () => q(`select id from leads where landing_page_id = $1`, [lpId]));
    expect(seen.length).toBeGreaterThan(0);
    const otherCompany = await asUser(db, reviewerAuth, () => q(`select id from companies where id = $1`, [miet]));
    expect(otherCompany).toHaveLength(0);
    await asUser(db, ownerAuth, () => q(`select revoke_company_access($1,$2)`, [wse, reviewer]), true);
    const after = await asUser(db, reviewerAuth, () => q(`select id from leads where landing_page_id = $1`, [lpId]));
    expect(after).toHaveLength(0);
  });

  it("Owner-Rolle kann nicht vergeben werden, Audit protokolliert Aktionen", async () => {
    await expect(asUser(db, ownerAuth, () => q(`select grant_company_access($1,$2,'owner')`, [wse, `other-${run}@example.com`])))
      .rejects.toThrow(/Owner-Rolle/);
    const audits = await asUser(db, ownerAuth, () => q(`select action from audit_logs where company_id = $1 and action = 'landingpage.publish'`, [wse]));
    expect(audits.length).toBeGreaterThan(0);
  });
});
