import { createClient } from "@/lib/supabase/server";
import type { Row } from "@/lib/types";
import type { Item, TaxRate, Totals } from "@/components/doc";

export async function lookups(companyId: string) {
  const sb = await createClient();
  const [c, i, t] = await Promise.all([
    sb.from("kos_customers").select("id, name, customer_no, status").eq("company_id", companyId).eq("status", "active").order("name"),
    sb.from("kos_items").select("id, name, unit, price_cents, cost_cents, kind, default_tax_rate_id").eq("company_id", companyId).eq("active", true).order("name"),
    sb.from("kos_tax_rates").select("id, label, rate_percent, active").eq("company_id", companyId).order("rate_percent", { ascending: false }),
  ]);
  return { customers: (c.data ?? []) as Row[], items: (i.data ?? []) as Item[], taxRates: (t.data ?? []) as TaxRate[] };
}

export async function totals(type: "quote" | "order" | "invoice", id: string): Promise<Totals> {
  const sb = await createClient();
  const { data } = await sb.rpc("kos_document_totals", { p_type: type, p_id: id });
  return (data ?? { net: 0, tax: 0, gross: 0, lines: 0, missing_tax: 0, cost: null, cost_complete: false, by_rate: [] }) as Totals;
}

export async function linesOf(type: "quote" | "order" | "invoice", id: string) {
  const sb = await createClient();
  const { data } = await sb.from("kos_lines").select("*").eq(`${type}_id`, id).order("position").order("created_at");
  return (data ?? []) as Row[];
}

export async function pendingApproval(type: "quote" | "invoice", id: string) {
  const sb = await createClient();
  const { data } = await sb.from("kos_approvals").select("*").eq("subject_type", type).eq("subject_id", id).eq("state", "pending").maybeSingle();
  return data as Row | null;
}

export async function approvalHistory(type: "quote" | "invoice", id: string) {
  const sb = await createClient();
  const { data } = await sb.from("kos_approvals").select("id, state, decided_at, decision_comment, override, self_approved, created_at, risk_flags")
    .eq("subject_type", type).eq("subject_id", id).order("created_at", { ascending: false });
  return (data ?? []) as Row[];
}
