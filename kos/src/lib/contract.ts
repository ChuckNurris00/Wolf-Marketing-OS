/**
 * Abbildung interner KOS-Ereignisse auf den Event-Vertrag v1.0 des Marketing & Sales OS
 * (contracts/events.schema.json). Geld als {amountMicros: string, currency}. Keine PII.
 */
export type KosEvent = {
  seq: number; id: string; type: string; subject_type: string; subject_id: string; payload: Record<string, unknown>;
  occurred_at: string; organization_id: string; company_id: string; aggregate_version: number;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const money = (cents: unknown) => ({ amountMicros: String(BigInt(Math.round(Number(cents ?? 0))) * 10000n), currency: "EUR" });

export function toEnvelope(e: KosEvent) {
  const p = e.payload ?? {};
  const opp = typeof p.source_ref === "string" && UUID.test(p.source_ref) ? p.source_ref : null;
  let type: string | null = null;
  let data: Record<string, unknown> = {};
  switch (e.type) {
    case "quote.approved":
      if (opp) { type = "quote.created"; data = { quoteId: e.subject_id, opportunityId: opp, netAmount: money(p.net_cents) }; }
      break;
    case "order.created":
      if (opp) { type = "order.won"; data = { orderId: e.subject_id, opportunityId: opp, netAmount: money(p.net_cents) }; }
      break;
    case "quote.declined":
      if (opp) { type = "order.lost"; data = { orderId: e.subject_id, opportunityId: opp, reason: String(p.note ?? "Angebot abgelehnt") }; }
      break;
    case "invoice.issued":
      if (opp) { type = "invoice.issued"; data = { invoiceId: e.subject_id, orderId: String(p.order_id ?? ""), netAmount: money(p.net_cents) }; }
      break;
    case "invoice.paid":
    case "invoice.partially_paid":
      if (p.payment_id) { type = "payment.received"; data = { paymentId: String(p.payment_id), invoiceId: e.subject_id, amount: money(p.amount_cents) }; }
      break;
    case "order.completed":
      if (opp) { type = "order.costs.updated"; data = { orderId: e.subject_id, directCosts: money(p.direct_cost_cents), complete: Boolean(p.cost_complete) }; }
      break;
  }
  if (!type) return null;
  return {
    id: e.id, schemaVersion: "1.0", type, source: "Kaufmännisches OS", organizationId: e.organization_id, companyId: e.company_id,
    aggregateId: e.subject_id, aggregateVersion: Math.max(1, Number(e.aggregate_version)), occurredAt: new Date(e.occurred_at).toISOString(),
    correlationId: opp ?? e.id, testData: false, data,
  };
}

export function bearer(req: Request) {
  const h = req.headers.get("authorization") ?? "";
  return h.toLowerCase().startsWith("bearer ") ? h.slice(7).trim() : "";
}

export function apiError(message: string) {
  const status = /ungültig/i.test(message) ? 401 : /keinen Zugriff/i.test(message) ? 403 : 400;
  return Response.json({ error: message.slice(0, 300) }, { status });
}
