"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { COMPANY_COOKIE, requireCompany } from "@/lib/context";
import { toCents, toNum } from "@/lib/format";

const s = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const n = (f: FormData, k: string) => s(f, k) || null;

/** DB-Meldungen fuer die Oberflaeche; keine Interna. */
function friendly(msg?: string) {
  if (!msg) return "Unbekannter Fehler";
  if (/row-level security|permission denied/i.test(msg)) return "Keine Berechtigung für diese Aktion";
  if (/duplicate key.*(sku|customer_no)/i.test(msg)) return "Diese Nummer ist bereits vergeben";
  if (/foreign key/i.test(msg)) return "Verknüpfter Datensatz gehört nicht zu dieser Firma oder existiert nicht";
  if (/check constraint/i.test(msg)) return "Ungültiger Wert (bitte Eingaben prüfen)";
  return msg.slice(0, 300);
}

function back(path: string, kind: "ok" | "err", msg: string): never {
  const sep = path.includes("?") ? "&" : "?";
  redirect(`${path}${sep}${kind}=${encodeURIComponent(msg)}`);
}

function parse<T>(path: string, fn: () => T): T {
  try {
    return fn();
  } catch (e) {
    back(path, "err", e instanceof Error ? e.message : "Ungültige Eingabe");
  }
}

async function rpc<T = unknown>(path: string, fn: string, args: Record<string, unknown>): Promise<T> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(fn, args);
  if (error) back(path, "err", friendly(error.message));
  return data as T;
}

async function mutate(path: string, op: (sb: Awaited<ReturnType<typeof createClient>>) => PromiseLike<{ error: { message: string } | null }>) {
  const supabase = await createClient();
  const { error } = await op(supabase);
  if (error) back(path, "err", friendly(error.message));
}

async function insertId(path: string, table: string, row: Record<string, unknown>): Promise<string> {
  const supabase = await createClient();
  const { data, error } = await supabase.from(table).insert(row).select("id").single();
  if (error || !data) back(path, "err", friendly(error?.message));
  return (data as { id: string }).id;
}

const scope = async () => {
  const ctx = await requireCompany();
  return { organization_id: ctx.company.organization_id, company_id: ctx.company.id };
};

// ------------------------------------------------------------------ Firma
export async function switchCompany(f: FormData) {
  const store = await cookies();
  store.set(COMPANY_COOKIE, s(f, "company_id"), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/" });
  redirect("/app");
}

// ------------------------------------------------------------------ Einstellungen
export async function saveSettings(f: FormData) {
  const ctx = await requireCompany();
  const path = "/app/settings";
  const row = parse(path, () => ({
    legal_name: n(f, "legal_name"), street: n(f, "street"), postal_code: n(f, "postal_code"), city: n(f, "city"),
    country: n(f, "country"), tax_number: n(f, "tax_number"), vat_id: n(f, "vat_id"), email: n(f, "email"), phone: n(f, "phone"),
    website: n(f, "website"), bank_name: n(f, "bank_name"), iban: n(f, "iban"), bic: n(f, "bic"),
    register_info: n(f, "register_info"), managing_directors: n(f, "managing_directors"), document_footer: n(f, "document_footer"),
    payment_terms_days: toNum(s(f, "payment_terms_days")), quote_validity_days: toNum(s(f, "quote_validity_days")),
    four_eyes: f.get("four_eyes") === "on",
    industry_modules: f.getAll("industry_modules").map(String),
  }));
  await mutate(path, (sb) => sb.from("kos_company_settings").update(row).eq("company_id", ctx.company.id));
  back(path, "ok", "Einstellungen gespeichert");
}

export async function confirmMasterData() {
  const ctx = await requireCompany();
  await rpc("/app/settings", "kos_confirm_master_data", { p_company: ctx.company.id });
  back("/app/settings", "ok", "Firmenstammdaten bestätigt");
}

export async function addTaxRate(f: FormData) {
  const path = "/app/settings";
  const rate = parse(path, () => toNum(s(f, "rate_percent")));
  if (rate === null || !s(f, "label")) back(path, "err", "Bezeichnung und Satz angeben");
  await insertId(path, "kos_tax_rates", { ...(await scope()), label: s(f, "label"), rate_percent: rate, invoice_note: n(f, "invoice_note") });
  back(path, "ok", "Steuersatz angelegt");
}

export async function toggleTaxRate(f: FormData) {
  await mutate("/app/settings", (sb) => sb.from("kos_tax_rates").update({ active: s(f, "active") === "true" }).eq("id", s(f, "id")));
  back("/app/settings", "ok", "Steuersatz aktualisiert");
}

export async function saveNumberRange(f: FormData) {
  const path = "/app/settings";
  const padding = parse(path, () => toNum(s(f, "padding")));
  await mutate(path, (sb) => sb.from("kos_number_ranges").update({ prefix: s(f, "prefix"), padding }).eq("id", s(f, "id")));
  back(path, "ok", "Nummernkreis gespeichert");
}

export async function createApiKey(f: FormData) {
  const ctx = await requireCompany();
  const res = await rpc<{ connection_id: string; api_key: string; webhook_secret: string }>("/app/settings/integrations",
    "kos_create_api_key", { p_company: ctx.company.id, p_label: s(f, "label") });
  const store = await cookies();
  // Einmalige Anzeige der Geheimnisse (kurzlebig, httpOnly, nur dieser Pfad)
  store.set("kos_new_key", JSON.stringify(res), { httpOnly: true, sameSite: "strict", maxAge: 120, path: "/app/settings/integrations",
    secure: process.env.NODE_ENV === "production" });
  redirect("/app/settings/integrations?ok=" + encodeURIComponent("Verbindung angelegt – Zugangsdaten jetzt kopieren, sie werden nur einmal angezeigt"));
}

export async function revokeApiKey(f: FormData) {
  await rpc("/app/settings/integrations", "kos_revoke_api_key", { p_key: s(f, "id") });
  back("/app/settings/integrations", "ok", "Verbindung gesperrt");
}

export async function grantAccess(f: FormData) {
  const ctx = await requireCompany();
  await rpc("/app/settings/team", "grant_company_access", { p_company: ctx.company.id, p_email: s(f, "email"), p_role_code: s(f, "role") });
  back("/app/settings/team", "ok", "Zugriff erteilt");
}

export async function revokeAccess(f: FormData) {
  const ctx = await requireCompany();
  await rpc("/app/settings/team", "revoke_company_access", { p_company: ctx.company.id, p_user: s(f, "user_id") });
  back("/app/settings/team", "ok", "Zugriff entzogen");
}

// ------------------------------------------------------------------ Kunden
function customerRow(f: FormData) {
  return {
    customer_no: n(f, "customer_no"), kind: s(f, "kind") || "business", name: s(f, "name"), contact_person: n(f, "contact_person"),
    email: n(f, "email"), phone: n(f, "phone"), street: n(f, "street"), postal_code: n(f, "postal_code"), city: n(f, "city"),
    country: n(f, "country"), vat_id: n(f, "vat_id"), notes: n(f, "notes"),
  };
}

export async function createCustomer(f: FormData) {
  if (!s(f, "name")) back("/app/customers", "err", "Name fehlt");
  const id = await insertId("/app/customers", "kos_customers", { ...(await scope()), ...customerRow(f) });
  back(`/app/customers/${id}`, "ok", "Kunde angelegt");
}

export async function updateCustomer(f: FormData) {
  const path = `/app/customers/${s(f, "id")}`;
  await mutate(path, (sb) => sb.from("kos_customers").update({ ...customerRow(f), status: s(f, "status") || "active" }).eq("id", s(f, "id")));
  back(path, "ok", "Kunde gespeichert");
}

// ------------------------------------------------------------------ Leistungen / Artikel
function itemRow(path: string, f: FormData) {
  return parse(path, () => ({
    sku: n(f, "sku"), name: s(f, "name"), description: n(f, "description"), kind: s(f, "kind") || "service", unit: s(f, "unit") || "Stk",
    cost_cents: toCents(s(f, "cost")), price_cents: toCents(s(f, "price")), min_price_cents: toCents(s(f, "min_price")),
    default_tax_rate_id: n(f, "default_tax_rate_id"),
  }));
}

export async function createItem(f: FormData) {
  if (!s(f, "name")) back("/app/items", "err", "Name fehlt");
  await insertId("/app/items", "kos_items", { ...(await scope()), ...itemRow("/app/items", f) });
  back("/app/items", "ok", "Leistung angelegt");
}

export async function updateItem(f: FormData) {
  const path = `/app/items/${s(f, "id")}`;
  await mutate(path, (sb) => sb.from("kos_items").update({ ...itemRow(path, f), active: f.get("active") === "on" }).eq("id", s(f, "id")));
  back(path, "ok", "Leistung gespeichert");
}

// ------------------------------------------------------------------ Kalkulation
export async function createCalculation(f: FormData) {
  const path = "/app/calculations";
  if (!s(f, "title")) back(path, "err", "Titel fehlt");
  const id = await insertId(path, "kos_calculations", {
    ...(await scope()), title: s(f, "title"), customer_id: n(f, "customer_id"),
    ...parse(path, () => ({ overhead_pct: toNum(s(f, "overhead_pct")) ?? 0, risk_pct: toNum(s(f, "risk_pct")) ?? 0, margin_pct: toNum(s(f, "margin_pct")) ?? 0 })),
  });
  back(`/app/calculations/${id}`, "ok", "Kalkulation angelegt");
}

export async function updateCalculation(f: FormData) {
  const path = `/app/calculations/${s(f, "id")}`;
  const row = parse(path, () => ({
    title: s(f, "title"), customer_id: n(f, "customer_id"), overhead_pct: toNum(s(f, "overhead_pct")) ?? 0,
    risk_pct: toNum(s(f, "risk_pct")) ?? 0, margin_pct: toNum(s(f, "margin_pct")) ?? 0, notes: n(f, "notes"), assumptions: n(f, "assumptions"),
  }));
  await mutate(path, (sb) => sb.from("kos_calculations").update(row).eq("id", s(f, "id")));
  back(path, "ok", "Kalkulation gespeichert");
}

export async function addCalcLine(f: FormData) {
  const calc = s(f, "calculation_id");
  const path = `/app/calculations/${calc}`;
  const supabase = await createClient();
  let unitCost = parse(path, () => toCents(s(f, "unit_cost")));
  let desc = s(f, "description");
  let unit = s(f, "unit");
  const itemId = n(f, "item_id");
  if (itemId) {
    const { data: it } = await supabase.from("kos_items").select("name, unit, cost_cents").eq("id", itemId).single();
    if (it) {
      desc = desc || it.name;
      unit = unit || it.unit;
      if (unitCost === null) unitCost = it.cost_cents;
    }
  }
  if (!desc) back(path, "err", "Beschreibung oder Leistung wählen");
  const row = parse(path, () => ({
    ...{ calculation_id: calc, item_id: itemId, description: desc, unit: unit || "Stk", unit_cost_cents: unitCost ?? 0,
      quantity: toNum(s(f, "quantity")) ?? 1, unit_price_cents: toCents(s(f, "unit_price")), tax_rate_id: n(f, "tax_rate_id"),
      position: toNum(s(f, "position")) ?? 0, cost_source: n(f, "cost_source") },
  }));
  await insertId(path, "kos_calc_lines", { ...(await scope()), ...row });
  back(path, "ok", "Position hinzugefügt");
}

export async function deleteCalcLine(f: FormData) {
  const path = `/app/calculations/${s(f, "calculation_id")}`;
  await mutate(path, (sb) => sb.from("kos_calc_lines").delete().eq("id", s(f, "id")));
  back(path, "ok", "Position entfernt");
}

export async function quoteFromCalculation(f: FormData) {
  const id = await rpc<string>(`/app/calculations/${s(f, "id")}`, "kos_create_quote_from_calculation", { p_calc: s(f, "id") });
  back(`/app/quotes/${id}`, "ok", "Angebotsentwurf aus Kalkulation erstellt");
}

// ------------------------------------------------------------------ Belegpositionen (Angebot, Auftrag, Rechnung)
const docPath = (type: string, id: string) => `/app/${type === "quote" ? "quotes" : type === "order" ? "orders" : "invoices"}/${id}`;

export async function addLine(f: FormData) {
  const type = s(f, "doc_type");
  const id = s(f, "doc_id");
  const path = docPath(type, id);
  const supabase = await createClient();
  let price = parse(path, () => toCents(s(f, "unit_price")));
  let cost = parse(path, () => toCents(s(f, "unit_cost")));
  let desc = s(f, "description");
  let unit = s(f, "unit");
  let tax = n(f, "tax_rate_id");
  const itemId = n(f, "item_id");
  if (itemId) {
    const { data: it } = await supabase.from("kos_items").select("name, unit, price_cents, cost_cents, default_tax_rate_id").eq("id", itemId).single();
    if (it) {
      desc = desc || it.name;
      unit = unit || it.unit;
      price = price ?? it.price_cents;
      cost = cost ?? it.cost_cents;
      tax = tax ?? it.default_tax_rate_id;
    }
  }
  if (!desc) back(path, "err", "Beschreibung oder Leistung wählen");
  if (price === null) back(path, "err", "Einzelpreis fehlt");
  const row = parse(path, () => ({
    [`${type}_id`]: id, item_id: itemId, description: desc, unit: unit || "Stk", quantity: toNum(s(f, "quantity")) ?? 1,
    unit_price_cents: price, unit_cost_cents: cost, tax_rate_id: tax, position: toNum(s(f, "position")) ?? 0,
    period_from: n(f, "period_from"), period_to: n(f, "period_to"),
  }));
  await insertId(path, "kos_lines", { ...(await scope()), ...row });
  back(path, "ok", "Position hinzugefügt");
}

export async function updateLine(f: FormData) {
  const path = docPath(s(f, "doc_type"), s(f, "doc_id"));
  const row = parse(path, () => ({
    description: s(f, "description"), quantity: toNum(s(f, "quantity")) ?? 1, unit: s(f, "unit") || "Stk",
    unit_price_cents: toCents(s(f, "unit_price")) ?? 0, tax_rate_id: n(f, "tax_rate_id"), position: toNum(s(f, "position")) ?? 0,
    period_from: n(f, "period_from"), period_to: n(f, "period_to"),
  }));
  await mutate(path, (sb) => sb.from("kos_lines").update(row).eq("id", s(f, "id")));
  back(path, "ok", "Position gespeichert");
}

export async function deleteLine(f: FormData) {
  const path = docPath(s(f, "doc_type"), s(f, "doc_id"));
  await mutate(path, (sb) => sb.from("kos_lines").delete().eq("id", s(f, "id")));
  back(path, "ok", "Position entfernt");
}

// ------------------------------------------------------------------ Angebote
export async function createQuote(f: FormData) {
  const path = "/app/quotes";
  if (!s(f, "customer_id") || !s(f, "title")) back(path, "err", "Kunde und Titel angeben");
  const ctx = await requireCompany();
  const days = ctx.settings?.quote_validity_days;
  const valid = days ? new Date(Date.now() + days * 86400000).toISOString().slice(0, 10) : null;
  const id = await insertId(path, "kos_quotes", { ...(await scope()), customer_id: s(f, "customer_id"), title: s(f, "title"), valid_until: valid });
  back(`/app/quotes/${id}`, "ok", "Angebotsentwurf angelegt");
}

export async function updateQuote(f: FormData) {
  const path = `/app/quotes/${s(f, "id")}`;
  const row = parse(path, () => ({
    title: s(f, "title"), customer_id: s(f, "customer_id"), intro_text: n(f, "intro_text"), closing_text: n(f, "closing_text"),
    valid_until: n(f, "valid_until"), discount_pct: toNum(s(f, "discount_pct")) ?? 0,
  }));
  await mutate(path, (sb) => sb.from("kos_quotes").update(row).eq("id", s(f, "id")));
  back(path, "ok", "Angebot gespeichert");
}

export async function requestApproval(f: FormData) {
  const type = s(f, "type");
  const path = docPath(type, s(f, "id"));
  await rpc(path, "kos_request_approval", { p_type: type, p_id: s(f, "id") });
  back(path, "ok", "Zur Freigabe eingereicht");
}

export async function decideApproval(f: FormData) {
  const path = s(f, "back") || "/app/approvals";
  await rpc(path, "kos_decide_approval", { p_approval: s(f, "id"), p_decision: s(f, "decision"), p_comment: n(f, "comment") });
  back(path, "ok", s(f, "decision") === "approved" ? "Freigegeben" : "Abgelehnt – Beleg ist wieder Entwurf");
}

export async function overrideApproval(f: FormData) {
  const path = s(f, "back") || "/app/approvals";
  await rpc(path, "kos_override_approval", { p_approval: s(f, "id"), p_decision: s(f, "decision"), p_reason: s(f, "reason") });
  back(path, "ok", "Übersteuerung ausgeführt und protokolliert");
}

export async function withdrawApproval(f: FormData) {
  const path = s(f, "back") || "/app/approvals";
  await rpc(path, "kos_withdraw_approval", { p_approval: s(f, "id") });
  back(path, "ok", "Freigabeantrag zurückgezogen – Beleg ist wieder Entwurf");
}

export async function markQuoteSent(f: FormData) {
  const path = `/app/quotes/${s(f, "id")}`;
  await rpc(path, "kos_quote_mark_sent", { p_quote: s(f, "id"), p_channel: n(f, "channel") });
  back(path, "ok", "Als versendet markiert");
}

export async function recordQuoteDecision(f: FormData) {
  const path = `/app/quotes/${s(f, "id")}`;
  await rpc(path, "kos_quote_record_decision", { p_quote: s(f, "id"), p_decision: s(f, "decision"), p_signer: n(f, "signer"), p_note: n(f, "note") });
  back(path, "ok", s(f, "decision") === "accepted" ? "Annahme dokumentiert" : "Ablehnung dokumentiert");
}

export async function newQuoteVersion(f: FormData) {
  const id = await rpc<string>(`/app/quotes/${s(f, "id")}`, "kos_quote_new_version", { p_quote: s(f, "id") });
  back(`/app/quotes/${id}`, "ok", "Neue Version als Entwurf angelegt");
}

export async function orderFromQuote(f: FormData) {
  const id = await rpc<string>(`/app/quotes/${s(f, "id")}`, "kos_create_order_from_quote", { p_quote: s(f, "id") });
  back(`/app/orders/${id}`, "ok", "Auftrag angelegt");
}

export async function deleteDraft(f: FormData) {
  const type = s(f, "type");
  await rpc(docPath(type, s(f, "id")), "kos_delete_draft", { p_type: type, p_id: s(f, "id") });
  back(type === "quote" ? "/app/quotes" : "/app/invoices", "ok", "Entwurf gelöscht");
}

export async function overrideStatus(f: FormData) {
  const type = s(f, "type");
  const path = type === "service_record" ? `/app/orders/${s(f, "order_id")}` : docPath(type, s(f, "id"));
  await rpc(path, "kos_override_status", { p_type: type, p_id: s(f, "id"), p_status: s(f, "status"), p_reason: s(f, "reason") });
  back(path, "ok", "Status übersteuert und protokolliert");
}

// ------------------------------------------------------------------ Auftraege
export async function createOrder(f: FormData) {
  if (!s(f, "customer_id") || !s(f, "title")) back("/app/orders", "err", "Kunde und Titel angeben");
  const id = await rpc<string>("/app/orders", "kos_create_order", { p_customer: s(f, "customer_id"), p_title: s(f, "title") });
  back(`/app/orders/${id}`, "ok", "Direktauftrag angelegt");
}

export async function updateOrder(f: FormData) {
  const path = `/app/orders/${s(f, "id")}`;
  const row = { title: s(f, "title"), description: n(f, "description"), planned_start: n(f, "planned_start"), planned_end: n(f, "planned_end"),
    responsible: n(f, "responsible"), location: n(f, "location") };
  await mutate(path, (sb) => sb.from("kos_orders").update(row).eq("id", s(f, "id")));
  back(path, "ok", "Auftrag gespeichert");
}

export async function setOrderStatus(f: FormData) {
  const path = `/app/orders/${s(f, "id")}`;
  await rpc(path, "kos_set_order_status", { p_order: s(f, "id"), p_status: s(f, "status"), p_reason: n(f, "reason") });
  back(path, "ok", "Status geändert");
}

export async function addServiceRecord(f: FormData) {
  const order = s(f, "order_id");
  const path = `/app/orders/${order}`;
  const checklist = s(f, "checklist").split("\n").map((l) => l.trim()).filter(Boolean)
    .map((l) => ({ label: l.replace(/^\[x\]\s*/i, "").replace(/^\[\s?\]\s*/, ""), done: /^\[x\]/i.test(l) }));
  const row = parse(path, () => ({
    order_id: order, performed_on: s(f, "performed_on"), performed_by: n(f, "performed_by"), hours: toNum(s(f, "hours")),
    description: s(f, "description"), checklist,
  }));
  if (!row.performed_on || !row.description) back(path, "err", "Datum und Beschreibung angeben");
  await insertId(path, "kos_service_records", { ...(await scope()), ...row });
  back(path, "ok", "Leistungsnachweis erfasst (Entwurf)");
}

export async function submitServiceRecord(f: FormData) {
  const path = `/app/orders/${s(f, "order_id")}`;
  await rpc(path, "kos_submit_service_record", { p_record: s(f, "id") });
  back(path, "ok", "Zur Abnahme eingereicht");
}

export async function decideServiceRecord(f: FormData) {
  const path = `/app/orders/${s(f, "order_id")}`;
  await rpc(path, "kos_decide_service_record", { p_record: s(f, "id"), p_decision: s(f, "decision"), p_signoff_name: n(f, "signoff"), p_comment: n(f, "comment") });
  back(path, "ok", s(f, "decision") === "accepted" ? "Leistung abgenommen" : "Nachbesserung angefordert");
}

export async function deleteServiceRecord(f: FormData) {
  const path = `/app/orders/${s(f, "order_id")}`;
  await mutate(path, (sb) => sb.from("kos_service_records").delete().eq("id", s(f, "id")));
  back(path, "ok", "Entwurf gelöscht");
}

export async function invoiceFromOrder(f: FormData) {
  const id = await rpc<string>(`/app/orders/${s(f, "id")}`, "kos_create_invoice_from_order", { p_order: s(f, "id"), p_kind: s(f, "kind") });
  back(`/app/invoices/${id}`, "ok", "Rechnungsentwurf angelegt – bitte prüfen und zur Freigabe einreichen");
}

// ------------------------------------------------------------------ Rechnungen
export async function createInvoice(f: FormData) {
  if (!s(f, "customer_id") || !s(f, "title")) back("/app/invoices", "err", "Kunde und Titel angeben");
  const id = await insertId("/app/invoices", "kos_invoices", { ...(await scope()), customer_id: s(f, "customer_id"), title: s(f, "title"), kind: "invoice" });
  back(`/app/invoices/${id}`, "ok", "Rechnungsentwurf angelegt");
}

export async function updateInvoice(f: FormData) {
  const path = `/app/invoices/${s(f, "id")}`;
  const row = parse(path, () => ({
    title: s(f, "title"), intro_text: n(f, "intro_text"), closing_text: n(f, "closing_text"), discount_pct: toNum(s(f, "discount_pct")) ?? 0,
    service_date: n(f, "service_date"), service_period_from: n(f, "service_period_from"), service_period_to: n(f, "service_period_to"),
    due_date: n(f, "due_date"),
  }));
  await mutate(path, (sb) => sb.from("kos_invoices").update(row).eq("id", s(f, "id")));
  back(path, "ok", "Rechnung gespeichert");
}

export async function recordPayment(f: FormData) {
  const path = `/app/invoices/${s(f, "id")}`;
  const amount = parse(path, () => toCents(s(f, "amount")));
  await rpc(path, "kos_record_payment", { p_invoice: s(f, "id"), p_amount_cents: amount, p_received_on: s(f, "received_on"),
    p_method: n(f, "method"), p_reference: n(f, "reference") });
  back(path, "ok", "Zahlung erfasst");
}

export async function createCreditNote(f: FormData) {
  const id = await rpc<string>(`/app/invoices/${s(f, "id")}`, "kos_create_credit_note", { p_invoice: s(f, "id"), p_reason: s(f, "reason") });
  back(`/app/invoices/${id}`, "ok", "Stornorechnung als Entwurf angelegt – zur Freigabe einreichen");
}
