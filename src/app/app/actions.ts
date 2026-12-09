"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { COMPANY_COOKIE, requireCompany } from "@/lib/context";
import { landingFromForm, printFromForm, landingTemplate, printTemplate } from "@/lib/content";
import { toMicros } from "@/lib/format";
import { estimateDraftCostMicros } from "@/lib/ai/pricing";

const s = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

/** Fehlermeldungen der DB (Rechte/Policy) in die UI tragen, ohne Interna preiszugeben. */
function friendly(msg?: string) {
  if (!msg) return "Unbekannter Fehler";
  if (/row-level security|permission denied/i.test(msg)) return "Keine Berechtigung für diese Aktion";
  if (/duplicate key.*slug|landing_pages_domain_slug/i.test(msg)) return "Diese Adresse (Slug) ist bereits vergeben";
  return msg.replace(/^.*?:\s*/, "").slice(0, 300);
}

function back(path: string, kind: "ok" | "err", msg: string): never {
  const sep = path.includes("?") ? "&" : "?";
  redirect(`${path}${sep}${kind}=${encodeURIComponent(msg)}`);
}

async function rpc(path: string, fn: string, args: Record<string, unknown>) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(fn, args);
  if (error) back(path, "err", friendly(error.message));
  return data;
}

// ------------------------------------------------------------------ Firma
export async function switchCompany(formData: FormData) {
  const id = s(formData, "company_id");
  const store = await cookies();
  store.set(COMPANY_COOKIE, id, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/" });
  redirect(s(formData, "next") || "/app");
}

// ------------------------------------------------------------------ Kampagnen
export async function createCampaign(formData: FormData) {
  const ctx = await requireCompany();
  const supabase = await createClient();
  const name = s(formData, "name");
  if (name.length < 2) back("/app/campaigns/new", "err", "Bitte einen Namen angeben");
  const briefing = {
    area: s(formData, "area"),
    offer: s(formData, "offer"),
    target_action: s(formData, "target_action"),
    quantity: s(formData, "quantity"),
    distribution_team: s(formData, "distribution_team"),
    approval_owner: s(formData, "approval_owner"),
    allowed_claims: s(formData, "allowed_claims"),
    open_questions: s(formData, "open_questions"),
  };
  const { data, error } = await supabase
    .from("campaigns")
    .insert({
      organization_id: ctx.company.organization_id,
      company_id: ctx.company.id,
      name,
      objective: s(formData, "objective") || "Anfragen gewinnen",
      audience: { description: s(formData, "audience") },
      briefing,
      starts_at: s(formData, "starts_at") || null,
      ends_at: s(formData, "ends_at") || null,
      owner_user_id: ctx.userId,
      created_by: ctx.userId,
    })
    .select("id")
    .single();
  if (error) back("/app/campaigns/new", "err", friendly(error.message));
  redirect(`/app/campaigns/${data!.id}?ok=${encodeURIComponent("Kampagne angelegt")}`);
}

export async function updateCampaign(formData: FormData) {
  const id = s(formData, "id");
  const path = `/app/campaigns/${id}`;
  const supabase = await createClient();
  const { data: cur } = await supabase.from("campaigns").select("brief_version").eq("id", id).single();
  const { error } = await supabase
    .from("campaigns")
    .update({
      name: s(formData, "name"),
      objective: s(formData, "objective"),
      status: s(formData, "status"),
      audience: { description: s(formData, "audience") },
      briefing: {
        area: s(formData, "area"),
        offer: s(formData, "offer"),
        target_action: s(formData, "target_action"),
        quantity: s(formData, "quantity"),
        distribution_team: s(formData, "distribution_team"),
        approval_owner: s(formData, "approval_owner"),
        allowed_claims: s(formData, "allowed_claims"),
        open_questions: s(formData, "open_questions"),
      },
      starts_at: s(formData, "starts_at") || null,
      ends_at: s(formData, "ends_at") || null,
      brief_version: (cur?.brief_version ?? 1) + 1,
    })
    .eq("id", id);
  if (error) back(path, "err", friendly(error.message));
  revalidatePath(path);
  back(path, "ok", "Briefing gespeichert");
}

// ------------------------------------------------------------------ Content
export async function createAsset(formData: FormData) {
  const ctx = await requireCompany();
  const campaign = s(formData, "campaign_id");
  const kind = s(formData, "kind");
  const path = `/app/campaigns/${campaign}/content`;
  const name = s(formData, "name") || (kind === "landingpage" ? "Landingpage" : "Flyer A5");
  const body = kind === "landingpage" ? landingTemplate(ctx.company.name) : printTemplate(ctx.company.name);
  const slug = kind === "landingpage" ? s(formData, "slug").toLowerCase() : null;
  const id = await rpc(path, "create_asset", { p_campaign: campaign, p_kind: kind, p_name: name, p_body: body, p_slug: slug });
  redirect(`/app/content/${id}?ok=${encodeURIComponent("Entwurf aus Vorlage angelegt – bitte Platzhalter ersetzen")}`);
}

export async function saveVersion(formData: FormData) {
  const asset = s(formData, "asset_id");
  const kind = s(formData, "kind");
  const path = `/app/content/${asset}`;
  const body = kind === "landingpage" ? landingFromForm(formData) : printFromForm(formData);
  await rpc(path, "create_content_version", { p_asset: asset, p_body: body });
  revalidatePath(path);
  back(path, "ok", "Neue Version gespeichert");
}

export async function restoreVersion(formData: FormData) {
  const asset = s(formData, "asset_id");
  const path = `/app/content/${asset}`;
  await rpc(path, "restore_content_version", { p_version: s(formData, "version_id") });
  back(path, "ok", "Version als neue aktuelle Version übernommen");
}

export async function requestApproval(formData: FormData) {
  const asset = s(formData, "asset_id");
  const path = `/app/content/${asset}`;
  await rpc(path, "request_approval", { p_version: s(formData, "version_id"), p_action_type: s(formData, "action_type") });
  back(path, "ok", "Freigabe beantragt");
}

export async function decideApproval(formData: FormData) {
  const path = s(formData, "back") || "/app/approvals";
  await rpc(path, "decide_approval", {
    p_approval: s(formData, "approval_id"),
    p_decision: s(formData, "decision"),
    p_comment: s(formData, "comment") || null,
  });
  back(path, "ok", s(formData, "decision") === "approved" ? "Freigegeben" : "Abgelehnt");
}

export async function publishLanding(formData: FormData) {
  const path = s(formData, "back");
  await rpc(path, "publish_landing_page", { p_landing_page: s(formData, "landing_page_id") });
  back(path, "ok", "Landingpage ist veröffentlicht");
}

export async function unpublishLanding(formData: FormData) {
  const path = s(formData, "back");
  await rpc(path, "unpublish_landing_page", { p_landing_page: s(formData, "landing_page_id") });
  back(path, "ok", "Landingpage offline genommen");
}

export async function createTrackingLink(formData: FormData) {
  const path = s(formData, "back");
  const code = await rpc(path, "create_tracking_link", {
    p_landing_page: s(formData, "landing_page_id"),
    p_channel: s(formData, "channel") || "print",
    p_variant: s(formData, "variant") || null,
  });
  back(path, "ok", `QR-Code ${code} erzeugt`);
}

export async function setTrackingStatus(formData: FormData) {
  const path = s(formData, "back");
  await rpc(path, "set_tracking_link_status", { p_code: s(formData, "code"), p_status: s(formData, "status") });
  back(path, "ok", "Status geändert");
}

// ------------------------------------------------------------------ KI-Auftraege
export async function enqueueDraft(formData: FormData) {
  const asset = s(formData, "asset_id");
  const path = `/app/content/${asset}`;
  const instructions = s(formData, "instructions").slice(0, 2000);
  await rpc(path, "enqueue_job", {
    p_campaign: s(formData, "campaign_id"),
    p_kind: "content.draft_copy",
    p_input: { asset_id: asset, kind: s(formData, "kind"), instructions },
    p_estimated_micros: estimateDraftCostMicros(),
    p_logical_key: null,
  });
  back(path, "ok", "KI-Entwurf beauftragt – erscheint als neue Version, sobald der Worker fertig ist");
}

export async function cancelJob(formData: FormData) {
  const path = s(formData, "back") || "/app/jobs";
  await rpc(path, "cancel_job", { p_job: s(formData, "job_id") });
  back(path, "ok", "Abbruch angefordert");
}

export async function retryJob(formData: FormData) {
  const path = s(formData, "back") || "/app/jobs";
  await rpc(path, "retry_job", { p_job: s(formData, "job_id") });
  back(path, "ok", "Erneut eingereiht");
}

// ------------------------------------------------------------------ Leads
export async function updateLead(formData: FormData) {
  const id = s(formData, "id");
  const path = `/app/leads/${id}`;
  const supabase = await createClient();
  const outcome = s(formData, "outcome");
  const { error } = await supabase
    .from("leads")
    .update({
      status: s(formData, "status"),
      assigned_user_id: s(formData, "assigned_user_id") || null,
      outcome: outcome || null,
      outcome_source: outcome ? "manuell bestätigt" : null,
      notes: s(formData, "notes") || null,
    })
    .eq("id", id);
  if (error) back(path, "err", friendly(error.message));
  back(path, "ok", "Lead aktualisiert");
}

export async function rescoreLead(formData: FormData) {
  const id = s(formData, "id");
  const path = `/app/leads/${id}`;
  await rpc(path, "rescore_lead", {
    p_lead: id,
    p_updates: {
      postal_code: s(formData, "postal_code"),
      pv_consultation: s(formData, "pv_consultation"),
      flat_roof: s(formData, "flat_roof"),
      timeframe: s(formData, "timeframe"),
    },
  });
  back(path, "ok", "Neu bewertet");
}

// ------------------------------------------------------------------ Budgets & Kosten
export async function createBudget(formData: FormData) {
  const ctx = await requireCompany();
  const path = "/app/costs";
  const supabase = await createClient();
  let limit: number;
  try {
    limit = toMicros(s(formData, "limit"));
  } catch {
    back(path, "err", "Ungültiger Betrag");
  }
  const { error } = await supabase.from("budgets").insert({
    organization_id: ctx.company.organization_id,
    company_id: ctx.company.id,
    campaign_id: s(formData, "campaign_id") || null,
    category: s(formData, "category"),
    limit_micros: limit!,
    period_start: s(formData, "period_start"),
    period_end: s(formData, "period_end"),
    mode: s(formData, "mode") || "hard",
  });
  if (error) back(path, "err", friendly(error.message));
  back(path, "ok", "Budget angelegt");
}

export async function recordCost(formData: FormData) {
  const ctx = await requireCompany();
  const path = "/app/costs";
  let amount: number;
  try {
    amount = toMicros(s(formData, "amount"));
  } catch {
    back(path, "err", "Ungültiger Betrag");
  }
  await rpc(path, "record_cost", {
    p_company: ctx.company.id,
    p_campaign: s(formData, "campaign_id") || null,
    p_provider: s(formData, "provider") || "manuell",
    p_usage_key: s(formData, "usage_key") || `manual:${crypto.randomUUID()}`,
    p_category: s(formData, "category"),
    p_amount_micros: amount!,
    p_state: s(formData, "state"),
    p_description: s(formData, "description"),
    p_evidence_url: s(formData, "evidence_url") || null,
  });
  back(path, "ok", "Kosten erfasst");
}

// ------------------------------------------------------------------ Einstellungen
export async function updateProfile(formData: FormData) {
  const ctx = await requireCompany();
  const path = "/app/settings";
  const supabase = await createClient();
  const { data: last } = await supabase
    .from("company_profiles")
    .select("version")
    .eq("company_id", ctx.company.id)
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle();
  const { error } = await supabase.from("company_profiles").insert({
    organization_id: ctx.company.organization_id,
    company_id: ctx.company.id,
    version: (last?.version ?? 0) + 1,
    business_model: s(formData, "business_model"),
    website_url: s(formData, "website_url") || null,
    brand: { color: s(formData, "brand_color"), phone: s(formData, "phone"), email: s(formData, "email"), address: s(formData, "address") },
    legal_notice: { responsible: s(formData, "responsible"), imprint_url: s(formData, "imprint_url"), privacy_url: s(formData, "privacy_url") },
  });
  if (error) back(path, "err", friendly(error.message));
  back(path, "ok", "Profil als neue Version gespeichert");
}

export async function toggleFeature(formData: FormData) {
  const ctx = await requireCompany();
  const path = "/app/settings";
  const supabase = await createClient();
  const { error } = await supabase
    .from("company_features")
    .update({ enabled: s(formData, "enabled") === "true" })
    .eq("company_id", ctx.company.id)
    .eq("feature_key", s(formData, "feature_key"));
  if (error) back(path, "err", friendly(error.message));
  back(path, "ok", "Funktion geändert");
}

export async function updateScoring(formData: FormData) {
  const ctx = await requireCompany();
  const path = "/app/settings";
  const supabase = await createClient();
  const regions = s(formData, "regions").split(/[\s,;]+/).filter((r) => /^\d{5}$/.test(r));
  const { data: cur } = await supabase
    .from("company_features").select("config").eq("company_id", ctx.company.id).eq("feature_key", "lead.classify").single();
  const config = {
    ...(cur?.config ?? {}),
    regions,
    confirmed: s(formData, "confirmed") === "on",
    confirmed_by: s(formData, "confirmed") === "on" ? ctx.displayName : null,
    confirmed_at: s(formData, "confirmed") === "on" ? new Date().toISOString() : null,
  };
  const { error } = await supabase
    .from("company_features").update({ config }).eq("company_id", ctx.company.id).eq("feature_key", "lead.classify");
  if (error) back(path, "err", friendly(error.message));
  back(path, "ok", "Bewertungsregel gespeichert");
}

export async function grantAccess(formData: FormData) {
  const ctx = await requireCompany();
  const path = "/app/settings";
  await rpc(path, "grant_company_access", { p_company: ctx.company.id, p_email: s(formData, "email"), p_role_code: s(formData, "role") });
  back(path, "ok", "Zugriff vergeben");
}

export async function revokeAccess(formData: FormData) {
  const ctx = await requireCompany();
  const path = "/app/settings";
  await rpc(path, "revoke_company_access", { p_company: ctx.company.id, p_user: s(formData, "user_id") });
  back(path, "ok", "Zugriff entzogen");
}
