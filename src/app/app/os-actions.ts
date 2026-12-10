"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireCompany } from "@/lib/context";
import { toMicros } from "@/lib/format";

/**
 * Serveraktionen der OS-Module (Masterauftrag). Jede Aktion läuft mit dem Nutzer-JWT;
 * Rechte, Autonomie und Budgets prüft ausschließlich die Datenbank (RLS + SECURITY DEFINER RPCs).
 */
const s = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const opt = (f: FormData, k: string) => s(f, k) || null;

function friendly(msg?: string) {
  if (!msg) return "Unbekannter Fehler";
  if (/row-level security|permission denied/i.test(msg)) return "Keine Berechtigung für diese Aktion";
  if (/duplicate key/i.test(msg)) return "Eintrag existiert bereits";
  if (/violates check constraint/i.test(msg)) return "Ungültige Eingabe";
  return msg.replace(/^.*?:\s*/, "").slice(0, 300);
}

function back(path: string, kind: "ok" | "err", msg: string): never {
  const sep = path.includes("?") ? "&" : "?";
  redirect(`${path}${sep}${kind}=${encodeURIComponent(msg)}`);
}

async function call(path: string, fn: string, args: Record<string, unknown>) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(fn, args);
  if (error) back(path, "err", friendly(error.message));
  return data;
}

async function insert(path: string, table: string, row: Record<string, unknown>) {
  const supabase = await createClient();
  const { data, error } = await supabase.from(table).insert(row).select("id").single();
  if (error) back(path, "err", friendly(error.message));
  return (data as { id: string }).id;
}

async function update(path: string, table: string, id: string, patch: Record<string, unknown>) {
  const supabase = await createClient();
  const { error, count } = await supabase.from(table).update(patch, { count: "exact" }).eq("id", id);
  if (error) back(path, "err", friendly(error.message));
  if (!count) back(path, "err", "Keine Berechtigung oder Eintrag nicht gefunden");
}

const scope = async () => {
  const ctx = await requireCompany();
  return { ctx, org: ctx.company.organization_id, company: ctx.company.id };
};

// ------------------------------------------------------------------ KI-Kommandozentrale
export async function sendCommand(f: FormData) {
  const { company } = await scope();
  const text = s(f, "text");
  const session = opt(f, "session_id");
  if (text.length < 3) back(`/app/command${session ? `?s=${session}` : ""}`, "err", "Bitte eine Anweisung eingeben");
  const r = (await call("/app/command", "command_send", { p_company: company, p_session: session, p_text: text })) as { session_id: string; error: string | null };
  revalidatePath("/app/command");
  if (r.error) back(`/app/command?s=${r.session_id}`, "err", r.error);
  redirect(`/app/command?s=${r.session_id}`);
}

// ------------------------------------------------------------------ Aufträge
export async function createTaskAction(f: FormData) {
  const { company } = await scope();
  const kind = s(f, "kind") || "agent";
  const spec: Record<string, unknown> = {
    kind, title: s(f, "title"), goal: s(f, "goal"), priority: Number(s(f, "priority") || 5),
    risk_class: s(f, "risk_class") || "low", external_effect: s(f, "external_effect") === "on",
    instructions: s(f, "instructions"),
  };
  if (kind === "agent") spec.agent_code = s(f, "agent_code");
  if (kind === "deterministic") spec.process_key = s(f, "process_key");
  if (s(f, "due_at")) spec.due_at = new Date(s(f, "due_at")).toISOString();
  const id = (await call("/app/tasks", "create_task", { p_company: company, p_campaign: opt(f, "campaign_id"), p_spec: spec })) as string;
  redirect(`/app/tasks/${id}?ok=${encodeURIComponent("Auftrag angelegt")}`);
}

export async function taskControlAction(f: FormData) {
  const id = s(f, "task_id");
  const path = s(f, "back") || `/app/tasks/${id}`;
  await call(path, "task_control", { p_task: id, p_action: s(f, "action"), p_note: opt(f, "note") });
  revalidatePath("/app/tasks");
  back(path, "ok", "Auftrag aktualisiert");
}

// ------------------------------------------------------------------ Unternehmensgedächtnis
export async function addKnowledge(f: FormData) {
  const { ctx, org, company } = await scope();
  await insert("/app/company", "knowledge_items", {
    organization_id: org, company_id: company, category: s(f, "category"), title: s(f, "title"), body: s(f, "body"),
    fact_status: s(f, "fact_status") === "external_research" ? "external_research" : "human_input",
    source_kind: s(f, "fact_status") === "external_research" ? "web" : "manual", source_ref: opt(f, "source_ref"),
    valid_until: opt(f, "valid_until"), created_by: ctx.userId,
  });
  back("/app/company", "ok", "Eintrag gespeichert (Version 1)");
}

export async function reviseKnowledge(f: FormData) {
  await call("/app/company", "revise_knowledge", { p_item: s(f, "id"), p_title: s(f, "title"), p_body: s(f, "body"), p_confirm: s(f, "confirm") === "on" });
  back("/app/company", "ok", "Neue Version gespeichert");
}

export async function confirmKnowledge(f: FormData) {
  await call("/app/company", "confirm_knowledge", { p_item: s(f, "id") });
  back("/app/company", "ok", "Als bestätigt markiert");
}

// ------------------------------------------------------------------ Strategie & Ziele
export async function createStrategy(f: FormData) {
  const { ctx, org, company } = await scope();
  const supabase = await createClient();
  const { data: last } = await supabase.from("strategies").select("version").eq("company_id", company).order("version", { ascending: false }).limit(1).maybeSingle();
  await insert("/app/strategy", "strategies", {
    organization_id: org, company_id: company, title: s(f, "title"), objective: s(f, "objective"),
    plan: { positioning: s(f, "positioning"), audiences: s(f, "audiences"), channels: s(f, "channels"), budget: s(f, "budget"), notes: s(f, "notes") },
    version: (last?.version ?? 0) + 1, status: "proposed", origin: "human", review_at: opt(f, "review_at"), created_by: ctx.userId,
  });
  back("/app/strategy", "ok", "Strategie als Vorschlag gespeichert");
}

export async function approveStrategy(f: FormData) {
  await call("/app/strategy", "approve_strategy", { p_strategy: s(f, "id") });
  back("/app/strategy", "ok", "Strategie freigegeben");
}

export async function createGoal(f: FormData) {
  const { ctx, org, company } = await scope();
  await insert("/app/strategy", "goals", {
    organization_id: org, company_id: company, strategy_id: opt(f, "strategy_id"), title: s(f, "title"),
    metric_key: s(f, "metric_key"), target: Number(s(f, "target").replace(",", ".")), unit: opt(f, "unit"),
    horizon: s(f, "horizon"), period_start: s(f, "period_start"), period_end: s(f, "period_end"), created_by: ctx.userId,
  });
  back("/app/strategy", "ok", "Ziel angelegt");
}

export async function setGoalStatus(f: FormData) {
  await update("/app/strategy", "goals", s(f, "id"), { status: s(f, "status") });
  back("/app/strategy", "ok", "Zielstatus aktualisiert");
}

// ------------------------------------------------------------------ Marketingkanäle
export async function addChannel(f: FormData) {
  const { ctx, org, company } = await scope();
  const caps = s(f, "capabilities").split(",").map((x) => x.trim()).filter(Boolean);
  await insert("/app/channels", "company_channels", {
    organization_id: org, company_id: company, definition_id: s(f, "definition_id"), label: s(f, "label"),
    status: "planned", strategy: opt(f, "strategy"), custom_capabilities: caps.length ? caps : null,
    monthly_budget_micros: s(f, "monthly_budget") ? toMicros(s(f, "monthly_budget")) : null, owner_user_id: ctx.userId,
  });
  back("/app/channels", "ok", "Kanal angelegt (Status: geplant)");
}

export async function setChannelStatus(f: FormData) {
  await update("/app/channels", "company_channels", s(f, "id"), { status: s(f, "status") });
  back("/app/channels", "ok", "Kanalstatus aktualisiert");
}

// ------------------------------------------------------------------ Vertrieb & CRM
export async function createOpportunity(f: FormData) {
  const { ctx, org, company } = await scope();
  const supabase = await createClient();
  const leadId = opt(f, "lead_id");
  let contactId: string | null = null, campaignId: string | null = null;
  if (leadId) {
    const { data } = await supabase.from("leads").select("contact_id, campaign_id").eq("id", leadId).single();
    contactId = data?.contact_id ?? null;
    campaignId = data?.campaign_id ?? null;
  }
  const id = await insert("/app/sales", "opportunities", {
    organization_id: org, company_id: company, lead_id: leadId, contact_id: contactId, campaign_id: campaignId,
    title: s(f, "title"), stage: "open", next_step: opt(f, "next_step"), next_step_due: opt(f, "next_step_due"),
    owner_user_id: ctx.userId, created_by: ctx.userId,
  });
  redirect(`/app/sales/${id}?ok=${encodeURIComponent("Verkaufschance angelegt")}`);
}

export async function updateOpportunity(f: FormData) {
  const id = s(f, "id");
  const stage = s(f, "stage");
  if (["won", "lost", "quote_received"].includes(stage))
    back(`/app/sales/${id}`, "err", "Gewonnen/verloren und Angebote kommen ausschließlich aus dem Kaufmännischen OS");
  await update(`/app/sales/${id}`, "opportunities", id, {
    stage, next_step: opt(f, "next_step"), next_step_due: opt(f, "next_step_due"),
  });
  back(`/app/sales/${id}`, "ok", "Gespeichert");
}

export async function requestQuote(f: FormData) {
  const id = s(f, "id");
  await call(`/app/sales/${id}`, "request_quote", { p_opportunity: id, p_note: opt(f, "note") });
  back(`/app/sales/${id}`, "ok", "Angebotsanforderung an das Kaufmännische OS übergeben (Event quote.requested)");
}

export async function addActivity(f: FormData) {
  const { ctx, org, company } = await scope();
  const path = s(f, "back");
  await insert(path, "contact_activities", {
    organization_id: org, company_id: company, contact_id: opt(f, "contact_id"), lead_id: opt(f, "lead_id"),
    opportunity_id: opt(f, "opportunity_id"), kind: s(f, "kind"), direction: s(f, "direction") || "internal",
    summary: s(f, "summary"), due_at: opt(f, "due_at"), user_id: ctx.userId,
  });
  back(path, "ok", "Aktivität gespeichert");
}

export async function completeActivity(f: FormData) {
  const path = s(f, "back");
  await update(path, "contact_activities", s(f, "id"), { done_at: new Date().toISOString() });
  back(path, "ok", "Erledigt");
}

export async function recordPermission(f: FormData) {
  const { ctx, org, company } = await scope();
  const path = s(f, "back");
  await insert(path, "contact_permissions", {
    organization_id: org, company_id: company, contact_id: s(f, "contact_id"), channel: s(f, "channel"),
    basis: s(f, "basis"), granted: s(f, "granted") !== "no", evidence: s(f, "evidence"), recorded_by: ctx.userId,
  });
  back(path, "ok", "Einwilligung/Widerspruch protokolliert");
}

export async function eraseContact(f: FormData) {
  const path = s(f, "back") || "/app/sales";
  if (s(f, "confirm") !== "LÖSCHEN") back(path, "err", "Zur Bestätigung LÖSCHEN eingeben");
  await call(path, "privacy_erase_contact", { p_contact: s(f, "contact_id"), p_reason: s(f, "reason") || "Löschanfrage" });
  back(path, "ok", "Kontakt anonymisiert und gesperrt");
}

// ------------------------------------------------------------------ Testadapter Kaufmännisches OS
export async function createTestOpportunity(f: FormData) {
  const { company } = await scope();
  const id = (await call("/app/integrations", "create_test_opportunity", { p_company: company, p_title: s(f, "title") || "Testvorgang" })) as string;
  redirect(`/app/sales/${id}?ok=${encodeURIComponent("Testvorgang angelegt (Testdaten)")}`);
}

export async function simulateCommercial(f: FormData) {
  const id = s(f, "id");
  const amount = s(f, "amount");
  await call(`/app/sales/${id}`, "simulate_commercial_event", {
    p_opportunity: id, p_type: s(f, "type"), p_amount_eur: amount ? Number(amount.replace(",", ".")) : null,
  });
  back(`/app/sales/${id}`, "ok", "Test-Event verarbeitet (testData=true)");
}

// ------------------------------------------------------------------ Integrationen
export async function createConnection(f: FormData) {
  const { company } = await scope();
  const r = (await call("/app/integrations", "create_event_connection", {
    p_company: company, p_label: s(f, "label"), p_mode: s(f, "mode"),
    p_outbound_url: opt(f, "outbound_url"), p_remote_base_url: opt(f, "remote_base_url"),
    p_remote_token: opt(f, "remote_token"), p_outbound_secret: opt(f, "outbound_secret"),
  })) as { connection_id: string; webhook_secret: string; pull_token: string };
  // Geheimnisse nur einmal anzeigen: über kurzlebiges Flash-Cookie statt URL
  const { cookies } = await import("next/headers");
  (await cookies()).set("mso_once", JSON.stringify(r), { httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production", path: "/app/integrations", maxAge: 120 });
  redirect(`/app/integrations?ok=${encodeURIComponent("Verbindung angelegt – Zugangsdaten jetzt sichern, sie werden nur einmal angezeigt")}`);
}

export async function setConnectionStatus(f: FormData) {
  await call("/app/integrations", "set_event_connection_status", { p_connection: s(f, "id"), p_status: s(f, "status") });
  back("/app/integrations", "ok", "Status geändert");
}

export async function createApiToken(f: FormData) {
  const { org } = await scope();
  const tok = (await call("/app/integrations", "create_api_token", { p_org: org, p_label: s(f, "label") || "Jarvis" })) as string;
  const { cookies } = await import("next/headers");
  (await cookies()).set("mso_once", JSON.stringify({ jarvis_token: tok }), { httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production", path: "/app/integrations", maxAge: 120 });
  redirect(`/app/integrations?ok=${encodeURIComponent("Jarvis-Token erstellt – jetzt sichern")}`);
}

export async function revokeApiToken(f: FormData) {
  await call("/app/integrations", "revoke_api_token", { p_token: s(f, "id") });
  back("/app/integrations", "ok", "Token widerrufen");
}

// ------------------------------------------------------------------ Controlling & Berichte
export async function generateReportAction(f: FormData) {
  const { company } = await scope();
  const id = (await call("/app/reports", "generate_report", { p_company: company, p_kind: s(f, "kind") || "management" })) as string;
  redirect(`/app/reports?r=${id}&ok=${encodeURIComponent("Bericht erstellt")}`);
}

export async function addMetric(f: FormData) {
  const { ctx, org, company } = await scope();
  await insert("/app/costs", "metric_observations", {
    organization_id: org, company_id: company, campaign_id: opt(f, "campaign_id"), company_channel_id: opt(f, "company_channel_id"),
    metric_key: s(f, "metric_key"), value: Number(s(f, "value").replace(",", ".")), period_start: s(f, "period_start"),
    period_end: s(f, "period_end"), source_key: "manual", freshness: "manual", recorded_by: ctx.userId,
  });
  back("/app/costs", "ok", "Kennzahl erfasst (Quelle: manuell)");
}

// ------------------------------------------------------------------ Autonomie
export async function savePolicyRule(f: FormData) {
  const { company } = await scope();
  await call("/app/settings/autonomy", "set_policy_rule", {
    p_company: company, p_scope_kind: s(f, "scope_kind"), p_scope_ref: s(f, "scope_ref") || "*", p_autonomy: Number(s(f, "autonomy")),
    p_budget_mode: s(f, "budget_mode") || "advisory", p_note: opt(f, "note"), p_enabled: true,
  });
  back("/app/settings/autonomy", "ok", "Regel gespeichert (versioniert, protokolliert)");
}

export async function togglePolicyRule(f: FormData) {
  const { company } = await scope();
  const supabase = await createClient();
  const { data: r } = await supabase.from("policy_rules").select("scope_kind, scope_ref, autonomy, budget_mode").eq("id", s(f, "id")).single();
  if (!r) back("/app/settings/autonomy", "err", "Regel nicht gefunden");
  await call("/app/settings/autonomy", "set_policy_rule", {
    p_company: company, p_scope_kind: r.scope_kind, p_scope_ref: r.scope_ref, p_autonomy: r.autonomy,
    p_budget_mode: r.budget_mode, p_note: null, p_enabled: s(f, "enabled") === "true",
  });
  back("/app/settings/autonomy", "ok", "Regel aktualisiert");
}

// ------------------------------------------------------------------ Medienbibliothek
const ALLOWED = /^(image\/(png|jpeg|webp|gif)|video\/(mp4|quicktime|webm)|audio\/(mpeg|wav|mp4)|application\/pdf)$/;

/**
 * Registriert eine Datei, die der Browser direkt (mit Nutzer-JWT, Storage-RLS) in den privaten Bucket geladen hat.
 * Prüft Pfad (eigene Firma), Typ, Größe und dass das Objekt tatsächlich existiert.
 */
export async function registerMedia(meta: {
  path: string; fileName: string; mimeType: string; size: number; sha256: string;
  campaignId?: string; tags?: string; rightsOwner?: string; license?: string; rightsNote?: string;
}): Promise<{ ok: boolean; error?: string; duplicate?: boolean }> {
  const { ctx, org, company } = await scope();
  if (!meta.path.startsWith(`${company}/`)) return { ok: false, error: "Ungültiger Speicherpfad" };
  if (!ALLOWED.test(meta.mimeType)) return { ok: false, error: `Dateityp ${meta.mimeType || "unbekannt"} nicht erlaubt` };
  if (!(meta.size > 0 && meta.size <= 50 * 1024 * 1024)) return { ok: false, error: "Datei größer als 50 MB" };
  if (!/^[0-9a-f]{64}$/.test(meta.sha256)) return { ok: false, error: "Prüfsumme fehlt" };
  const supabase = await createClient();
  const { error: exErr } = await supabase.storage.from("media").createSignedUrl(meta.path, 30);
  if (exErr) return { ok: false, error: "Datei nicht im Speicher gefunden" };
  const { data: existing } = await supabase.from("media_files").select("id").eq("storage_path", meta.path).maybeSingle();
  if (existing) return { ok: true, duplicate: true };
  const { error } = await supabase.from("media_files").insert({
    organization_id: org, company_id: company, campaign_id: meta.campaignId || null, storage_path: meta.path,
    file_name: meta.fileName.slice(0, 200), mime_type: meta.mimeType, size_bytes: meta.size, sha256: meta.sha256, origin: "upload",
    rights: { owner: meta.rightsOwner || null, license: meta.license || null, note: meta.rightsNote || null },
    tags: (meta.tags ?? "").split(",").map((t) => t.trim()).filter(Boolean), uploaded_by: ctx.userId,
  });
  if (error) return { ok: false, error: friendly(error.message) };
  revalidatePath("/app/media");
  return { ok: true };
}

export async function setMediaApproval(f: FormData) {
  await update("/app/media", "media_files", s(f, "id"), { approval_state: s(f, "state") });
  back("/app/media", "ok", "Status aktualisiert");
}

/** Liest einmalig anzuzeigende Zugangsdaten und löscht sie im selben Schritt (nur einmal abrufbar). */
export async function consumeOnce(): Promise<Record<string, string> | null> {
  const { cookies } = await import("next/headers");
  const store = await cookies();
  const raw = store.get("mso_once")?.value;
  if (!raw) return null;
  store.set("mso_once", "", { path: "/app/integrations", maxAge: 0 });
  try { return JSON.parse(raw) as Record<string, string>; } catch { return null; }
}
