/**
 * Integrationstests Ausbau Masterauftrag: Gedächtnis, Autonomie, Auftrags-Zustandsmaschine, Kommandozentrale,
 * CRM + Schnittstelle Kaufmännisches OS (Outbox/Inbox/Testadapter), Controlling, Berichte/Jarvis,
 * Datenschutz und Mandantentrennung der neuen Tabellen. Läuft gegen echte Migrationen (lokaler Stack).
 */
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import type { Client } from "pg";
import { randomUUID } from "node:crypto";
import { connect, createAuthUser, asUser, asService, sha256 } from "./helpers";

let db: Client;
const run = randomUUID().slice(0, 8);
let ownerAuth: string, mmAuth: string, foreignAuth: string;
let owner: string, org: string, wse: string, miet: string, foreignOrg: string;

const q = async (sql: string, params: unknown[] = []) => (await db.query(sql, params)).rows;
const one = async (sql: string, params: unknown[] = []) => (await q(sql, params))[0];

async function member(userAuth: string, orgId: string, companyId: string, role: string) {
  const u = (await one(`select id from users where auth_user_id = $1`, [userAuth])).id;
  const r = (await one(`select id from roles where code = $1`, [role])).id;
  await q(`insert into organization_memberships (organization_id, user_id, role_id) values ($1,$2,$3) on conflict do nothing`, [orgId, u, r]);
  await q(`insert into company_memberships (organization_id, company_id, user_id, role_id) values ($1,$2,$3,$4)`, [orgId, companyId, u, r]);
  return u;
}

/** Simuliert den Worker: Job holen und mit gegebenem Ergebnis abschließen. */
async function workerComplete(kind: string, output: unknown, costMicros = 1000) {
  return asService(db, async () => {
    const job = (await one(`select worker_claim_job('test-worker', 60) as j`)).j;
    expect(job?.kind).toBe(kind);
    const ctx = (await one(`select worker_job_context($1) as c`, [job.id])).c;
    const res = (await one(`select worker_complete_job($1,$2,'test-worker',$3,$4) as r`, [job.id, job.lease_token,
      JSON.stringify(output), JSON.stringify({ provider: "anthropic", model: "claude-opus-5-5", request_id: `req-${randomUUID()}`,
        input_tokens: 100, output_tokens: 100, cost_micros: costMicros })])).r;
    return { job, ctx, res };
  });
}

async function drainQueue() {
  // Fremde, nicht zu diesem Test gehörende Jobs stören die FIFO-Reihenfolge nicht: vorab alle offenen abbrechen
  await q(`update app.jobs set state = 'cancelled' where state in ('queued','retry_wait')`);
}

beforeAll(async () => {
  db = await connect();
  ownerAuth = await createAuthUser(db, `os-owner-${run}@example.com`);
  mmAuth = await createAuthUser(db, `os-mm-${run}@example.com`);
  foreignAuth = await createAuthUser(db, `os-foreign-${run}@example.com`);
  org = (await one(`select id from organizations where legal_name = 'Wolf Pilotgruppe'`)).id;
  wse = (await one(`select id from companies where slug = 'wolf-smart-energy'`)).id;
  miet = (await one(`select id from companies where slug = 'wolf-mietservice'`)).id;
  owner = await member(ownerAuth, org, wse, "owner");
  await member(ownerAuth, org, miet, "owner");
  await member(mmAuth, org, wse, "marketing_manager");
  foreignOrg = (await one(`insert into organizations (legal_name) values ($1) returning id`, [`Fremd OS ${run}`])).id;
  const fc = (await one(`insert into companies (organization_id, name, legal_controller, slug) values ($1,'Fremd','x',$2) returning id`,
    [foreignOrg, `fremd-os-${run}`])).id;
  await member(foreignAuth, foreignOrg, fc, "owner");
  await q(`update company_features set enabled = true where company_id = $1 and feature_key = 'ai.assist'`, [wse]);
  await drainQueue();
});

afterAll(async () => {
  await q(`update app.jobs set state = 'cancelled' where state in ('queued','retry_wait') and company_id = $1`, [wse]);
  // Firmenweites Test-KI-Budget beenden, damit andere Testdateien den Zustand „kein Budget" vorfinden
  await q(`update budgets set period_end = now() - interval '1 second' where company_id = $1 and campaign_id is null and category = 'ai'`, [wse]);
  await db.end();
});

describe("Unternehmensgedächtnis", () => {
  it("Eintrag anlegen, versionieren, bestätigen; Text nicht direkt änderbar", async () => {
    const id = await asUser(db, ownerAuth, async () => {
      const u = (await one(`select app.current_user_id() as u`)).u;
      return (await one(`insert into knowledge_items (organization_id, company_id, category, title, body, fact_status, source_kind, created_by)
        values ($1,$2,'zielgruppe','Flachdach-Eigentümer',$3,'human_input','manual',$4) returning id`,
        [org, wse, `Eigentümer von Flachdachhäusern ${run}`, u])).id;
    }, true);
    const v2 = await asUser(db, ownerAuth, async () => (await one(`select confirm_knowledge($1) as id`, [id])).id, true);
    const rows = await q(`select version, fact_status, is_current from knowledge_items where lineage_id = (select lineage_id from knowledge_items where id = $1) order by version`, [id]);
    expect(rows).toEqual([{ version: 1, fact_status: "human_input", is_current: false }, { version: 2, fact_status: "confirmed", is_current: true }]);
    await expect(q(`update knowledge_items set body = 'x' where id = $1`, [v2])).rejects.toThrow(/versioniert/);
    // KI-Annahmen darf kein Nutzer direkt als solche eintragen
    await expect(asUser(db, ownerAuth, async () => {
      const u = (await one(`select app.current_user_id() as u`)).u;
      await q(`insert into knowledge_items (organization_id, company_id, category, title, body, fact_status, source_kind, created_by)
        values ($1,$2,'zielgruppe','x','y','ai_assumption','ai',$3)`, [org, wse, u]);
    })).rejects.toThrow(/row-level security/);
  });

  it("Kontextauswahl liefert nur relevante, aktuelle Einträge der eigenen Firma", async () => {
    const ctx = (await one(`select app.select_context($1, $2, array['zielgruppe'], 5) as c`, [wse, "Flachdach"])).c;
    expect(ctx.length).toBeGreaterThan(0);
    expect(ctx.length).toBeLessThanOrEqual(5);
    const other = (await one(`select app.select_context($1, $2, array['zielgruppe'], 5) as c`, [miet, `Flachdachhäusern ${run}`])).c;
    expect(JSON.stringify(other)).not.toContain(run);
  });
});

describe("Autonomie", () => {
  it("Standard Stufe 2; externe Wirkung höchstens 2; kritisch höchstens 1", async () => {
    await q(`insert into policy_rules (organization_id, company_id, scope_kind, scope_ref, autonomy) values ($1,$2,'department','creative',4)
      on conflict (company_id, scope_kind, scope_ref) do update set autonomy = 4`, [org, wse]);
    await q(`update policy_rules set autonomy = 4 where company_id = $1 and scope_kind = 'company'`, [wse]);
    const low = (await one(`select app.effective_autonomy($1,'creative',null,null,null,'low',false) as a`, [wse])).a;
    expect(low.autonomy).toBe(4);
    const ext = (await one(`select app.effective_autonomy($1,'creative',null,null,null,'low',true) as a`, [wse])).a;
    expect(ext.autonomy).toBe(2);
    const crit = (await one(`select app.effective_autonomy($1,'creative',null,null,null,'critical',false) as a`, [wse])).a;
    expect(crit.autonomy).toBe(1);
    // Kundenkontakt-Prozess bleibt manuell (strengste Regel gewinnt)
    const cc = (await one(`select app.effective_autonomy($1,'creative',null,null,'customer_contact','low',false) as a`, [wse])).a;
    expect(cc.autonomy).toBe(1);
    await q(`update policy_rules set autonomy = 2 where company_id = $1 and scope_kind = 'company'`, [wse]);
  });

  it("nur policy.admin darf Regeln ändern", async () => {
    await expect(asUser(db, mmAuth, () => q(`insert into policy_rules (organization_id, company_id, scope_kind, scope_ref, autonomy) values ($1,$2,'channel','seo',4)`, [org, wse])))
      .rejects.toThrow(/row-level security/);
  });
});

describe("Aufträge und Zustandsmaschine", () => {
  let taskId: string;

  it("Agentenauftrag bei Stufe 2 wartet auf Freigabe; ohne Budget wird er blockiert", async () => {
    taskId = await asUser(db, ownerAuth, async () => (await one(`select create_task($1, null, $2) as id`, [wse,
      JSON.stringify({ kind: "agent", agent_code: "strategie_analyst", title: `Zielgruppenanalyse ${run}`, goal: "Flachdach-Eigentümer in Sankt Augustin analysieren" })])).id, true);
    let t = await one(`select status, autonomy_level, approval_state, cost_limit_micros from tasks where id = $1`, [taskId]);
    expect(t).toMatchObject({ status: "approval_pending", autonomy_level: 2, approval_state: "pending" });
    await q(`delete from budgets where company_id = $1 and category in ('ai','total') and campaign_id is null`, [wse]).catch(() => undefined);
    await asUser(db, ownerAuth, () => q(`select task_control($1,'approve',null)`, [taskId]), true);
    t = await one(`select status from tasks where id = $1`, [taskId]);
    expect(t.status).toBe("blocked");
    const ev = await q(`select to_status from task_events where task_id = $1 order by occurred_at`, [taskId]);
    expect(ev.map((e) => e.to_status)).toEqual(["draft", "approval_pending", "queued", "blocked"]);
  });

  it("mit Budget: fortsetzen → Job; Ergebnis → Qualitätsprüfung → Freigabe → erledigt; Annahmen und Entwürfe gespeichert", async () => {
    await q(`insert into budgets (organization_id, company_id, category, currency, limit_micros, period_start, period_end, mode)
      values ($1,$2,'ai','EUR',50000000, now() - interval '1 day', now() + interval '30 days','hard')`, [org, wse]);
    await asUser(db, ownerAuth, () => q(`select task_control($1,'resume',null)`, [taskId]), true);
    expect((await one(`select status, job_id is not null as has_job from tasks where id = $1`, [taskId]))).toEqual({ status: "queued", has_job: true });
    const { ctx } = await workerComplete("agent.task", {
      summary: "Zielgruppe beschrieben", result_markdown: "## Zielgruppe\nEigentümer …",
      knowledge_assumptions: [{ category: "zielgruppe", title: `Annahme ${run}`, body: "Hohe Eigentumsquote (Annahme)" }],
      content_drafts: [{ title: "Flyer-Headline", format: "flyer_text", channel: "print", body_markdown: "Ihr Flachdach kann mehr." }],
      human_tasks: [{ title: "Verteilgebiet ablaufen", description: "Briefkästen zählen", due_in_days: 3 }],
      self_check: { passed: true, issues: [] }, open_questions: [],
    }, 2500);
    expect(ctx.agent.code).toBe("strategie_analyst");
    expect(ctx.task.title).toContain(run);
    const t = await one(`select status, approval_state, actual_cost_micros, quality_report from tasks where id = $1`, [taskId]);
    expect(t.status).toBe("approval_pending");
    expect(Number(t.actual_cost_micros)).toBe(2500);
    expect(t.quality_report.passed).toBe(true);
    expect(t.quality_report.content_assets).toHaveLength(1);
    expect((await one(`select fact_status from knowledge_items where title = $1`, [`Annahme ${run}`])).fact_status).toBe("ai_assumption");
    const human = await one(`select kind, status, parent_task_id from tasks where parent_task_id = $1`, [taskId]);
    expect(human).toMatchObject({ kind: "human", status: "queued" });
    expect(Number((await one(`select count(*) n from cost_events where job_id = (select job_id from tasks where id = $1)`, [taskId])).n)).toBe(1);
    await asUser(db, ownerAuth, () => q(`select task_control($1,'approve','passt')`, [taskId]), true);
    expect((await one(`select status from tasks where id = $1`, [taskId])).status).toBe("done");
  });

  it("Qualitätsprüfung erkennt Garantieversprechen und startet genau eine automatische Nachbesserung", async () => {
    await q(`update policy_rules set autonomy = 3 where company_id = $1 and scope_kind = 'company'`, [wse]);
    await q(`update policy_rules set autonomy = 3 where company_id = $1 and scope_kind = 'department' and scope_ref = 'creative'`, [wse]);
    const id = await asUser(db, ownerAuth, async () => (await one(`select create_task($1, null, $2) as id`, [wse,
      JSON.stringify({ kind: "agent", agent_code: "seo_geo", title: `SEO-Check ${run}`, goal: "Onpage prüfen" })])).id, true);
    expect((await one(`select status from tasks where id = $1`, [id])).status).toBe("queued");
    await workerComplete("agent.task", { summary: "Wir garantieren Platz 1", result_markdown: "garantiert", knowledge_assumptions: [],
      content_drafts: [], human_tasks: [], self_check: { passed: true, issues: [] }, open_questions: [] });
    let t = await one(`select status, rework_count, input->>'correction' as corr from tasks where id = $1`, [id]);
    expect(t.status).toBe("queued");
    expect(t.rework_count).toBe(1);
    expect(t.corr).toMatch(/Garantie/);
    await workerComplete("agent.task", { summary: "immer noch garantiert", result_markdown: "garantiert", knowledge_assumptions: [],
      content_drafts: [], human_tasks: [], self_check: { passed: true, issues: [] }, open_questions: [] });
    t = await one(`select status from tasks where id = $1`, [id]);
    expect(t.status).toBe("approval_pending");
    await q(`update policy_rules set autonomy = 2 where company_id = $1 and scope_kind in ('company')`, [wse]);
  });

  it("unzulässige Übergänge und menschliche Aufgaben ohne Nachweis werden abgelehnt", async () => {
    const human = (await one(`select id from tasks where parent_task_id = $1`, [taskId])).id;
    await expect(asUser(db, ownerAuth, () => q(`select task_control($1,'complete','')`, [human]))).rejects.toThrow(/Nachweis/);
    await asUser(db, ownerAuth, () => q(`select task_control($1,'complete','42 Briefkästen gezählt')`, [human]), true);
    expect((await one(`select status, evidence->>'note' as n from tasks where id = $1`, [human]))).toEqual({ status: "done", n: "42 Briefkästen gezählt" });
    await expect(q(`select app.task_transition($1,'running','system','t')`, [human])).rejects.toThrow(/Unzulässiger Statuswechsel/);
  });

  it("Abhängigkeiten: Folgeauftrag startet erst, wenn Vorgänger erledigt ist", async () => {
    await q(`update policy_rules set autonomy = 3 where company_id = $1 and scope_kind = 'company'`, [wse]);
    const [a, b] = await asUser(db, ownerAuth, async () => {
      const a = (await one(`select create_task($1, null, $2) as id`, [wse, JSON.stringify({ kind: "human", title: `Fotos liefern ${run}`, goal: "Dachfotos" })])).id;
      const b = (await one(`select create_task($1, null, $2) as id`, [wse, JSON.stringify({ kind: "agent", agent_code: "lead_analyst", title: `Bewerten ${run}`, goal: "x" })])).id;
      return [a, b];
    }, true);
    // b hat bereits einen Job, weil keine Abhängigkeit bestand – Abhängigkeit für neuen Auftrag c testen
    const c = await asUser(db, ownerAuth, async () => (await one(`select create_task($1, null, $2) as id`, [wse,
      JSON.stringify({ kind: "deterministic", title: `Wochenbericht ${run}`, goal: "x", process_key: "report.weekly" })])).id, true);
    await q(`update app.jobs set state = 'cancelled' where id = (select job_id from tasks where id = $1)`, [c]);
    await q(`update tasks set job_id = null where id = $1`, [c]);
    await q(`insert into task_dependencies (organization_id, company_id, task_id, depends_on_id) values ($1,$2,$3,$4)`, [org, wse, c, a]);
    await q(`select app.dispatch_task($1)`, [c]);
    expect((await one(`select job_id from tasks where id = $1`, [c])).job_id).toBeNull();
    await asUser(db, ownerAuth, () => q(`select task_control($1,'complete','Fotos hochgeladen')`, [a]), true);
    expect((await one(`select job_id is not null as j from tasks where id = $1`, [c])).j).toBe(true);
    await q(`update app.jobs set state = 'cancelled' where id in (select job_id from tasks where id = any($1))`, [[b, c]]);
    await q(`update policy_rules set autonomy = 2 where company_id = $1 and scope_kind = 'company'`, [wse]);
  });
});

describe("KI-Kommandozentrale", () => {
  it("Nachricht → Planungsauftrag → Kampagnenentwurf und Aufträge mit Abhängigkeiten", async () => {
    await drainQueue();
    const r = await asUser(db, ownerAuth, async () => (await one(`select command_send($1, null, $2) as r`, [wse,
      "Entwickle eine Kampagne für Flachdach-Eigentümer in Sankt Augustin inkl. Landingpage"])).r, true);
    expect(r.error).toBeNull();
    const pending = await one(`select state, job_id from command_messages where id = $1`, [r.reply_id]);
    expect(pending.state).toBe("pending");
    const { ctx } = await workerComplete("command.plan", {
      reply: "Ich habe einen Plan mit 2 Aufträgen erstellt.", understood_company: "Wolf Smart Energy",
      campaign: { create: true, existing_id: "", name: `Flachdach ${run}`, objective: "Leads", audience: "Eigentümer" },
      tasks: [
        { ref: "t1", title: "Zielgruppe analysieren", goal: "Analyse", kind: "agent", agent_code: "strategie_analyst", instructions: "", priority: 2, depends_on: [], risk_class: "low", external_effect: false },
        { ref: "t2", title: "Landingpage-Texte", goal: "Texte", kind: "agent", agent_code: "copywriter", instructions: "", priority: 3, depends_on: ["t1"], risk_class: "low", external_effect: false },
        { ref: "t3", title: "Flyer drucken lassen", goal: "Druck beauftragen", kind: "human", agent_code: "", instructions: "", priority: 4, depends_on: ["t2"], risk_class: "medium", external_effect: true },
      ],
      questions: ["Welches Budget?"],
    });
    expect(ctx.message).toContain("Flachdach");
    expect(ctx.agents.length).toBeGreaterThan(5);
    const msg = await one(`select state, content, plan from command_messages where id = $1`, [r.reply_id]);
    expect(msg.state).toBe("done");
    expect(msg.plan.created_tasks).toHaveLength(3);
    const camp = await one(`select status from campaigns where id = $1`, [msg.plan.campaign_id]);
    expect(camp.status).toBe("draft");
    const deps = await q(`select count(*)::int n from task_dependencies where task_id = any($1)`, [msg.plan.created_tasks.map((t: { id: string }) => t.id)]);
    expect(deps[0].n).toBe(2);
    const sts = await q(`select status from tasks where command_message_id = (select id from command_messages where session_id = $1 and role = 'user')`, [r.session_id]);
    expect(sts.map((s) => s.status).sort()).toEqual(["approval_pending", "approval_pending", "queued"]);
  });

  it("Kommandoverlauf ist privat je Nutzer", async () => {
    const rows = await asUser(db, mmAuth, () => q(`select id from command_sessions where company_id = $1`, [wse]));
    expect(rows).toHaveLength(0);
  });
});

describe("Schnittstelle Kaufmännisches OS", () => {
  let oppReal: string, oppTest: string, conn: { connection_id: string; pull_token: string; webhook_secret: string };

  it("Lead und Angebotsanforderung erzeugen versionierte Events in der Outbox", async () => {
    const contact = (await one(`insert into contacts (organization_id, company_id, display_name, email_ciphertext, email_lookup_digest, processing_basis)
      values ($1,$2,'Erika Test', app.encrypt_pii($3), $4, 'inquiry') returning id`, [org, wse, `erika-${run}@example.org`, `dg-${run}`])).id;
    const lead = (await one(`insert into leads (organization_id, company_id, contact_id, request, source_kind, dedupe_key)
      values ($1,$2,$3,'{}','manual',$4) returning id`, [org, wse, contact, `dk-${run}`])).id;
    const ev = await one(`select envelope from outbox_events where aggregate_id = $1 and event_type = 'lead.created'`, [lead]);
    expect(ev.envelope).toMatchObject({ schemaVersion: "1.0", type: "lead.created", companyId: wse, organizationId: org, data: { leadId: lead, sourceKind: "manual" } });
    oppReal = await asUser(db, ownerAuth, async () => {
      const u = (await one(`select app.current_user_id() as u`)).u;
      return (await one(`insert into opportunities (organization_id, company_id, lead_id, contact_id, title, stage, created_by)
        values ($1,$2,$3,$4,'PV-Anlage Daimlerstraße','qualified',$5) returning id`, [org, wse, lead, contact, u])).id;
    }, true);
    await asUser(db, ownerAuth, () => q(`select request_quote($1,'bitte kalkulieren')`, [oppReal]), true);
    const qr = await one(`select envelope from outbox_events where aggregate_id = $1 and event_type = 'quote.requested'`, [oppReal]);
    expect(qr.envelope.data.opportunityId).toBe(oppReal);
    expect(JSON.stringify(qr.envelope)).not.toContain("erika");
  });

  it("Verbindung anlegen; Pull mit Token liefert nur eigene Firmen-Events", async () => {
    conn = await asUser(db, ownerAuth, async () => (await one(`select create_event_connection($1,$2,'test_adapter') as c`, [wse, `KOS ${run}`])).c, true);
    expect(conn.pull_token).toMatch(/^mso_/);
    const stored = await one(`select pull_token_sha256, inbound_secret_name from event_connections where id = $1`, [conn.connection_id]);
    expect(stored.pull_token_sha256).toBe(sha256(conn.pull_token));
    const pulled = await asService(db, async () => (await one(`select integration_pull($1, 0, 500) as p`, [sha256(conn.pull_token)])).p);
    expect(pulled.events.some((e: { type: string; data: { opportunityId?: string } }) => e.type === "quote.requested" && e.data.opportunityId === oppReal)).toBe(true);
    expect(pulled.events.every((e: { companyId: string }) => e.companyId === wse)).toBe(true);
    const bad = await asService(db, async () => (await one(`select integration_pull('falsch', 0, 10) as p`)).p);
    expect(bad).toBeNull();
    const secret = await asService(db, async () => (await one(`select integration_connection($1) as c`, [conn.connection_id])).c);
    expect(secret.inbound_secret).toBe(conn.webhook_secret);
  });

  it("Testadapter: Testvorgang wird gewonnen; echter Vorgang bleibt durch Testdaten unverändert", async () => {
    oppTest = await asUser(db, ownerAuth, async () => (await one(`select create_test_opportunity($1,'Testfall') as id`, [wse])).id, true);
    await asUser(db, ownerAuth, () => q(`select simulate_commercial_event($1,'order.won',12500)`, [oppTest]), true);
    expect((await one(`select stage, expected_value_micros from opportunities where id = $1`, [oppTest]))).toEqual({ stage: "won", expected_value_micros: "12500000000" });
    await asUser(db, ownerAuth, () => q(`select simulate_commercial_event($1,'quote.created',9000)`, [oppReal]), true);
    expect((await one(`select stage from opportunities where id = $1`, [oppReal])).stage).toBe("quote_requested");
    const ref = await one(`select test_data, object_type, amount_micros from commercial_references where opportunity_id = $1`, [oppReal]);
    expect(ref).toMatchObject({ test_data: true, object_type: "quote" });
  });

  it("Eingang: Dedupe, veraltete Version, falsche Firma, Testmodus verlangt testData", async () => {
    const env = {
      id: randomUUID(), schemaVersion: "1.0", type: "quote.created", source: "kos", organizationId: org, companyId: wse,
      aggregateId: `Q-${run}`, aggregateVersion: 2, occurredAt: new Date().toISOString(), correlationId: randomUUID(), testData: true,
      data: { quoteId: `Q-${run}`, opportunityId: oppReal, netAmount: { amountMicros: "1000000", currency: "EUR" } },
    };
    const ingest = (e: unknown) => asService(db, async () => (await one(`select integration_ingest($1,$2,'webhook') as r`, [conn.connection_id, JSON.stringify(e)])).r);
    expect(await ingest(env)).toMatchObject({ duplicate: false, outcome: "applied" });
    expect(await ingest(env)).toMatchObject({ duplicate: true });
    expect(await ingest({ ...env, id: randomUUID(), aggregateVersion: 1 })).toMatchObject({ outcome: "stale" });
    await expect(ingest({ ...env, id: randomUUID(), companyId: miet })).rejects.toThrow(/company_mismatch/);
    await expect(ingest({ ...env, id: randomUUID(), testData: false })).rejects.toThrow(/test_adapter_requires_testdata/);
    await expect(ingest({ ...env, id: randomUUID(), type: "lead.created" })).rejects.toThrow(/unsupported_type/);
  });
});

describe("Controlling, Berichte, Jarvis", () => {
  it("Kennzahlen: Testdaten standardmäßig ausgeschlossen, fehlende Werte bleiben leer", async () => {
    const real = await asUser(db, ownerAuth, async () => (await one(`select controlling_overview($1, current_date - 30, current_date) as c`, [wse])).c);
    expect(real.revenue_micros).toBeNull();
    expect(real.contribution_margin_micros).toBeNull();
    expect(real.formulas.roas).toMatch(/Umsatz/);
    const withTest = await asUser(db, ownerAuth, async () => (await one(`select controlling_overview($1, current_date - 30, current_date, true) as c`, [wse])).c);
    expect(withTest.orders_won).toBeGreaterThanOrEqual(1);
    await expect(asUser(db, foreignAuth, () => q(`select controlling_overview($1, current_date - 30, current_date)`, [wse]))).rejects.toThrow(/Keine Berechtigung/);
  });

  it("Managementbericht erzeugen und über Jarvis-Token abrufen", async () => {
    const rid = await asUser(db, ownerAuth, async () => (await one(`select generate_report($1,'daily') as id`, [wse])).id, true);
    const rep = await one(`select content, summary from reports where id = $1`, [rid]);
    expect(rep.content.tasks.awaiting_approval).toBeGreaterThanOrEqual(1);
    expect(rep.summary).toContain("Wolf Smart Energy");
    await expect(asUser(db, mmAuth, () => q(`select create_api_token($1,'x')`, [org]))).rejects.toThrow(/Organisations-Admins/);
    const tok = await asUser(db, ownerAuth, async () => (await one(`select create_api_token($1,$2) as t`, [org, `Jarvis ${run}`])).t, true);
    const status = await asService(db, async () => (await one(`select jarvis_status($1, 'wolf-smart-energy') as s`, [sha256(tok)])).s);
    expect(status.companies).toHaveLength(1);
    expect(status.companies[0].latest.summary).toContain("Wolf Smart Energy");
    expect(await asService(db, async () => (await one(`select jarvis_status('nope') as s`)).s)).toBeNull();
  });
});

describe("Datenschutz", () => {
  it("Export liefert Daten; Löschung anonymisiert, sperrt und protokolliert", async () => {
    const contact = (await one(`insert into contacts (organization_id, company_id, display_name, email_ciphertext, email_lookup_digest, processing_basis)
      values ($1,$2,'Max Lösch', app.encrypt_pii($3), $4, 'inquiry') returning id`, [org, wse, `max-${run}@example.org`, `dg2-${run}`])).id;
    await q(`insert into leads (organization_id, company_id, contact_id, request, source_kind, dedupe_key) values ($1,$2,$3,'{"nachricht":"Hallo"}','manual',$4)`,
      [org, wse, contact, `dk2-${run}`]);
    const exp = await asUser(db, ownerAuth, async () => (await one(`select privacy_export_contact($1) as e`, [contact])).e, true);
    expect(exp.contact.email).toBe(`max-${run}@example.org`);
    await expect(asUser(db, mmAuth, () => q(`select privacy_export_contact($1)`, [contact]))).rejects.toThrow(/Keine Berechtigung/);
    await asUser(db, ownerAuth, () => q(`select privacy_erase_contact($1,'Widerspruch per Mail')`, [contact]), true);
    const k = await one(`select display_name, email_ciphertext, lifecycle_state from contacts where id = $1`, [contact]);
    expect(k).toEqual({ display_name: "Gelöschte Person", email_ciphertext: null, lifecycle_state: "deleted" });
    expect((await one(`select request from leads where contact_id = $1`, [contact])).request).toEqual({ geloescht: true });
    expect(Number((await one(`select count(*) n from suppression_entries where email_lookup_digest = $1`, [`dg2-${run}`])).n)).toBe(1);
  });
});

describe("Datenexport und Live-Verbindung", () => {
  it("Firmenexport nur für Admins; Live-Verbindung nutzt eigenes Secret der Gegenseite", async () => {
    const exp = await asUser(db, ownerAuth, async () => (await one(`select export_company_data($1) as e`, [wse])).e, true);
    expect(exp.format).toBe("mso-export-1");
    expect(exp.company.id).toBe(wse);
    expect(JSON.stringify(exp.contacts)).not.toContain("ciphertext");
    await expect(asUser(db, mmAuth, () => q(`select export_company_data($1)`, [wse]))).rejects.toThrow(/Keine Berechtigung/);
    const c = await asUser(db, ownerAuth, async () => (await one(
      `select create_event_connection($1,$2,'live','https://kos.example/webhooks/v1/x/events','https://kos.example','kos-token','kos-secret') as c`,
      [wse, `Live ${run}`])).c, true);
    const det = await asService(db, async () => (await one(`select integration_connection($1) as c`, [c.connection_id])).c);
    expect(det).toMatchObject({ mode: "live", outbound_secret: "kos-secret", remote_token: "kos-token", remote_base_url: "https://kos.example" });
    expect(det.inbound_secret).toBe(c.webhook_secret);
    const live = await asService(db, async () => (await one(`select integration_live_connections() as l`)).l);
    expect(live).toContain(c.connection_id);
    await asUser(db, ownerAuth, () => q(`select set_event_connection_status($1,'paused')`, [c.connection_id]), true);
  });
});

describe("Mandantentrennung der neuen Bereiche", () => {
  it("Marketing-Manager der WSE sieht nichts vom Mietservice; Fremdorganisation sieht nichts", async () => {
    await q(`insert into knowledge_items (organization_id, company_id, category, title, body, fact_status, source_kind) values ($1,$2,'sonstiges',$3,'x','human_input','manual')`,
      [org, miet, `Miet geheim ${run}`]);
    for (const table of ["knowledge_items", "tasks", "opportunities", "strategies", "goals", "company_channels", "policy_rules", "reports", "media_files"]) {
      const rows = await asUser(db, mmAuth, () => q(`select company_id from ${table}`));
      expect(rows.every((r) => r.company_id === wse), table).toBe(true);
      const foreign = await asUser(db, foreignAuth, () => q(`select company_id from ${table} where company_id = any($1)`, [[wse, miet]]));
      expect(foreign, table).toHaveLength(0);
    }
    await expect(asUser(db, foreignAuth, () => q(`select create_task($1, null, '{"kind":"human","title":"Einbruch"}')`, [wse]))).rejects.toThrow(/Keine Berechtigung/);
    await expect(asUser(db, foreignAuth, () => q(`select command_send($1, null, 'hallo')`, [wse]))).rejects.toThrow(/Keine Berechtigung/);
    const sto = await asUser(db, foreignAuth, async () => (await one(`select app.storage_company_allowed($1, 'campaign.read') as a`, [`${wse}/x.png`])).a);
    expect(sto).toBe(false);
    const own = await asUser(db, mmAuth, async () => (await one(`select app.storage_company_allowed($1, 'content.write') as a`, [`${wse}/x.png`])).a);
    expect(own).toBe(true);
  });

  it("Agentenversionen sind unveränderlich; Outbox und Inbox sind nur für Admins lesbar", async () => {
    await expect(q(`update agent_versions set instructions = 'x' where status = 'active'`)).rejects.toThrow(/unveränderlich/);
    const ob = await asUser(db, mmAuth, () => q(`select seq from outbox_events`));
    expect(ob).toHaveLength(0);
  });
});
