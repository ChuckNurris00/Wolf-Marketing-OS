import { createClient } from "@/lib/supabase/server";
import { renderPdf } from "@/lib/pdf";
import type { Row } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ type: string; id: string }> }) {
  const { type, id } = await ctx.params;
  if (type !== "quote" && type !== "invoice") return new Response("Nicht gefunden", { status: 404 });
  const sb = await createClient();
  const { data: auth } = await sb.auth.getUser();
  if (!auth.user) return new Response("Nicht angemeldet", { status: 401 });
  const table = type === "quote" ? "kos_quotes" : "kos_invoices";
  const { data: doc } = await sb.from(table).select("*").eq("id", id).maybeSingle();
  if (!doc) return new Response("Nicht gefunden", { status: 404 });
  const [{ data: lines }, { data: totals }, { data: cust }, { data: settings }, { data: rates }] = await Promise.all([
    sb.from("kos_lines").select("*").eq(`${type}_id`, id).order("position").order("created_at"),
    sb.rpc("kos_document_totals", { p_type: type, p_id: id }),
    sb.from("kos_customers").select("*").eq("id", doc.customer_id).single(),
    sb.from("kos_company_settings").select("*").eq("company_id", doc.company_id).single(),
    sb.from("kos_tax_rates").select("id, invoice_note").eq("company_id", doc.company_id),
  ]);
  const issued = type === "invoice" ? !["draft", "pending_approval"].includes(doc.status) : !["draft", "pending_approval"].includes(doc.status);
  const issuer = (type === "invoice" && doc.issuer_snapshot ? doc.issuer_snapshot : settings ?? {}) as Row;
  const customer = (type === "invoice" && doc.customer_snapshot ? doc.customer_snapshot : cust ?? {}) as Row;
  const missing: string[] = [];
  if (!issuer.legal_name) missing.push("Firmenname");
  if (!issuer.street || !issuer.city) missing.push("Firmenanschrift");
  if (type === "invoice" && !issuer.tax_number && !issuer.vat_id) missing.push("Steuernummer/USt-IdNr.");
  const used = new Set(((lines ?? []) as Row[]).map((l) => l.tax_rate_id));
  const taxNotes = ((rates ?? []) as Row[]).filter((r) => used.has(r.id) && r.invoice_note).map((r) => String(r.invoice_note));
  const fd = (s?: string | null) => (s ? new Intl.DateTimeFormat("de-DE", { dateStyle: "medium" }).format(new Date(s)) : "");
  const meta: [string, string][] = type === "quote"
    ? [["Datum", fd(doc.created_at)], ...(doc.version > 1 ? [["Version", String(doc.version)] as [string, string]] : []), ...(doc.valid_until ? [["Gültig bis", fd(doc.valid_until)] as [string, string]] : []), ...(customer.customer_no ? [["Kunden-Nr.", String(customer.customer_no)] as [string, string]] : [])]
    : [["Rechnungsdatum", fd(doc.issue_date) || "bei Freigabe"],
       ["Leistung", doc.service_date ? fd(doc.service_date) : doc.service_period_from ? `${fd(doc.service_period_from)} – ${fd(doc.service_period_to)}` : "fehlt"],
       ...(doc.due_date ? [["Fällig", fd(doc.due_date)] as [string, string]] : []), ...(customer.customer_no ? [["Kunden-Nr.", String(customer.customer_no)] as [string, string]] : []),
       ...(customer.vat_id ? [["USt-IdNr. Kunde", String(customer.vat_id)] as [string, string]] : [])];
  const title = type === "quote" ? "Angebot" : ({ invoice: "Rechnung", partial: "Abschlagsrechnung", final: "Schlussrechnung", credit_note: "Stornorechnung" } as Record<string, string>)[doc.kind];
  const bytes = await renderPdf({
    kind: type, title, number: doc.number, date: doc.issue_date ?? doc.created_at, draft: !issued, missing, issuer, customer, meta,
    intro: doc.intro_text, closing: doc.closing_text, lines: (lines ?? []) as Row[], discountPct: Number(doc.discount_pct ?? 0),
    totals: totals as never, taxNotes,
  });
  const name = `${title}-${doc.number ?? "Entwurf"}.pdf`.replace(/[^A-Za-z0-9._-]/g, "_");
  return new Response(Buffer.from(bytes), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${name}"`, "Cache-Control": "private, no-store" } });
}
