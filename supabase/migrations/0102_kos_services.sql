-- 0102 Kaufmaennisches OS – Geschaeftslogik als RPCs (deterministisch, nachvollziehbar, auditiert)
-- Prozess: Kalkulation -> Angebot -> Freigabe -> Annahme -> Auftrag -> Leistungsnachweis -> Rechnung -> Zahlung
-- Statuswechsel ausschliesslich hier. Jede RPC prueft Mitgliedschaft und Recht selbst (security definer, search_path='').

-- ---------------------------------------------------------------- Hilfsfunktionen
create or replace function app.kos_unlock() returns void language sql set search_path = '' as $$
  select set_config('kos.bypass_lock', 'on', true); $$;
create or replace function app.kos_lock() returns void language sql set search_path = '' as $$
  select set_config('kos.bypass_lock', 'off', true); $$;

create or replace function app.kos_event(p_org uuid, p_company uuid, p_type text, p_subject_type text,
  p_subject uuid, p_payload jsonb default '{}'::jsonb)
returns void language sql security definer set search_path = '' as $$
  insert into public.kos_events (organization_id, company_id, event_type, subject_type, subject_id, payload)
  values (p_org, p_company, p_type, p_subject_type, p_subject, coalesce(p_payload, '{}'::jsonb));
$$;

create or replace function app.kos_default_prefix(p_doc text) returns text language sql immutable set search_path = '' as $$
  select case p_doc when 'quote' then 'AN-' when 'order' then 'AU-' when 'invoice' then 'RE-'
                    when 'credit_note' then 'GS-' else 'KD-' end $$;

-- Lueckenlose Nummernvergabe je Firma und Belegart (Zeilensperre)
create or replace function app.kos_next_number(p_org uuid, p_company uuid, p_doc text) returns text
language plpgsql security definer set search_path = '' as $$
declare r public.kos_number_ranges;
begin
  insert into public.kos_number_ranges (organization_id, company_id, doc_type, prefix)
  values (p_org, p_company, p_doc, app.kos_default_prefix(p_doc))
  on conflict (company_id, doc_type) do nothing;
  select * into r from public.kos_number_ranges where company_id = p_company and doc_type = p_doc for update;
  update public.kos_number_ranges set next_value = next_value + 1 where id = r.id;
  return r.prefix || lpad(r.next_value::text, r.padding, '0');
end $$;

create or replace function app.kos_settings(p_company uuid) returns public.kos_company_settings
language sql stable security definer set search_path = '' as $$
  select * from public.kos_company_settings where company_id = p_company $$;

-- Summen eines Belegs (genau ein Parameter gesetzt). Rabatt wirkt je Position vor Steuer.
create or replace function app.kos_totals(p_quote uuid, p_order uuid, p_invoice uuid, p_discount numeric)
returns jsonb language sql stable security definer set search_path = '' as $$
  with l as (
    select round(quantity * unit_price_cents * (1 - coalesce(p_discount, 0) / 100.0)) as net,
           tax_rate_percent as rate,
           case when unit_cost_cents is null then null else round(quantity * unit_cost_cents) end as cost
      from public.kos_lines
     where (p_quote is not null and quote_id = p_quote)
        or (p_order is not null and order_id = p_order)
        or (p_invoice is not null and invoice_id = p_invoice)
  ), g as (
    select rate, sum(net)::bigint as net, round(sum(net) * rate / 100.0)::bigint as tax
      from l where rate is not null group by rate
  )
  select jsonb_build_object(
    'lines', (select count(*) from l),
    'missing_tax', (select count(*) from l where rate is null),
    'net', coalesce((select sum(net) from l), 0)::bigint,
    'tax', coalesce((select sum(tax) from g), 0)::bigint,
    'gross', (coalesce((select sum(net) from l), 0) + coalesce((select sum(tax) from g), 0))::bigint,
    'cost', (select sum(cost) from l)::bigint,
    'cost_complete', not exists (select 1 from l where cost is null),
    'by_rate', coalesce((select jsonb_agg(jsonb_build_object('rate', rate, 'net', net, 'tax', tax) order by rate) from g), '[]'::jsonb))
$$;

-- Fingerabdruck des freizugebenden Inhalts (Kopf + Positionen)
create or replace function app.kos_digest(p_type text, p_id uuid) returns text
language plpgsql stable security definer set search_path = '' as $$
declare v jsonb;
begin
  if p_type = 'quote' then
    select jsonb_build_object('h', jsonb_build_object('customer', q.customer_id, 'title', q.title, 'intro', q.intro_text,
        'closing', q.closing_text, 'valid', q.valid_until, 'discount', q.discount_pct, 'version', q.version),
      'l', coalesce((select jsonb_agg(jsonb_build_object('d', l.description, 'q', l.quantity, 'u', l.unit, 'p', l.unit_price_cents,
        't', l.tax_rate_percent, 'f', l.period_from, 'to', l.period_to, 'i', l.item_id) order by l.position, l.id)
        from public.kos_lines l where l.quote_id = q.id), '[]'::jsonb))
      into v from public.kos_quotes q where q.id = p_id;
  else
    select jsonb_build_object('h', jsonb_build_object('customer', i.customer_id, 'title', i.title, 'intro', i.intro_text,
        'closing', i.closing_text, 'discount', i.discount_pct, 'kind', i.kind, 'sd', i.service_date,
        'pf', i.service_period_from, 'pt', i.service_period_to, 'due', i.due_date, 'cancels', i.cancels_invoice_id),
      'l', coalesce((select jsonb_agg(jsonb_build_object('d', l.description, 'q', l.quantity, 'u', l.unit, 'p', l.unit_price_cents,
        't', l.tax_rate_percent, 'f', l.period_from, 'to', l.period_to, 'i', l.item_id) order by l.position, l.id)
        from public.kos_lines l where l.invoice_id = i.id), '[]'::jsonb))
      into v from public.kos_invoices i where i.id = p_id;
  end if;
  return encode(extensions.digest(v::text, 'sha256'), 'hex');
end $$;

-- ---------------------------------------------------------------- Einrichtung
create or replace function public.kos_ensure_settings(p_company uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_org uuid; v_id uuid; d text;
begin
  select organization_id into v_org from public.companies where id = p_company;
  perform app.require(v_org is not null and app.has_company_permission(v_org, p_company, 'kos.read'), 'Keine Berechtigung');
  insert into public.kos_company_settings (organization_id, company_id) values (v_org, p_company)
  on conflict (company_id) do nothing;
  foreach d in array array['quote','order','invoice','credit_note'] loop
    insert into public.kos_number_ranges (organization_id, company_id, doc_type, prefix)
    values (v_org, p_company, d, app.kos_default_prefix(d)) on conflict (company_id, doc_type) do nothing;
  end loop;
  select id into v_id from public.kos_company_settings where company_id = p_company;
  return v_id;
end $$;

create or replace function public.kos_confirm_master_data(p_company uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare s public.kos_company_settings; v_user uuid := app.current_user_id();
begin
  select * into s from public.kos_company_settings where company_id = p_company for update;
  perform app.require(s.id is not null and app.has_company_permission(s.organization_id, p_company, 'kos.admin'), 'Keine Berechtigung');
  perform app.require(coalesce(s.legal_name,'') <> '' and coalesce(s.street,'') <> '' and coalesce(s.postal_code,'') <> ''
    and coalesce(s.city,'') <> '', 'Firmenname und Anschrift fehlen');
  perform app.require(coalesce(s.tax_number,'') <> '' or coalesce(s.vat_id,'') <> '', 'Steuernummer oder USt-IdNr. fehlt');
  update public.kos_company_settings set master_data_confirmed_by = v_user, master_data_confirmed_at = now() where id = s.id;
  perform app.audit(s.organization_id, p_company, 'user', v_user::text, 'kos.settings.confirm', 'company', p_company::text, 'success');
end $$;

-- ---------------------------------------------------------------- Kalkulation (KOS-009)
create or replace function app.kos_calc(p_calc uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare c public.kos_calculations; v_direct numeric; v_over numeric; v_risk numeric; v_self numeric; v_target numeric;
  v_factor numeric; v_lines jsonb; v_offer numeric; v_missing int; v_min_viol int;
begin
  select * into c from public.kos_calculations where id = p_calc;
  select coalesce(sum(round(quantity * unit_cost_cents)), 0) into v_direct from public.kos_calc_lines where calculation_id = p_calc;
  v_over := round(v_direct * c.overhead_pct / 100.0);
  v_risk := round((v_direct + v_over) * c.risk_pct / 100.0);
  v_self := v_direct + v_over + v_risk;
  v_target := round(v_self * (1 + c.margin_pct / 100.0));
  v_factor := case when v_direct > 0 then v_target / v_direct else null end;
  select coalesce(jsonb_agg(x order by (x->>'position')::int, x->>'id'), '[]'::jsonb),
         coalesce(sum((x->>'line_net')::numeric), 0),
         count(*) filter (where x->>'offer_unit' is null),
         count(*) filter (where (x->>'below_min')::boolean)
    into v_lines, v_offer, v_missing, v_min_viol
    from (
      select jsonb_build_object('id', l.id, 'position', l.position, 'description', l.description, 'quantity', l.quantity,
        'unit', l.unit, 'unit_cost', l.unit_cost_cents, 'line_cost', round(l.quantity * l.unit_cost_cents),
        'suggested_unit', case when v_factor is null then null else round(l.unit_cost_cents * v_factor) end,
        'manual_unit', l.unit_price_cents,
        'offer_unit', coalesce(l.unit_price_cents, case when v_factor is null then null else round(l.unit_cost_cents * v_factor) end, i.price_cents),
        'line_net', round(l.quantity * coalesce(l.unit_price_cents, case when v_factor is null then null else round(l.unit_cost_cents * v_factor) end, i.price_cents, 0)),
        'min_unit', i.min_price_cents,
        'below_min', i.min_price_cents is not null and coalesce(l.unit_price_cents, round(l.unit_cost_cents * coalesce(v_factor, 1))) < i.min_price_cents,
        'tax_rate_id', coalesce(l.tax_rate_id, i.default_tax_rate_id), 'item_id', l.item_id, 'cost_source', l.cost_source) as x
      from public.kos_calc_lines l left join public.kos_items i on i.id = l.item_id
      where l.calculation_id = p_calc
    ) s;
  return jsonb_build_object(
    'direct_cost', v_direct, 'overhead', v_over, 'risk', v_risk, 'cost_price', v_self, 'target_net', v_target,
    'offer_net', v_offer, 'contribution', v_offer - v_direct, 'profit', v_offer - v_self,
    'profit_pct', case when v_offer > 0 then round((v_offer - v_self) / v_offer * 100, 2) else null end,
    'below_cost', v_offer < v_self, 'missing_prices', v_missing, 'below_min_lines', v_min_viol,
    'formula', 'Selbstkosten = Einzelkosten + Gemeinkostenzuschlag + Wagniszuschlag; Zielpreis = Selbstkosten × (1 + Gewinnzuschlag)',
    'lines', v_lines);
end $$;

create or replace function public.kos_calculation_result(p_calc uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare c public.kos_calculations;
begin
  select * into c from public.kos_calculations where id = p_calc;
  perform app.require(c.id is not null and app.has_company_permission(c.organization_id, c.company_id, 'kos.read'), 'Keine Berechtigung');
  return app.kos_calc(p_calc);
end $$;

create or replace function public.kos_create_quote_from_calculation(p_calc uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare c public.kos_calculations; r jsonb; l jsonb; v_q uuid; s public.kos_company_settings; v_user uuid := app.current_user_id();
  v_pos int := 0;
begin
  select * into c from public.kos_calculations where id = p_calc for update;
  perform app.require(c.id is not null and app.has_company_permission(c.organization_id, c.company_id, 'kos.write'), 'Keine Berechtigung');
  perform app.require(c.customer_id is not null, 'Kalkulation hat keinen Kunden');
  r := app.kos_calc(p_calc);
  perform app.require(jsonb_array_length(r->'lines') > 0, 'Kalkulation hat keine Positionen');
  perform app.require((r->>'missing_prices')::int = 0, 'Für mindestens eine Position fehlt ein Preis');
  s := app.kos_settings(c.company_id);
  insert into public.kos_quotes (organization_id, company_id, customer_id, calculation_id, title, valid_until, source_ref, created_by)
  values (c.organization_id, c.company_id, c.customer_id, c.id, c.title,
    case when s.quote_validity_days is not null then current_date + s.quote_validity_days end, c.source_ref, v_user)
  returning id into v_q;
  for l in select * from jsonb_array_elements(r->'lines') loop
    v_pos := v_pos + 1;
    insert into public.kos_lines (organization_id, company_id, quote_id, position, item_id, description, quantity, unit,
      unit_price_cents, unit_cost_cents, tax_rate_id, source_line_id)
    values (c.organization_id, c.company_id, v_q, v_pos, nullif(l->>'item_id','')::uuid, l->>'description',
      (l->>'quantity')::numeric, l->>'unit', (l->>'offer_unit')::bigint, (l->>'unit_cost')::bigint,
      nullif(l->>'tax_rate_id','')::uuid, (l->>'id')::uuid);
  end loop;
  update public.kos_calculations set status = 'final' where id = c.id;
  perform app.audit(c.organization_id, c.company_id, 'user', v_user::text, 'kos.quote.create', 'quote', v_q::text, 'success',
    jsonb_build_object('calculation', c.id, 'offer_net', r->'offer_net', 'cost_price', r->'cost_price'));
  return v_q;
end $$;

-- ---------------------------------------------------------------- Summen lesen
create or replace function public.kos_document_totals(p_type text, p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_org uuid; v_company uuid; v_disc numeric;
begin
  if p_type = 'quote' then select organization_id, company_id, discount_pct into v_org, v_company, v_disc from public.kos_quotes where id = p_id;
  elsif p_type = 'order' then select organization_id, company_id, discount_pct into v_org, v_company, v_disc from public.kos_orders where id = p_id;
  else select organization_id, company_id, discount_pct into v_org, v_company, v_disc from public.kos_invoices where id = p_id; end if;
  perform app.require(v_org is not null and app.has_company_permission(v_org, v_company, 'kos.read'), 'Keine Berechtigung');
  return app.kos_totals(case when p_type = 'quote' then p_id end, case when p_type = 'order' then p_id end,
                        case when p_type = 'invoice' then p_id end, v_disc);
end $$;

-- ---------------------------------------------------------------- Freigaben (KOS-011, KOS-006)
create or replace function public.kos_request_approval(p_type text, p_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := app.current_user_id(); q public.kos_quotes; i public.kos_invoices; t jsonb; v_flags text[] := '{}';
  v_id uuid; v_digest text; s public.kos_company_settings; cust public.kos_customers; v_calc jsonb; v_missing text[] := '{}';
begin
  perform app.require(p_type in ('quote','invoice'), 'Unbekannter Belegtyp');
  if p_type = 'quote' then
    select * into q from public.kos_quotes where id = p_id for update;
    perform app.require(q.id is not null and app.has_company_permission(q.organization_id, q.company_id, 'kos.write'), 'Keine Berechtigung');
    perform app.require(q.status = 'draft', 'Nur Entwürfe können zur Freigabe eingereicht werden');
    t := app.kos_totals(q.id, null, null, q.discount_pct);
    perform app.require((t->>'lines')::int > 0, 'Angebot hat keine Positionen');
    perform app.require((t->>'missing_tax')::int = 0, 'Mindestens einer Position fehlt der Steuersatz');
    if q.valid_until is null then v_flags := v_flags || 'no_validity'::text; end if;
    if q.discount_pct > 0 then v_flags := v_flags || 'discount'::text; end if;
    if (t->>'cost_complete')::boolean and (t->>'cost') is not null and (t->>'net')::bigint < (t->>'cost')::bigint then
      v_flags := v_flags || 'below_direct_cost'::text; end if;
    if q.calculation_id is not null then
      v_calc := app.kos_calc(q.calculation_id);
      if (t->>'net')::numeric < (v_calc->>'cost_price')::numeric then v_flags := v_flags || 'below_cost_price'::text; end if;
    end if;
    if exists (select 1 from public.kos_lines l join public.kos_items it on it.id = l.item_id
               where l.quote_id = q.id and it.min_price_cents is not null
                 and round(l.unit_price_cents * (1 - q.discount_pct / 100.0)) < it.min_price_cents) then
      v_flags := v_flags || 'below_min_price'::text; end if;
    perform app.kos_unlock();
    update public.kos_quotes set status = 'pending_approval', net_cents = (t->>'net')::bigint, tax_cents = (t->>'tax')::bigint,
      gross_cents = (t->>'gross')::bigint where id = q.id;
    perform app.kos_lock();
    v_digest := app.kos_digest('quote', q.id);
    insert into public.kos_approvals (organization_id, company_id, subject_type, subject_id, action, digest, summary, risk_flags, requester_id)
    values (q.organization_id, q.company_id, 'quote', q.id, 'quote.issue', v_digest,
      t || jsonb_build_object('title', q.title, 'calculation', v_calc - 'lines'), v_flags, v_user)
    returning id into v_id;
    perform app.audit(q.organization_id, q.company_id, 'user', v_user::text, 'kos.approval.request', 'quote', q.id::text, 'success',
      jsonb_build_object('approval', v_id, 'flags', v_flags, 'net', t->'net'));
  else
    select * into i from public.kos_invoices where id = p_id for update;
    perform app.require(i.id is not null and app.has_company_permission(i.organization_id, i.company_id, 'kos.finance'), 'Keine Berechtigung');
    perform app.require(i.status = 'draft', 'Nur Entwürfe können zur Freigabe eingereicht werden');
    s := app.kos_settings(i.company_id);
    if coalesce(s.legal_name,'') = '' then v_missing := v_missing || 'Firmenname'::text; end if;
    if coalesce(s.street,'') = '' or coalesce(s.postal_code,'') = '' or coalesce(s.city,'') = '' then v_missing := v_missing || 'Firmenanschrift'::text; end if;
    if coalesce(s.tax_number,'') = '' and coalesce(s.vat_id,'') = '' then v_missing := v_missing || 'Steuernummer/USt-IdNr.'::text; end if;
    select * into cust from public.kos_customers where id = i.customer_id;
    if coalesce(cust.street,'') = '' or coalesce(cust.postal_code,'') = '' or coalesce(cust.city,'') = '' then
      v_missing := v_missing || 'Kundenanschrift'::text; end if;
    if i.service_date is null and i.service_period_from is null then v_missing := v_missing || 'Leistungsdatum/-zeitraum'::text; end if;
    if i.due_date is null and s.payment_terms_days is null then v_missing := v_missing || 'Fälligkeit (Zahlungsziel)'::text; end if;
    perform app.require(cardinality(v_missing) = 0, 'Pflichtangaben fehlen: ' || array_to_string(v_missing, ', '));
    t := app.kos_totals(null, null, i.id, i.discount_pct);
    perform app.require((t->>'lines')::int > 0, 'Rechnung hat keine Positionen');
    perform app.require((t->>'missing_tax')::int = 0, 'Mindestens einer Position fehlt der Steuersatz');
    if i.kind = 'credit_note' then v_flags := v_flags || 'credit_note'::text; end if;
    if i.order_id is null and i.kind <> 'credit_note' then v_flags := v_flags || 'no_order'::text; end if;
    perform app.kos_unlock();
    update public.kos_invoices set status = 'pending_approval', net_cents = (t->>'net')::bigint, tax_cents = (t->>'tax')::bigint,
      gross_cents = (t->>'gross')::bigint where id = i.id;
    perform app.kos_lock();
    v_digest := app.kos_digest('invoice', i.id);
    insert into public.kos_approvals (organization_id, company_id, subject_type, subject_id, action, digest, summary, risk_flags, requester_id)
    values (i.organization_id, i.company_id, 'invoice', i.id, 'invoice.issue', v_digest, t || jsonb_build_object('title', i.title, 'kind', i.kind),
      v_flags, v_user)
    returning id into v_id;
    perform app.audit(i.organization_id, i.company_id, 'user', v_user::text, 'kos.approval.request', 'invoice', i.id::text, 'success',
      jsonb_build_object('approval', v_id, 'flags', v_flags, 'gross', t->'gross'));
  end if;
  return v_id;
end $$;

-- Interne Umsetzung einer Entscheidung (gemeinsam fuer normale Entscheidung und Owner-Uebersteuerung)
create or replace function app.kos_apply_decision(p_ap public.kos_approvals, p_decision text, p_comment text,
  p_user uuid, p_override boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare q public.kos_quotes; i public.kos_invoices; s public.kos_company_settings; cust public.kos_customers;
  v_num text; v_self boolean := p_ap.requester_id = p_user;
begin
  perform app.require(app.kos_digest(p_ap.subject_type, p_ap.subject_id) = p_ap.digest, 'Inhalt hat sich seit der Einreichung geändert');
  update public.kos_approvals set state = p_decision, decided_by = p_user, decided_at = now(), decision_comment = p_comment,
    self_approved = v_self, override = p_override where id = p_ap.id;
  perform app.kos_unlock();
  if p_ap.subject_type = 'quote' then
    select * into q from public.kos_quotes where id = p_ap.subject_id for update;
    if p_decision = 'approved' then
      v_num := coalesce(q.number, app.kos_next_number(q.organization_id, q.company_id, 'quote'));
      update public.kos_quotes set status = 'approved', number = v_num, approval_id = p_ap.id, content_digest = p_ap.digest where id = q.id;
      perform app.kos_event(q.organization_id, q.company_id, 'quote.approved', 'quote', q.id,
        jsonb_build_object('number', v_num, 'version', q.version, 'net_cents', q.net_cents, 'gross_cents', q.gross_cents, 'source_ref', q.source_ref));
    else
      update public.kos_quotes set status = 'draft' where id = q.id;
    end if;
  else
    select * into i from public.kos_invoices where id = p_ap.subject_id for update;
    if p_decision = 'approved' then
      s := app.kos_settings(i.company_id);
      select * into cust from public.kos_customers where id = i.customer_id;
      v_num := app.kos_next_number(i.organization_id, i.company_id, case when i.kind = 'credit_note' then 'credit_note' else 'invoice' end);
      update public.kos_invoices set status = 'issued', number = v_num, approval_id = p_ap.id, content_digest = p_ap.digest,
        issued_at = now(), issue_date = current_date,
        due_date = coalesce(i.due_date, current_date + s.payment_terms_days),
        issuer_snapshot = to_jsonb(s) - 'id' - 'row_version' - 'created_at' - 'updated_at' - 'autonomy',
        customer_snapshot = to_jsonb(cust) - 'custom' - 'row_version' - 'created_at' - 'updated_at'
      where id = i.id;
      if i.kind = 'credit_note' and i.cancels_invoice_id is not null then
        update public.kos_invoices set status = 'cancelled', cancel_reason = coalesce(cancel_reason, 'Storniert durch ' || v_num)
         where id = i.cancels_invoice_id;
        update public.kos_orders o set status = 'completed'
          from public.kos_invoices orig
         where orig.id = i.cancels_invoice_id and o.id = orig.order_id and orig.kind = 'final' and o.status = 'invoiced';
      elsif i.kind = 'final' and i.order_id is not null then
        update public.kos_orders set status = 'invoiced' where id = i.order_id;
      end if;
      perform app.kos_event(i.organization_id, i.company_id, 'invoice.issued', 'invoice', i.id,
        jsonb_build_object('number', v_num, 'kind', i.kind, 'net_cents', i.net_cents, 'gross_cents', i.gross_cents, 'order_id', i.order_id,
          'source_ref', (select qx.source_ref from public.kos_orders ox join public.kos_quotes qx on qx.id = ox.quote_id where ox.id = i.order_id)));
    else
      update public.kos_invoices set status = 'draft' where id = i.id;
    end if;
  end if;
  perform app.kos_lock();
  perform app.audit(p_ap.organization_id, p_ap.company_id, 'user', p_user::text,
    case when p_override then 'kos.approval.override.' else 'kos.approval.' end || p_decision,
    p_ap.subject_type, p_ap.subject_id::text, 'success',
    jsonb_build_object('approval', p_ap.id, 'self_approved', v_self, 'override', p_override, 'comment', p_comment,
      'digest', p_ap.digest, 'number', v_num));
end $$;

create or replace function public.kos_decide_approval(p_approval uuid, p_decision text, p_comment text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := app.current_user_id(); ap public.kos_approvals; s public.kos_company_settings;
begin
  select * into ap from public.kos_approvals where id = p_approval for update;
  perform app.require(ap.id is not null and app.has_company_permission(ap.organization_id, ap.company_id, 'kos.approve'),
    'Keine Freigabeberechtigung');
  perform app.require(ap.state = 'pending', 'Freigabe ist nicht offen');
  perform app.require(p_decision in ('approved','rejected'), 'Ungültige Entscheidung');
  perform app.require(p_decision = 'approved' or coalesce(trim(p_comment),'') <> '', 'Bitte Ablehnung begründen');
  if ap.subject_type = 'invoice' then
    perform app.require(app.has_company_permission(ap.organization_id, ap.company_id, 'kos.finance'), 'Rechnungsfreigabe erfordert Finanzrecht');
  end if;
  s := app.kos_settings(ap.company_id);
  if coalesce(s.four_eyes, false) and ap.requester_id = v_user then
    perform app.audit(ap.organization_id, ap.company_id, 'user', v_user::text, 'kos.approval.decide', ap.subject_type,
      ap.subject_id::text, 'denied', '{"reason":"four_eyes"}');
    perform app.require(false, 'Vier-Augen-Prinzip aktiv: Antragsteller darf nicht selbst freigeben (Inhaber kann übersteuern)');
  end if;
  perform app.kos_apply_decision(ap, p_decision, p_comment, v_user, false);
end $$;

-- KOS-006: Inhaber/Admin uebernimmt blockierte Freigaben (z. B. Vier-Augen ohne zweite Person) – mit Pflichtbegruendung
create or replace function public.kos_override_approval(p_approval uuid, p_decision text, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := app.current_user_id(); ap public.kos_approvals;
begin
  select * into ap from public.kos_approvals where id = p_approval for update;
  perform app.require(ap.id is not null and app.has_company_permission(ap.organization_id, ap.company_id, 'kos.admin'),
    'Übersteuerung nur für Inhaber/Administratoren');
  perform app.require(ap.state = 'pending', 'Freigabe ist nicht offen');
  perform app.require(p_decision in ('approved','rejected'), 'Ungültige Entscheidung');
  perform app.require(char_length(coalesce(trim(p_reason),'')) >= 10, 'Begründung (mind. 10 Zeichen) ist Pflicht');
  perform app.kos_apply_decision(ap, p_decision, 'ÜBERSTEUERUNG: ' || trim(p_reason), v_user, true);
end $$;

create or replace function public.kos_withdraw_approval(p_approval uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := app.current_user_id(); ap public.kos_approvals;
begin
  select * into ap from public.kos_approvals where id = p_approval for update;
  perform app.require(ap.id is not null and (ap.requester_id = v_user
    or app.has_company_permission(ap.organization_id, ap.company_id, 'kos.admin')), 'Keine Berechtigung');
  perform app.require(ap.state = 'pending', 'Freigabe ist nicht offen');
  update public.kos_approvals set state = 'withdrawn', decided_by = v_user, decided_at = now() where id = ap.id;
  perform app.kos_unlock();
  if ap.subject_type = 'quote' then update public.kos_quotes set status = 'draft' where id = ap.subject_id;
  else update public.kos_invoices set status = 'draft' where id = ap.subject_id; end if;
  perform app.kos_lock();
  perform app.audit(ap.organization_id, ap.company_id, 'user', v_user::text, 'kos.approval.withdraw', ap.subject_type,
    ap.subject_id::text, 'success', jsonb_build_object('approval', ap.id));
end $$;

-- ---------------------------------------------------------------- Angebot (KOS-010)
create or replace function public.kos_quote_mark_sent(p_quote uuid, p_channel text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := app.current_user_id(); q public.kos_quotes;
begin
  select * into q from public.kos_quotes where id = p_quote for update;
  perform app.require(q.id is not null and app.has_company_permission(q.organization_id, q.company_id, 'kos.write'), 'Keine Berechtigung');
  perform app.require(q.status = 'approved', 'Nur freigegebene Angebote können als versendet markiert werden');
  perform app.kos_unlock();
  update public.kos_quotes set status = 'sent', sent_at = now() where id = q.id;
  perform app.kos_lock();
  perform app.kos_event(q.organization_id, q.company_id, 'quote.sent', 'quote', q.id, jsonb_build_object('number', q.number, 'channel', p_channel));
  perform app.audit(q.organization_id, q.company_id, 'user', v_user::text, 'kos.quote.sent', 'quote', q.id::text, 'success',
    jsonb_build_object('channel', p_channel));
end $$;

create or replace function public.kos_quote_record_decision(p_quote uuid, p_decision text, p_signer text default null,
  p_note text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := app.current_user_id(); q public.kos_quotes;
begin
  select * into q from public.kos_quotes where id = p_quote for update;
  perform app.require(q.id is not null and app.has_company_permission(q.organization_id, q.company_id, 'kos.write'), 'Keine Berechtigung');
  perform app.require(q.status in ('approved','sent'), 'Kundenentscheidung nur für freigegebene oder versendete Angebote');
  perform app.require(p_decision in ('accepted','declined'), 'Ungültige Entscheidung');
  perform app.require(p_decision = 'declined' or coalesce(trim(p_signer),'') <> '', 'Bitte angeben, wer auf Kundenseite angenommen hat');
  perform app.kos_unlock();
  update public.kos_quotes set status = p_decision, decided_at = now(), customer_signer = nullif(trim(p_signer),''),
    decision_note = p_note where id = q.id;
  perform app.kos_lock();
  perform app.kos_event(q.organization_id, q.company_id, 'quote.' || p_decision, 'quote', q.id,
    jsonb_build_object('number', q.number, 'net_cents', q.net_cents, 'gross_cents', q.gross_cents, 'source_ref', q.source_ref, 'note', p_note));
  perform app.audit(q.organization_id, q.company_id, 'user', v_user::text, 'kos.quote.' || p_decision, 'quote', q.id::text, 'success',
    jsonb_build_object('signer', p_signer, 'note', p_note));
end $$;

-- Aenderung nach Freigabe: neue Version als Entwurf, alte wird ersetzt
create or replace function public.kos_quote_new_version(p_quote uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := app.current_user_id(); q public.kos_quotes; v_new uuid;
begin
  select * into q from public.kos_quotes where id = p_quote for update;
  perform app.require(q.id is not null and app.has_company_permission(q.organization_id, q.company_id, 'kos.write'), 'Keine Berechtigung');
  perform app.require(q.status in ('approved','sent','declined','expired'), 'Neue Version nur aus freigegebenem, versendetem, abgelehntem oder abgelaufenem Angebot');
  insert into public.kos_quotes (organization_id, company_id, number, version, previous_quote_id, customer_id, calculation_id,
    title, intro_text, closing_text, valid_until, discount_pct, source_ref, created_by)
  values (q.organization_id, q.company_id, q.number, q.version + 1, q.id, q.customer_id, q.calculation_id,
    q.title, q.intro_text, q.closing_text, q.valid_until, q.discount_pct, q.source_ref, v_user)
  returning id into v_new;
  insert into public.kos_lines (organization_id, company_id, quote_id, position, item_id, description, quantity, unit,
    unit_price_cents, unit_cost_cents, tax_rate_id, tax_note, period_from, period_to, source_line_id)
  select organization_id, company_id, v_new, position, item_id, description, quantity, unit, unit_price_cents, unit_cost_cents,
    tax_rate_id, tax_note, period_from, period_to, id from public.kos_lines where quote_id = q.id;
  perform app.kos_unlock();
  update public.kos_quotes set status = 'superseded' where id = q.id;
  perform app.kos_lock();
  perform app.audit(q.organization_id, q.company_id, 'user', v_user::text, 'kos.quote.new_version', 'quote', v_new::text, 'success',
    jsonb_build_object('previous', q.id, 'version', q.version + 1));
  return v_new;
end $$;

-- ---------------------------------------------------------------- Auftrag (KOS-013)
create or replace function public.kos_create_order_from_quote(p_quote uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := app.current_user_id(); q public.kos_quotes; v_id uuid; v_num text;
begin
  select * into q from public.kos_quotes where id = p_quote for update;
  perform app.require(q.id is not null and app.has_company_permission(q.organization_id, q.company_id, 'kos.write'), 'Keine Berechtigung');
  perform app.require(q.status = 'accepted', 'Auftrag nur aus angenommenem Angebot');
  perform app.require(not exists (select 1 from public.kos_orders where quote_id = q.id), 'Für dieses Angebot existiert bereits ein Auftrag');
  v_num := app.kos_next_number(q.organization_id, q.company_id, 'order');
  insert into public.kos_orders (organization_id, company_id, number, customer_id, quote_id, title, discount_pct, created_by)
  values (q.organization_id, q.company_id, v_num, q.customer_id, q.id, q.title, q.discount_pct, v_user) returning id into v_id;
  insert into public.kos_lines (organization_id, company_id, order_id, position, item_id, description, quantity, unit,
    unit_price_cents, unit_cost_cents, tax_rate_id, tax_note, period_from, period_to, source_line_id)
  select organization_id, company_id, v_id, position, item_id, description, quantity, unit, unit_price_cents, unit_cost_cents,
    tax_rate_id, tax_note, period_from, period_to, id from public.kos_lines where quote_id = q.id;
  perform app.kos_event(q.organization_id, q.company_id, 'order.created', 'order', v_id,
    jsonb_build_object('number', v_num, 'quote', q.number, 'source_ref', q.source_ref, 'net_cents', q.net_cents));
  perform app.audit(q.organization_id, q.company_id, 'user', v_user::text, 'kos.order.create', 'order', v_id::text, 'success',
    jsonb_build_object('quote', q.id, 'number', v_num));
  return v_id;
end $$;

-- Direktauftrag ohne Angebot (manuell)
create or replace function public.kos_create_order(p_customer uuid, p_title text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := app.current_user_id(); c public.kos_customers; v_id uuid; v_num text;
begin
  select * into c from public.kos_customers where id = p_customer;
  perform app.require(c.id is not null and app.has_company_permission(c.organization_id, c.company_id, 'kos.write'), 'Keine Berechtigung');
  perform app.require(coalesce(trim(p_title),'') <> '', 'Titel fehlt');
  v_num := app.kos_next_number(c.organization_id, c.company_id, 'order');
  insert into public.kos_orders (organization_id, company_id, number, customer_id, title, created_by)
  values (c.organization_id, c.company_id, v_num, c.id, trim(p_title), v_user) returning id into v_id;
  perform app.kos_event(c.organization_id, c.company_id, 'order.created', 'order', v_id, jsonb_build_object('number', v_num, 'direct', true));
  perform app.audit(c.organization_id, c.company_id, 'user', v_user::text, 'kos.order.create', 'order', v_id::text, 'success',
    jsonb_build_object('direct', true, 'number', v_num));
  return v_id;
end $$;

create or replace function public.kos_set_order_status(p_order uuid, p_status text, p_reason text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := app.current_user_id(); o public.kos_orders; v_ok boolean;
begin
  select * into o from public.kos_orders where id = p_order for update;
  perform app.require(o.id is not null and app.has_company_permission(o.organization_id, o.company_id, 'kos.write'), 'Keine Berechtigung');
  v_ok := (o.status = 'open' and p_status in ('in_progress','cancelled'))
       or (o.status = 'in_progress' and p_status in ('completed','cancelled','open'));
  perform app.require(v_ok, format('Statuswechsel %s → %s nicht erlaubt', o.status, p_status));
  if p_status = 'completed' then
    -- KOS-016: Abschluss nur mit abgenommenem Leistungsnachweis; keine fingierte Leistung
    perform app.require(exists (select 1 from public.kos_service_records where order_id = o.id and status = 'accepted'),
      'Abschluss erfordert mindestens einen abgenommenen Leistungsnachweis');
    perform app.require(not exists (select 1 from public.kos_service_records where order_id = o.id and status = 'submitted'),
      'Es gibt noch eingereichte, nicht entschiedene Leistungsnachweise');
  end if;
  if p_status = 'cancelled' then
    perform app.require(coalesce(trim(p_reason),'') <> '', 'Bitte Stornierungsgrund angeben');
    perform app.require(not exists (select 1 from public.kos_invoices where order_id = o.id and status not in ('draft','cancelled')),
      'Auftrag hat bereits gestellte Rechnungen');
  end if;
  perform app.kos_unlock();
  update public.kos_orders set status = p_status, status_reason = p_reason,
    completed_at = case when p_status = 'completed' then now() else completed_at end where id = o.id;
  perform app.kos_lock();
  perform app.kos_event(o.organization_id, o.company_id, 'order.' || p_status, 'order', o.id,
    jsonb_build_object('number', o.number, 'reason', p_reason,
      'source_ref', (select source_ref from public.kos_quotes where id = o.quote_id))
    || case when p_status = 'completed' then jsonb_build_object('direct_cost_cents',
         (select sum(round(quantity * unit_cost_cents)) from public.kos_lines where order_id = o.id),
         'cost_complete', not exists (select 1 from public.kos_lines where order_id = o.id and unit_cost_cents is null))
       else '{}'::jsonb end);
  perform app.audit(o.organization_id, o.company_id, 'user', v_user::text, 'kos.order.status', 'order', o.id::text, 'success',
    jsonb_build_object('from', o.status, 'to', p_status, 'reason', p_reason));
end $$;

-- ---------------------------------------------------------------- Leistungsnachweis (KOS-016)
create or replace function public.kos_submit_service_record(p_record uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := app.current_user_id(); r public.kos_service_records; o public.kos_orders;
begin
  select * into r from public.kos_service_records where id = p_record for update;
  perform app.require(r.id is not null and app.has_company_permission(r.organization_id, r.company_id, 'kos.write'), 'Keine Berechtigung');
  perform app.require(r.status in ('draft','rejected'), 'Nachweis ist bereits eingereicht oder entschieden');
  select * into o from public.kos_orders where id = r.order_id;
  perform app.require(o.status in ('open','in_progress'), 'Auftrag ist nicht in Bearbeitung');
  perform app.kos_unlock();
  update public.kos_service_records set status = 'submitted' where id = r.id;
  if o.status = 'open' then update public.kos_orders set status = 'in_progress' where id = o.id; end if;
  perform app.kos_lock();
  perform app.audit(r.organization_id, r.company_id, 'user', v_user::text, 'kos.service_record.submit', 'service_record', r.id::text, 'success');
end $$;

create or replace function public.kos_decide_service_record(p_record uuid, p_decision text, p_signoff_name text default null,
  p_comment text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := app.current_user_id(); r public.kos_service_records;
begin
  select * into r from public.kos_service_records where id = p_record for update;
  perform app.require(r.id is not null and app.has_company_permission(r.organization_id, r.company_id, 'kos.approve'), 'Keine Abnahmeberechtigung');
  perform app.require(r.status = 'submitted', 'Nur eingereichte Nachweise können entschieden werden');
  perform app.require(p_decision in ('accepted','rejected'), 'Ungültige Entscheidung');
  perform app.require(p_decision = 'accepted' or coalesce(trim(p_comment),'') <> '', 'Bitte Ablehnung (Nachbesserung) begründen');
  perform app.kos_unlock();
  update public.kos_service_records set status = p_decision, decided_by = v_user, decided_at = now(), decision_comment = p_comment,
    customer_signoff_name = nullif(trim(p_signoff_name),''),
    customer_signoff_at = case when nullif(trim(p_signoff_name),'') is not null then now() end
  where id = r.id;
  perform app.kos_lock();
  perform app.kos_event(r.organization_id, r.company_id, 'service_record.' || p_decision, 'service_record', r.id,
    jsonb_build_object('order_id', r.order_id));
  perform app.audit(r.organization_id, r.company_id, 'user', v_user::text, 'kos.service_record.' || p_decision, 'service_record',
    r.id::text, 'success', jsonb_build_object('signoff', p_signoff_name, 'comment', p_comment));
end $$;

-- ---------------------------------------------------------------- Rechnung (KOS-017)
create or replace function public.kos_create_invoice_from_order(p_order uuid, p_kind text default 'final') returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := app.current_user_id(); o public.kos_orders; v_id uuid; v_from date; v_to date;
begin
  select * into o from public.kos_orders where id = p_order for update;
  perform app.require(o.id is not null and app.has_company_permission(o.organization_id, o.company_id, 'kos.finance'), 'Keine Berechtigung');
  perform app.require(p_kind in ('final','partial'), 'Ungültige Rechnungsart');
  if p_kind = 'final' then
    perform app.require(o.status = 'completed', 'Schlussrechnung erst nach Abschluss des Auftrags (abgenommener Leistungsnachweis)');
    perform app.require(not exists (select 1 from public.kos_invoices where order_id = o.id and kind = 'final' and status <> 'cancelled'),
      'Für diesen Auftrag existiert bereits eine Schlussrechnung (Doppelabrechnung verhindert)');
  else
    perform app.require(o.status in ('open','in_progress','completed'), 'Auftrag ist nicht abrechenbar');
  end if;
  select min(performed_on), max(performed_on) into v_from, v_to from public.kos_service_records
   where order_id = o.id and status = 'accepted';
  insert into public.kos_invoices (organization_id, company_id, kind, customer_id, order_id, title, discount_pct,
    service_date, service_period_from, service_period_to, created_by)
  values (o.organization_id, o.company_id, p_kind, o.customer_id, o.id,
    case when p_kind = 'final' then 'Rechnung zu Auftrag ' || o.number else 'Abschlagsrechnung zu Auftrag ' || o.number end,
    o.discount_pct, case when v_from = v_to then v_from end, case when v_from <> v_to then v_from end,
    case when v_from <> v_to then v_to end, v_user)
  returning id into v_id;
  if p_kind = 'final' then
    insert into public.kos_lines (organization_id, company_id, invoice_id, position, item_id, description, quantity, unit,
      unit_price_cents, unit_cost_cents, tax_rate_id, tax_note, period_from, period_to, source_line_id)
    select organization_id, company_id, v_id, position, item_id, description, quantity, unit, unit_price_cents, unit_cost_cents,
      tax_rate_id, tax_note, period_from, period_to, id from public.kos_lines where order_id = o.id;
    -- bereits gestellte Abschlagsrechnungen abziehen (je Steuersatz)
    insert into public.kos_lines (organization_id, company_id, invoice_id, position, description, quantity, unit,
      unit_price_cents, tax_rate_id)
    select i.organization_id, i.company_id, v_id, 1000 + row_number() over (order by i.number),
      'Abzüglich Abschlagsrechnung ' || i.number, -1, 'pausch.',
      round(sum(l.quantity * l.unit_price_cents * (1 - i.discount_pct / 100.0)) / (1 - o.discount_pct / 100.0))::bigint, l.tax_rate_id
      from public.kos_invoices i join public.kos_lines l on l.invoice_id = i.id
     where i.order_id = o.id and i.kind = 'partial' and i.status in ('issued','partially_paid','paid')
     group by i.id, i.organization_id, i.company_id, i.number, l.tax_rate_id;
  end if;
  perform app.audit(o.organization_id, o.company_id, 'user', v_user::text, 'kos.invoice.create', 'invoice', v_id::text, 'success',
    jsonb_build_object('order', o.id, 'kind', p_kind));
  return v_id;
end $$;

-- Storno ueber Gutschrift/Stornorechnung (Originalbeleg bleibt unveraendert)
create or replace function public.kos_create_credit_note(p_invoice uuid, p_reason text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := app.current_user_id(); i public.kos_invoices; v_id uuid;
begin
  select * into i from public.kos_invoices where id = p_invoice for update;
  perform app.require(i.id is not null and app.has_company_permission(i.organization_id, i.company_id, 'kos.finance'), 'Keine Berechtigung');
  perform app.require(i.kind <> 'credit_note', 'Eine Stornorechnung kann nicht storniert werden');
  perform app.require(i.status in ('issued','partially_paid','paid'), 'Nur gestellte Rechnungen werden storniert (Entwürfe einfach löschen)');
  perform app.require(coalesce(trim(p_reason),'') <> '', 'Stornogrund fehlt');
  perform app.require(not exists (select 1 from public.kos_invoices where cancels_invoice_id = i.id), 'Es existiert bereits eine Stornorechnung');
  insert into public.kos_invoices (organization_id, company_id, kind, customer_id, order_id, cancels_invoice_id, title,
    discount_pct, service_date, service_period_from, service_period_to, due_date, intro_text, created_by)
  values (i.organization_id, i.company_id, 'credit_note', i.customer_id, i.order_id, i.id, 'Stornorechnung zu ' || i.number,
    i.discount_pct, i.service_date, i.service_period_from, i.service_period_to, current_date,
    'Hiermit stornieren wir die Rechnung ' || i.number || ' vom ' || to_char(i.issue_date, 'DD.MM.YYYY') || '. Grund: ' || trim(p_reason),
    v_user)
  returning id into v_id;
  insert into public.kos_lines (organization_id, company_id, invoice_id, position, item_id, description, quantity, unit,
    unit_price_cents, unit_cost_cents, tax_rate_id, tax_note, period_from, period_to, source_line_id)
  select organization_id, company_id, v_id, position, item_id, description, -quantity, unit, unit_price_cents, unit_cost_cents,
    tax_rate_id, tax_note, period_from, period_to, id from public.kos_lines where invoice_id = i.id;
  perform app.kos_unlock();
  update public.kos_invoices set cancel_reason = trim(p_reason) where id = i.id;
  perform app.kos_lock();
  perform app.audit(i.organization_id, i.company_id, 'user', v_user::text, 'kos.invoice.credit_note', 'invoice', v_id::text, 'success',
    jsonb_build_object('cancels', i.id, 'reason', p_reason));
  return v_id;
end $$;

-- Zahlungseingang manuell erfassen (KOS-018: Bank-Anbindung folgt)
create or replace function public.kos_record_payment(p_invoice uuid, p_amount_cents bigint, p_received_on date,
  p_method text default null, p_reference text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := app.current_user_id(); i public.kos_invoices; v_id uuid; v_paid bigint;
begin
  select * into i from public.kos_invoices where id = p_invoice for update;
  perform app.require(i.id is not null and app.has_company_permission(i.organization_id, i.company_id, 'kos.finance'), 'Keine Berechtigung');
  perform app.require(i.kind <> 'credit_note', 'Für Stornorechnungen werden keine Zahlungseingänge erfasst');
  perform app.require(i.status in ('issued','partially_paid'), 'Rechnung ist nicht offen');
  perform app.require(p_amount_cents > 0, 'Betrag muss positiv sein');
  perform app.require(p_amount_cents <= i.gross_cents - i.paid_cents, 'Betrag übersteigt den offenen Betrag (Überzahlung bitte gesondert klären)');
  perform app.require(p_received_on is not null and p_received_on <= current_date, 'Eingangsdatum ungültig');
  insert into public.kos_payments (organization_id, company_id, invoice_id, amount_cents, received_on, method, reference, created_by)
  values (i.organization_id, i.company_id, i.id, p_amount_cents, p_received_on, p_method, p_reference, v_user) returning id into v_id;
  v_paid := i.paid_cents + p_amount_cents;
  perform app.kos_unlock();
  update public.kos_invoices set paid_cents = v_paid, status = case when v_paid >= gross_cents then 'paid' else 'partially_paid' end
   where id = i.id;
  perform app.kos_lock();
  perform app.kos_event(i.organization_id, i.company_id, case when v_paid >= i.gross_cents then 'invoice.paid' else 'invoice.partially_paid' end,
    'invoice', i.id, jsonb_build_object('number', i.number, 'paid_cents', v_paid, 'gross_cents', i.gross_cents,
      'payment_id', v_id, 'amount_cents', p_amount_cents, 'order_id', i.order_id));
  perform app.audit(i.organization_id, i.company_id, 'user', v_user::text, 'kos.payment.record', 'invoice', i.id::text, 'success',
    jsonb_build_object('amount', p_amount_cents, 'received_on', p_received_on, 'reference', p_reference));
  return v_id;
end $$;

-- ---------------------------------------------------------------- Owner-Uebersteuerung von Status (KOS-006)
create or replace function public.kos_override_status(p_type text, p_id uuid, p_status text, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := app.current_user_id(); v_org uuid; v_company uuid; v_old text;
begin
  perform app.require(char_length(coalesce(trim(p_reason),'')) >= 10, 'Begründung (mind. 10 Zeichen) ist Pflicht');
  if p_type = 'quote' then
    select organization_id, company_id, status into v_org, v_company, v_old from public.kos_quotes where id = p_id for update;
    perform app.require(p_status in ('draft','cancelled','expired'), 'Angebot: erlaubt sind Entwurf, storniert, abgelaufen');
    perform app.require(v_old not in ('accepted','superseded') or p_status = 'cancelled', 'Angenommene Angebote nur stornieren');
  elsif p_type = 'order' then
    select organization_id, company_id, status into v_org, v_company, v_old from public.kos_orders where id = p_id for update;
    perform app.require(p_status in ('open','in_progress','completed','cancelled'), 'Ungültiger Auftragsstatus');
    perform app.require(v_old <> 'invoiced', 'Abgerechnete Aufträge nur über Storno der Rechnung');
  elsif p_type = 'invoice' then
    select organization_id, company_id, status into v_org, v_company, v_old from public.kos_invoices where id = p_id for update;
    -- Gestellte Rechnungen bleiben unveraenderlich; nur haengende Freigaben zuruecksetzen
    perform app.require(v_old = 'pending_approval' and p_status = 'draft', 'Rechnungen: nur „in Freigabe“ → „Entwurf“ (sonst Storno)');
  elsif p_type = 'service_record' then
    select organization_id, company_id, status into v_org, v_company, v_old from public.kos_service_records where id = p_id for update;
    perform app.require(p_status in ('draft'), 'Leistungsnachweis: nur Zurücksetzen auf Entwurf');
  else
    perform app.require(false, 'Unbekannter Typ');
  end if;
  perform app.require(v_org is not null and app.has_company_permission(v_org, v_company, 'kos.admin'),
    'Übersteuerung nur für Inhaber/Administratoren');
  perform app.kos_unlock();
  if p_type = 'quote' then update public.kos_quotes set status = p_status where id = p_id;
  elsif p_type = 'order' then update public.kos_orders set status = p_status, status_reason = 'ÜBERSTEUERUNG: ' || p_reason,
    completed_at = case when p_status = 'completed' then now() else completed_at end where id = p_id;
  elsif p_type = 'invoice' then update public.kos_invoices set status = p_status where id = p_id;
  else update public.kos_service_records set status = p_status where id = p_id; end if;
  update public.kos_approvals set state = 'withdrawn', decided_by = v_user, decided_at = now(),
    decision_comment = 'ÜBERSTEUERUNG: ' || p_reason, override = true
   where subject_id = p_id and state = 'pending';
  perform app.kos_lock();
  perform app.audit(v_org, v_company, 'user', v_user::text, 'kos.override.status', p_type, p_id::text, 'success',
    jsonb_build_object('from', v_old, 'to', p_status, 'reason', p_reason));
end $$;

-- ---------------------------------------------------------------- Cockpit
create or replace function public.kos_dashboard(p_company uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_org uuid;
begin
  select organization_id into v_org from public.companies where id = p_company;
  perform app.require(v_org is not null and app.has_company_permission(v_org, p_company, 'kos.read'), 'Keine Berechtigung');
  return jsonb_build_object(
    'approvals_pending', (select count(*) from public.kos_approvals where company_id = p_company and state = 'pending'),
    'quotes_open', (select count(*) from public.kos_quotes where company_id = p_company and status in ('draft','pending_approval','approved','sent')),
    'quotes_open_net', (select coalesce(sum(net_cents),0) from public.kos_quotes where company_id = p_company and status in ('approved','sent')),
    'orders_active', (select count(*) from public.kos_orders where company_id = p_company and status in ('open','in_progress')),
    'orders_to_invoice', (select count(*) from public.kos_orders where company_id = p_company and status = 'completed'),
    'records_to_accept', (select count(*) from public.kos_service_records where company_id = p_company and status = 'submitted'),
    'receivables', (select coalesce(sum(gross_cents - paid_cents),0) from public.kos_invoices
                     where company_id = p_company and status in ('issued','partially_paid') and kind <> 'credit_note'),
    'overdue', (select coalesce(sum(gross_cents - paid_cents),0) from public.kos_invoices
                 where company_id = p_company and status in ('issued','partially_paid') and kind <> 'credit_note' and due_date < current_date),
    'overdue_count', (select count(*) from public.kos_invoices
                 where company_id = p_company and status in ('issued','partially_paid') and kind <> 'credit_note' and due_date < current_date),
    'revenue_issued_net_ytd', (select coalesce(sum(net_cents),0) from public.kos_invoices where company_id = p_company
                 and status in ('issued','partially_paid','paid','cancelled') and issue_date >= date_trunc('year', current_date)),
    'master_data_complete', (select coalesce(legal_name,'') <> '' and coalesce(street,'') <> '' and coalesce(city,'') <> ''
                 and (coalesce(tax_number,'') <> '' or coalesce(vat_id,'') <> '') from public.kos_company_settings where company_id = p_company),
    'tax_rates', (select count(*) from public.kos_tax_rates where company_id = p_company and active));
end $$;

-- ---------------------------------------------------------------- API-Schluessel und Schnittstelle (KOS-030)
-- Webhook-Geheimnisse liegen im nicht exponierten Schema app (nur Funktionen lesen sie)
create table if not exists app.kos_webhook_secrets (
  api_key_id uuid primary key references public.kos_api_keys(id) on delete cascade,
  secret text not null,
  created_at timestamptz not null default now()
);
revoke all on app.kos_webhook_secrets from public, anon, authenticated;

create or replace function public.kos_create_api_key(p_company uuid, p_label text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := app.current_user_id(); v_org uuid; v_key text; v_secret text; v_id uuid;
begin
  select organization_id into v_org from public.companies where id = p_company;
  perform app.require(v_org is not null and app.has_company_permission(v_org, p_company, 'kos.admin'), 'Keine Berechtigung');
  v_key := 'kos_' || encode(extensions.gen_random_bytes(24), 'hex');
  v_secret := 'whsec_' || encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.kos_api_keys (organization_id, company_id, label, key_prefix, key_sha256, created_by)
  values (v_org, p_company, coalesce(nullif(trim(p_label),''), 'Schnittstelle'), substr(v_key, 1, 12),
    encode(extensions.digest(v_key, 'sha256'), 'hex'), v_user)
  returning id into v_id;
  insert into app.kos_webhook_secrets (api_key_id, secret) values (v_id, v_secret);
  perform app.audit(v_org, p_company, 'user', v_user::text, 'kos.api_key.create', 'api_key', substr(v_key, 1, 12), 'success');
  return jsonb_build_object('connection_id', v_id, 'api_key', v_key, 'webhook_secret', v_secret);
end $$;

create or replace function public.kos_revoke_api_key(p_key uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := app.current_user_id(); k public.kos_api_keys;
begin
  select * into k from public.kos_api_keys where id = p_key for update;
  perform app.require(k.id is not null and app.has_company_permission(k.organization_id, k.company_id, 'kos.admin'), 'Keine Berechtigung');
  update public.kos_api_keys set revoked_at = now() where id = k.id and revoked_at is null;
  perform app.audit(k.organization_id, k.company_id, 'user', v_user::text, 'kos.api_key.revoke', 'api_key', k.key_prefix, 'success');
end $$;

create or replace function app.kos_api_auth(p_key text, p_scope text) returns public.kos_api_keys
language plpgsql security definer set search_path = '' as $$
declare k public.kos_api_keys;
begin
  select * into k from public.kos_api_keys
   where key_sha256 = encode(extensions.digest(coalesce(p_key,''), 'sha256'), 'hex') and revoked_at is null;
  perform app.require(k.id is not null, 'API-Schlüssel ungültig');
  perform app.require(p_scope = any(k.scopes), 'API-Schlüssel hat keinen Zugriff auf ' || p_scope);
  update public.kos_api_keys set last_used_at = now() where id = k.id;
  return k;
end $$;

-- Marketing & Sales OS uebergibt eine qualifizierte Anfrage: Kunde (verbindliche Stammdaten hier) + Kalkulationsentwurf
create or replace function public.kos_api_intake(p_key text, p_payload jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare k public.kos_api_keys; v_ref text; v_cust uuid; v_calc uuid; c jsonb := coalesce(p_payload->'customer', '{}'::jsonb);
  r jsonb := coalesce(p_payload->'request', '{}'::jsonb);
begin
  k := app.kos_api_auth(p_key, 'intake');
  v_ref := nullif(trim(p_payload->>'external_ref'), '');
  perform app.require(v_ref is not null and char_length(v_ref) <= 200, 'external_ref fehlt');
  perform app.require(coalesce(trim(c->>'name'),'') <> '', 'customer.name fehlt');
  select id into v_cust from public.kos_customers where company_id = k.company_id and source = 'mso' and external_ref = v_ref;
  if v_cust is null then
    insert into public.kos_customers (organization_id, company_id, kind, name, contact_person, email, phone, street, postal_code,
      city, country, notes, source, external_ref)
    values (k.organization_id, k.company_id,
      case when c->>'kind' in ('business','private','public') then c->>'kind' else 'private' end,
      left(trim(c->>'name'), 200), c->>'contact_person', c->>'email', c->>'phone', c->>'street', c->>'postal_code', c->>'city',
      c->>'country', 'Übernommen aus Marketing & Sales OS', 'mso', v_ref)
    returning id into v_cust;
  end if;
  select id into v_calc from public.kos_calculations where company_id = k.company_id and source_ref = v_ref and status = 'draft' limit 1;
  if v_calc is null then
    insert into public.kos_calculations (organization_id, company_id, customer_id, title, notes, source_ref)
    values (k.organization_id, k.company_id, v_cust, left(coalesce(nullif(trim(r->>'title'),''), 'Anfrage ' || v_ref), 200),
      r->>'description', v_ref)
    returning id into v_calc;
  end if;
  perform app.kos_event(k.organization_id, k.company_id, 'request.received', 'calculation', v_calc,
    jsonb_build_object('external_ref', v_ref, 'customer_id', v_cust));
  perform app.audit(k.organization_id, k.company_id, 'system', 'apikey:' || k.key_prefix, 'kos.api.intake', 'calculation',
    v_calc::text, 'success', jsonb_build_object('external_ref', v_ref));
  return jsonb_build_object('customer_id', v_cust, 'calculation_id', v_calc);
end $$;

create or replace function public.kos_api_events(p_key text, p_after bigint default 0, p_limit int default 100) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare k public.kos_api_keys;
begin
  k := app.kos_api_auth(p_key, 'events.read');
  return coalesce((select jsonb_agg(jsonb_build_object('seq', seq, 'id', id, 'type', event_type, 'subject_type', subject_type,
      'subject_id', subject_id, 'payload', payload, 'occurred_at', occurred_at, 'organization_id', organization_id,
      'company_id', company_id, 'aggregate_version', (select count(*) from public.kos_events x
        where x.subject_id = e.subject_id and x.seq <= e.seq)) order by seq)
    from (select * from public.kos_events where company_id = k.company_id and seq > coalesce(p_after, 0)
          order by seq limit least(greatest(coalesce(p_limit, 100), 1), 500)) e), '[]'::jsonb);
end $$;

create or replace function public.kos_api_status(p_key text, p_external_ref text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare k public.kos_api_keys;
begin
  k := app.kos_api_auth(p_key, 'status.read');
  return jsonb_build_object('external_ref', p_external_ref,
    'quotes', coalesce((select jsonb_agg(jsonb_build_object('id', q.id, 'number', q.number, 'version', q.version, 'status', q.status,
        'net_cents', q.net_cents, 'gross_cents', q.gross_cents, 'valid_until', q.valid_until) order by q.created_at)
      from public.kos_quotes q where q.company_id = k.company_id and q.source_ref = p_external_ref), '[]'::jsonb),
    'orders', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'number', o.number, 'status', o.status) order by o.created_at)
      from public.kos_orders o join public.kos_quotes q on q.id = o.quote_id
      where o.company_id = k.company_id and q.source_ref = p_external_ref), '[]'::jsonb));
end $$;

-- ---------------------------------------------------------------- Rechte auf Funktionen
revoke all on function app.kos_unlock(), app.kos_lock(), app.kos_event(uuid,uuid,text,text,uuid,jsonb),
  app.kos_next_number(uuid,uuid,text), app.kos_settings(uuid), app.kos_totals(uuid,uuid,uuid,numeric), app.kos_digest(text,uuid),
  app.kos_calc(uuid), app.kos_apply_decision(public.kos_approvals,text,text,uuid,boolean), app.kos_api_auth(text,text),
  app.kos_default_prefix(text)
  from public, anon, authenticated;

revoke all on function public.kos_ensure_settings(uuid), public.kos_confirm_master_data(uuid), public.kos_calculation_result(uuid),
  public.kos_create_quote_from_calculation(uuid), public.kos_document_totals(text,uuid), public.kos_request_approval(text,uuid),
  public.kos_decide_approval(uuid,text,text), public.kos_override_approval(uuid,text,text), public.kos_withdraw_approval(uuid),
  public.kos_quote_mark_sent(uuid,text), public.kos_quote_record_decision(uuid,text,text,text), public.kos_quote_new_version(uuid),
  public.kos_create_order_from_quote(uuid), public.kos_create_order(uuid,text), public.kos_set_order_status(uuid,text,text),
  public.kos_submit_service_record(uuid), public.kos_decide_service_record(uuid,text,text,text),
  public.kos_create_invoice_from_order(uuid,text), public.kos_create_credit_note(uuid,text),
  public.kos_record_payment(uuid,bigint,date,text,text), public.kos_override_status(text,uuid,text,text),
  public.kos_dashboard(uuid), public.kos_create_api_key(uuid,text), public.kos_revoke_api_key(uuid),
  public.kos_api_intake(text,jsonb), public.kos_api_events(text,bigint,int), public.kos_api_status(text,text)
  from public, anon, authenticated;

grant execute on function public.kos_ensure_settings(uuid), public.kos_confirm_master_data(uuid), public.kos_calculation_result(uuid),
  public.kos_create_quote_from_calculation(uuid), public.kos_document_totals(text,uuid), public.kos_request_approval(text,uuid),
  public.kos_decide_approval(uuid,text,text), public.kos_override_approval(uuid,text,text), public.kos_withdraw_approval(uuid),
  public.kos_quote_mark_sent(uuid,text), public.kos_quote_record_decision(uuid,text,text,text), public.kos_quote_new_version(uuid),
  public.kos_create_order_from_quote(uuid), public.kos_create_order(uuid,text), public.kos_set_order_status(uuid,text,text),
  public.kos_submit_service_record(uuid), public.kos_decide_service_record(uuid,text,text,text),
  public.kos_create_invoice_from_order(uuid,text), public.kos_create_credit_note(uuid,text),
  public.kos_record_payment(uuid,bigint,date,text,text), public.kos_override_status(text,uuid,text,text),
  public.kos_dashboard(uuid), public.kos_create_api_key(uuid,text), public.kos_revoke_api_key(uuid)
  to authenticated;
grant execute on function public.kos_api_intake(text,jsonb), public.kos_api_events(text,bigint,int), public.kos_api_status(text,text)
  to anon, authenticated;

-- Entwuerfe loeschen (Angebot/Rechnung) – nur im Entwurf
create or replace function public.kos_delete_draft(p_type text, p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := app.current_user_id(); v_org uuid; v_company uuid; v_status text;
begin
  if p_type = 'quote' then
    select organization_id, company_id, status into v_org, v_company, v_status from public.kos_quotes where id = p_id;
    perform app.require(v_org is not null and app.has_company_permission(v_org, v_company, 'kos.write'), 'Keine Berechtigung');
    perform app.require(v_status = 'draft', 'Nur Entwürfe können gelöscht werden');
    delete from public.kos_quotes where id = p_id;
  elsif p_type = 'invoice' then
    select organization_id, company_id, status into v_org, v_company, v_status from public.kos_invoices where id = p_id;
    perform app.require(v_org is not null and app.has_company_permission(v_org, v_company, 'kos.finance'), 'Keine Berechtigung');
    perform app.require(v_status = 'draft', 'Nur Entwürfe können gelöscht werden');
    delete from public.kos_invoices where id = p_id;
  else
    perform app.require(false, 'Unbekannter Typ');
  end if;
  perform app.audit(v_org, v_company, 'user', v_user::text, 'kos.draft.delete', p_type, p_id::text, 'success');
end $$;
revoke all on function public.kos_delete_draft(text,uuid) from public, anon, authenticated;
grant execute on function public.kos_delete_draft(text,uuid) to authenticated;
