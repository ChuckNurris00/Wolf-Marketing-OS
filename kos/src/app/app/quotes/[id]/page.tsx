import Link from "next/link";
import { notFound } from "next/navigation";
import { requireCompany, can } from "@/lib/context";
import { createClient } from "@/lib/supabase/server";
import { Badge, Button, Card, Field, LinkButton, Notice, PageHeader, inputClass } from "@/components/ui";
import { ApprovalPanel, LinesEditor, OverrideStatus, StatusBadge, TotalsCard, type Approval, type Line } from "@/components/doc";
import { APPROVAL_STATE, QUOTE_STATUS, d, dt } from "@/lib/format";
import { approvalHistory, linesOf, lookups, pendingApproval, totals } from "@/lib/data";
import { deleteDraft, markQuoteSent, newQuoteVersion, orderFromQuote, recordQuoteDecision, requestApproval, updateQuote } from "../../actions";
import type { PageProps, Row } from "@/lib/types";

export default async function QuotePage({ params }: PageProps) {
  const { id } = await params;
  const ctx = await requireCompany();
  const sb = await createClient();
  const { data: q } = await sb.from("kos_quotes").select("*, kos_customers(name)").eq("id", id).eq("company_id", ctx.company.id).maybeSingle();
  if (!q) notFound();
  const [lines, t, ap, hist, lk, ord] = await Promise.all([
    linesOf("quote", id), totals("quote", id), pendingApproval("quote", id), approvalHistory("quote", id), lookups(ctx.company.id),
    sb.from("kos_orders").select("id, number").eq("quote_id", id).maybeSingle(),
  ]);
  const draft = q.status === "draft";
  const write = can(ctx, "kos.write");
  const showPeriod = (ctx.settings?.industry_modules ?? []).includes("rental") || lines.some((l) => l.period_from);
  const back = `/app/quotes/${id}`;
  return (
    <>
      <PageHeader title={<>{q.number ? `Angebot ${q.number} · Version ${q.version}` : "Angebotsentwurf"} <StatusBadge map={QUOTE_STATUS} status={q.status} /></>}
        sub={<>{q.kos_customers?.name} · {q.title}{q.source_ref && <> · <Badge tone="info">aus Marketing OS</Badge></>}</>}
        actions={<>
          {q.number && <LinkButton href={`/api/pdf/quote/${id}`}>PDF</LinkButton>}
          {!q.number && lines.length > 0 && <LinkButton href={`/api/pdf/quote/${id}`}>Vorschau-PDF</LinkButton>}
          {q.calculation_id && <LinkButton href={`/app/calculations/${q.calculation_id}`}>Kalkulation</LinkButton>}
        </>} />
      {q.previous_quote_id && <div className="mb-4"><Notice>Ersetzt <Link className="underline" href={`/app/quotes/${q.previous_quote_id}`}>Version {q.version - 1}</Link>.</Notice></div>}
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Card title="Kopf">
            <form action={updateQuote} className="grid gap-3 md:grid-cols-2">
              <input type="hidden" name="id" value={id} />
              <fieldset disabled={!draft || !write} className="contents">
                <Field label="Titel"><input name="title" defaultValue={q.title} className={inputClass} /></Field>
                <Field label="Kunde"><select name="customer_id" defaultValue={q.customer_id} className={inputClass}>
                  {lk.customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
                <Field label="Gültig bis"><input type="date" name="valid_until" defaultValue={q.valid_until ?? ""} className={inputClass} /></Field>
                <Field label="Rabatt %" hint="wird bei Freigabe als Risiko markiert"><input name="discount_pct" defaultValue={String(q.discount_pct).replace(".", ",")} className={inputClass} /></Field>
                <div className="md:col-span-2"><Field label="Einleitungstext"><textarea name="intro_text" rows={2} defaultValue={q.intro_text ?? ""} className={inputClass} /></Field></div>
                <div className="md:col-span-2"><Field label="Schlusstext / Konditionen"><textarea name="closing_text" rows={2} defaultValue={q.closing_text ?? ""} className={inputClass} /></Field></div>
                {draft && write && <div><Button variant="secondary">Speichern</Button></div>}
              </fieldset>
            </form>
          </Card>
          <LinesEditor docType="quote" docId={id} lines={lines as Line[]} editable={draft && write} items={lk.items} taxRates={lk.taxRates}
            discountPct={Number(q.discount_pct)} showPeriod={showPeriod} />
        </div>
        <div className="space-y-5">
          <TotalsCard totals={t} discountPct={Number(q.discount_pct)} />
          <Card title="Nächster Schritt">
            {draft && write && <div className="space-y-2">
              <form action={requestApproval}><input type="hidden" name="type" value="quote" /><input type="hidden" name="id" value={id} />
                <Button className="w-full">Zur Freigabe einreichen</Button></form>
              <form action={deleteDraft}><input type="hidden" name="type" value="quote" /><input type="hidden" name="id" value={id} />
                <Button variant="ghost" className="w-full text-err">Entwurf löschen</Button></form>
              <p className="text-[12.5px] text-muted">Ein verbindliches Angebot entsteht erst nach menschlicher Freigabe (KOS-011). Dann wird die Nummer vergeben und der Inhalt gesperrt.</p>
            </div>}
            {q.status === "pending_approval" && <p className="text-[14px]">Wartet auf Freigabe.</p>}
            {q.status === "approved" && write && <form action={markQuoteSent} className="space-y-2">
              <input type="hidden" name="id" value={id} />
              <Field label="Versandweg" hint="Versand selbst erfolgt außerhalb (z. B. per E-Mail oder über das Marketing OS)"><input name="channel" placeholder="E-Mail, Post, persönlich" className={inputClass} /></Field>
              <Button className="w-full">Als versendet markieren</Button></form>}
            {["approved", "sent"].includes(q.status) && write && <form action={recordQuoteDecision} className="mt-4 space-y-2 border-t border-line pt-4">
              <input type="hidden" name="id" value={id} />
              <Field label="Angenommen durch (Kundenseite)"><input name="signer" className={inputClass} /></Field>
              <Field label="Notiz / Nachweis"><input name="note" placeholder="z. B. unterschriebenes Angebot vom …" className={inputClass} /></Field>
              <div className="flex gap-2"><Button name="decision" value="accepted">Annahme dokumentieren</Button>
                <Button name="decision" value="declined" variant="danger">Ablehnung</Button></div></form>}
            {q.status === "accepted" && (ord.data ? <p className="text-[14px]">Auftrag: <Link className="text-info underline" href={`/app/orders/${ord.data.id}`}>{ord.data.number}</Link></p>
              : write && <form action={orderFromQuote}><input type="hidden" name="id" value={id} /><Button className="w-full">Auftrag anlegen</Button></form>)}
            {q.status === "accepted" && <p className="mt-2 text-[13px] text-muted">Angenommen {dt(q.decided_at)} durch {q.customer_signer}.</p>}
            {["approved", "sent", "declined", "expired"].includes(q.status) && write &&
              <form action={newQuoteVersion} className="mt-3"><input type="hidden" name="id" value={id} /><Button variant="secondary" className="w-full">Neue Version (ändern)</Button></form>}
          </Card>
          {ap && <ApprovalPanel approval={ap as Approval} backPath={back} canApprove={can(ctx, "kos.approve")} canAdmin={can(ctx, "kos.admin")}
            userId={ctx.userId} fourEyes={!!ctx.settings?.four_eyes} />}
          {hist.length > 0 && <Card title="Freigabeverlauf"><ul className="space-y-1 text-[13.5px]">
            {(hist as Row[]).map((h) => <li key={h.id} className="flex flex-wrap items-center gap-2"><StatusBadge map={APPROVAL_STATE} status={h.state} />
              <span className="text-muted">{d(h.decided_at ?? h.created_at)}</span>{h.override && <Badge tone="warn">Übersteuerung</Badge>}{h.self_approved && <Badge>Selbstfreigabe</Badge>}
              {h.decision_comment && <span className="text-muted">„{h.decision_comment}“</span>}</li>)}</ul></Card>}
          {can(ctx, "kos.admin") && !["draft"].includes(q.status) &&
            <OverrideStatus type="quote" id={id} options={[["draft", "Zurück auf Entwurf"], ["cancelled", "Stornieren"], ["expired", "Abgelaufen"]]} />}
        </div>
      </div>
    </>
  );
}
