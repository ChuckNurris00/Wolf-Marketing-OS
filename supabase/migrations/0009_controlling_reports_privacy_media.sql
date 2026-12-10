-- 0009 Controlling (Kennzahlen, Attribution), Managementberichte und Jarvis-Schnittstelle, Datenschutz
-- (Export/Löschung), Medienbibliothek (Storage), Integrationsregister, periodische Prozesse.
-- Masterauftrag §17, §18, §19, §21, §22, §23.

-- ---------------------------------------------------------------- Kostenarten nach §18
alter table public.budgets drop constraint budgets_category_check;
alter table public.budgets add constraint budgets_category_check
  check (category in ('total','ai','ads','print','distribution','media','production','software','personnel','other'));
alter table public.cost_events drop constraint cost_events_category_check;
alter table public.cost_events add constraint cost_events_category_check
  check (category in ('ai','ads','print','distribution','media','production','software','personnel','other'));

-- ---------------------------------------------------------------- Messwerte und Attribution
create table public.metric_observations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  company_id uuid not null,
  campaign_id uuid,
  company_channel_id uuid,
  metric_key text not null check (metric_key in ('reach','impressions','clicks','sessions','conversions','followers','other')),
  value numeric(24,8),
  unit text not null default 'count',
  period_start timestamptz not null,
  period_end timestamptz not null,
  source_key text not null,
  source_record_id text not null,
  freshness text not null default 'manual' check (freshness in ('live','daily','manual','estimate')),
  test_data boolean not null default false,
  recorded_by uuid references public.users(id),
  created_at timestamptz not null default now(),
  check (period_end >= period_start),
  unique (company_id, source_key, source_record_id, metric_key),
  foreign key (organization_id, company_id) references public.companies(organization_id, id),
  foreign key (organization_id, company_id, campaign_id) references public.campaigns(organization_id, company_id, id),
  foreign key (organization_id, company_id, company_channel_id) references public.company_channels(organization_id, company_id, id)
);

create table public.attribution_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  company_id uuid not null,
  campaign_id uuid,
  channel text,
  event_kind text not null check (event_kind in ('scan','visit','lead','qualified','quote','won','lost','revenue','payment')),
  lead_id uuid,
  opportunity_id uuid,
  amount_micros bigint,
  utm jsonb not null default '{}'::jsonb,
  attribution text not null check (attribution in ('exact','rule_based','unattributed')),
  evidence jsonb not null default '{}'::jsonb,
  external_key text not null,
  test_data boolean not null default false,
  occurred_at timestamptz not null,
  created_at timestamptz not null default now(),
  unique (company_id, external_key),
  foreign key (organization_id, company_id) references public.companies(organization_id, id)
);
create index attribution_scope_idx on public.attribution_events (company_id, campaign_id, occurred_at);
create trigger attribution_immutable before update or delete on public.attribution_events
  for each row execute function app.forbid_mutation();

-- Attribution aus echten Belegen: QR-Scan/Formular → Kampagne exakt; Abschluss über Lead → Kampagne
create or replace function app.attr_from_tracking() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.kind in ('qr_scan','page_view') then
    insert into public.attribution_events (organization_id, company_id, campaign_id, channel, event_kind, attribution,
      evidence, external_key, test_data, occurred_at)
    values (new.organization_id, new.company_id, new.campaign_id,
      (select tl.channel from public.tracking_links tl where tl.id = new.tracking_link_id),
      case when new.kind = 'qr_scan' then 'scan' else 'visit' end,
      case when new.tracking_link_id is not null then 'exact' else 'rule_based' end,
      jsonb_build_object('tracking_event', new.id, 'tracking_link', new.tracking_link_id), 'te:' || new.id::text,
      new.is_test, new.occurred_at)
    on conflict do nothing;
  end if;
  return new;
end $$;
create trigger tracking_attr after insert on public.tracking_events for each row execute function app.attr_from_tracking();

create or replace function app.attr_from_lead() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.attribution_events (organization_id, company_id, campaign_id, channel, event_kind, lead_id, attribution,
      evidence, external_key, test_data, occurred_at)
    values (new.organization_id, new.company_id, new.campaign_id,
      (select tl.channel from public.tracking_links tl where tl.id = new.tracking_link_id), 'lead', new.id,
      case when new.tracking_link_id is not null or new.landing_page_id is not null then 'exact'
           when new.campaign_id is not null then 'rule_based' else 'unattributed' end,
      jsonb_build_object('source_kind', new.source_kind, 'tracking_link', new.tracking_link_id), 'lead:' || new.id::text,
      new.is_test, new.created_at)
    on conflict do nothing;
  elsif new.status = 'qualified' and old.status is distinct from 'qualified' then
    insert into public.attribution_events (organization_id, company_id, campaign_id, event_kind, lead_id, attribution,
      external_key, test_data, occurred_at)
    values (new.organization_id, new.company_id, new.campaign_id, 'qualified', new.id,
      case when new.campaign_id is not null then 'rule_based' else 'unattributed' end,
      'lead-q:' || new.id::text, new.is_test, now())
    on conflict do nothing;
  end if;
  return new;
end $$;
create trigger leads_attr after insert or update of status on public.leads for each row execute function app.attr_from_lead();

create or replace function app.attr_from_commercial() returns trigger language plpgsql security definer set search_path = '' as $$
declare o public.opportunities; l public.leads; v_kind text;
begin
  v_kind := case when new.object_type = 'order' and new.status = 'won' then 'won'
                 when new.object_type = 'order' and new.status = 'lost' then 'lost'
                 when new.object_type = 'quote' then 'quote'
                 when new.object_type = 'invoice' then 'revenue'
                 when new.object_type = 'payment' then 'payment' else null end;
  if v_kind is null then return new; end if;
  select * into o from public.opportunities where id = new.opportunity_id;
  select * into l from public.leads where id = o.lead_id;
  insert into public.attribution_events (organization_id, company_id, campaign_id, event_kind, lead_id, opportunity_id,
    amount_micros, attribution, evidence, external_key, test_data, occurred_at)
  values (new.organization_id, new.company_id, coalesce(o.campaign_id, l.campaign_id), v_kind, l.id, o.id, new.amount_micros,
    case when coalesce(o.campaign_id, l.campaign_id) is null then 'unattributed'
         when l.tracking_link_id is not null or l.landing_page_id is not null then 'exact' else 'rule_based' end,
    jsonb_build_object('commercial_reference', new.id, 'external_id', new.external_id, 'version', new.object_version),
    'cr:' || new.id::text || ':' || new.object_version, new.test_data, new.occurred_at)
  on conflict do nothing;
  return new;
end $$;
create trigger commercial_attr after insert or update of object_version on public.commercial_references
  for each row execute function app.attr_from_commercial();

-- Kennzahlen mit nachvollziehbaren Formeln; fehlende Grundlagen bleiben null (nie geschätzt)
create or replace function public.controlling_overview(p_company uuid, p_from date, p_to date, p_include_test boolean default false)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_org uuid; r jsonb; v_from timestamptz := p_from::timestamptz; v_to timestamptz := (p_to + 1)::timestamptz;
begin
  select organization_id into v_org from public.companies where id = p_company;
  perform app.require(v_org is not null and (app.has_company_permission(v_org, p_company, 'report.read')
    or app.has_company_permission(v_org, p_company, 'budget.read')), 'Keine Berechtigung');
  with ev as (
    select * from public.attribution_events where company_id = p_company and occurred_at >= v_from and occurred_at < v_to
      and (p_include_test or not test_data)),
  co as (
    select * from public.cost_events where company_id = p_company and created_at >= v_from and created_at < v_to
      and state <> 'reversed'),
  orders as (
    select * from public.commercial_references where company_id = p_company and occurred_at >= v_from and occurred_at < v_to
      and (p_include_test or not test_data)),
  base as (
    select
      (select count(*) from ev where event_kind = 'scan') as scans,
      (select count(*) from ev where event_kind = 'visit') as visits,
      (select count(*) from ev where event_kind = 'lead') as leads,
      (select count(*) from ev where event_kind = 'qualified') as qualified,
      (select count(*) from orders where object_type = 'order' and status = 'won') as won,
      (select count(*) from orders where object_type = 'order' and status = 'lost') as lost,
      (select sum(amount_micros) from orders where object_type = 'order' and status = 'won') as order_volume,
      (select sum(amount_micros) from orders where object_type = 'invoice') as revenue,
      (select sum(amount_micros) from orders where object_type = 'payment') as payments,
      (select sum(amount_micros) from orders where object_type = 'order_costs' and status = 'complete') as direct_costs,
      (select count(*) from orders where object_type = 'order' and status = 'won') > 0
        and not exists (select 1 from orders o where o.object_type = 'order' and o.status = 'won'
          and not exists (select 1 from orders c where c.object_type = 'order_costs' and c.status = 'complete' and c.external_id = o.external_id))
        as costs_complete,
      (select coalesce(sum(amount_micros),0) from co) as marketing_costs,
      (select coalesce(sum(amount_micros),0) from co where category = 'ai') as ai_costs,
      (select coalesce(sum(amount_micros),0) from co where category = 'ads') as ad_costs,
      (select sum(value) from public.metric_observations m where m.company_id = p_company and m.metric_key = 'reach'
         and m.period_start >= v_from and m.period_end < v_to and (p_include_test or not m.test_data)) as reach,
      (select sum(value) from public.metric_observations m where m.company_id = p_company and m.metric_key = 'impressions'
         and m.period_start >= v_from and m.period_end < v_to and (p_include_test or not m.test_data)) as impressions,
      (select sum(value) from public.metric_observations m where m.company_id = p_company and m.metric_key = 'clicks'
         and m.period_start >= v_from and m.period_end < v_to and (p_include_test or not m.test_data)) as clicks,
      (select count(*) from ev where event_kind in ('won','lead') and attribution = 'unattributed') as unattributed)
  select jsonb_build_object(
    'period', jsonb_build_object('from', p_from, 'to', p_to), 'include_test', p_include_test,
    'reach', b.reach, 'impressions', b.impressions, 'clicks', b.clicks, 'qr_scans', b.scans, 'visits', b.visits,
    'leads', b.leads, 'qualified_leads', b.qualified, 'orders_won', b.won, 'orders_lost', b.lost,
    'conversion_rate', case when b.visits + b.scans > 0 then round(b.leads::numeric / (b.visits + b.scans), 4) end,
    'close_rate', case when b.won + b.lost > 0 then round(b.won::numeric / (b.won + b.lost), 4) end,
    'order_volume_micros', b.order_volume, 'revenue_micros', b.revenue, 'payments_micros', b.payments,
    'avg_order_value_micros', case when b.won > 0 and b.order_volume is not null then b.order_volume / b.won end,
    'marketing_costs_micros', b.marketing_costs, 'ai_costs_micros', b.ai_costs, 'ad_costs_micros', b.ad_costs,
    'cost_per_lead_micros', case when b.leads > 0 then b.marketing_costs / b.leads end,
    'cost_per_customer_micros', case when b.won > 0 then b.marketing_costs / b.won end,
    'roas', case when b.ad_costs > 0 and b.revenue is not null then round(b.revenue::numeric / b.ad_costs, 4) end,
    'marketing_roi', case when b.marketing_costs > 0 and b.revenue is not null
      then round((b.revenue - b.marketing_costs)::numeric / b.marketing_costs, 4) end,
    'contribution_margin_micros', case when b.costs_complete and b.revenue is not null and b.direct_costs is not null
      then b.revenue - b.direct_costs - b.marketing_costs end,
    'contribution_margin_note', case when not coalesce(b.costs_complete, false) then 'Kostengrundlage unvollständig – kein Deckungsbeitrag ausgewiesen' end,
    'unattributed_events', b.unattributed,
    'formulas', jsonb_build_object(
      'conversion_rate', 'Leads / (Seitenaufrufe + QR-Scans)', 'close_rate', 'Gewonnene / (Gewonnene + Verlorene)',
      'cost_per_lead', 'Marketingkosten / Leads', 'cost_per_customer', 'Marketingkosten / gewonnene Aufträge',
      'roas', 'Umsatz (Rechnungen) / Werbekosten', 'marketing_roi', '(Umsatz − Marketingkosten) / Marketingkosten',
      'contribution_margin', 'Umsatz − direkte Auftragskosten − Marketingkosten (nur bei vollständigen Kosten)'),
    'by_campaign', (select coalesce(jsonb_agg(x order by x->>'name'), '[]'::jsonb) from (
      select jsonb_build_object('campaign_id', c.id, 'name', c.name, 'status', c.status,
        'scans', (select count(*) from ev where ev.campaign_id = c.id and event_kind = 'scan'),
        'leads', (select count(*) from ev where ev.campaign_id = c.id and event_kind = 'lead'),
        'qualified', (select count(*) from ev where ev.campaign_id = c.id and event_kind = 'qualified'),
        'won', (select count(*) from ev where ev.campaign_id = c.id and event_kind = 'won'),
        'revenue_micros', (select sum(amount_micros) from ev where ev.campaign_id = c.id and event_kind = 'revenue'),
        'costs_micros', (select coalesce(sum(amount_micros),0) from co where co.campaign_id = c.id)) as x
      from public.campaigns c where c.company_id = p_company) s),
    'by_channel', (select coalesce(jsonb_agg(jsonb_build_object('channel', coalesce(channel,'unbekannt'), 'events', n, 'kind', event_kind)), '[]'::jsonb)
      from (select channel, event_kind, count(*) n from ev group by 1,2) q),
    'costs_by_category', (select coalesce(jsonb_object_agg(category, s), '{}'::jsonb) from (select category, sum(amount_micros) s from co group by 1) q)
  ) into r from base b;
  return r;
end $$;

-- Manuelle Messwerterfassung (z. B. Reichweite aus Plattform-Statistik), klar mit Quelle
create policy mo_read on public.metric_observations for select to authenticated
  using (app.has_company_permission(organization_id, company_id, 'campaign.read'));
create policy mo_insert on public.metric_observations for insert to authenticated
  with check (app.has_company_permission(organization_id, company_id, 'budget.write') and recorded_by = app.current_user_id());
create policy ae_read on public.attribution_events for select to authenticated
  using (app.has_company_permission(organization_id, company_id, 'report.read'));
alter table public.metric_observations enable row level security;
alter table public.attribution_events enable row level security;
grant select on public.metric_observations, public.attribution_events to authenticated;
grant insert (organization_id, company_id, campaign_id, company_channel_id, metric_key, value, unit, period_start, period_end,
  source_key, source_record_id, freshness, recorded_by) on public.metric_observations to authenticated;

-- ---------------------------------------------------------------- Berichte und Jarvis
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  company_id uuid not null,
  kind text not null check (kind in ('daily','weekly','monthly','campaign','management')),
  period_start timestamptz not null,
  period_end timestamptz not null,
  schema_version integer not null default 1,
  content jsonb not null,
  summary text not null,
  critical_count integer not null default 0,
  generated_at timestamptz not null default now(),
  test_data boolean not null default false,
  created_at timestamptz not null default now(),
  unique (organization_id, company_id, id),
  foreign key (organization_id, company_id) references public.companies(organization_id, id)
);
create index reports_scope_idx on public.reports (company_id, kind, generated_at desc);
alter table public.reports enable row level security;
create policy reports_read on public.reports for select to authenticated
  using (app.has_company_permission(organization_id, company_id, 'report.read'));
grant select on public.reports to authenticated;

create or replace function app.build_report(p_company uuid, p_kind text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare c public.companies; v_from timestamptz; v_to timestamptz := now(); v_content jsonb; v_crit jsonb; v_id uuid;
  v_ctrl jsonb; v_sum text;
begin
  select * into c from public.companies where id = p_company;
  v_from := case p_kind when 'daily' then v_to - interval '1 day' when 'weekly' then v_to - interval '7 days'
    else v_to - interval '30 days' end;
  v_crit := (
    select coalesce(jsonb_agg(x), '[]'::jsonb) from (
      select jsonb_build_object('kind', 'task_' || t.status, 'title', t.title, 'task_id', t.id) x
        from public.tasks t where t.company_id = p_company and t.status in ('blocked','failed') and t.updated_at >= v_from - interval '7 days'
      union all
      select jsonb_build_object('kind', 'job_dead_letter', 'job_id', j.id, 'job_kind', j.kind)
        from app.jobs j where j.company_id = p_company and j.state = 'dead_letter'
      union all
      select jsonb_build_object('kind', 'budget_threshold', 'budget_id', b.id, 'category', b.category,
          'usage_pct', round(100.0 * ((app.budget_usage(b.id)->>'spent')::bigint + (app.budget_usage(b.id)->>'reserved')::bigint) / nullif(b.limit_micros,0), 1))
        from public.budgets b where b.company_id = p_company and now() between b.period_start and b.period_end
          and b.limit_micros > 0 and ((app.budget_usage(b.id)->>'spent')::bigint + (app.budget_usage(b.id)->>'reserved')::bigint) >= 0.8 * b.limit_micros
      union all
      select jsonb_build_object('kind', 'integration_error', 'connection', e.label, 'error', e.last_error)
        from public.event_connections e where e.company_id = p_company and e.last_error is not null
    ) q);
  v_content := jsonb_build_object(
    'company', jsonb_build_object('id', c.id, 'name', c.name, 'status', c.status),
    'period', jsonb_build_object('from', v_from, 'to', v_to),
    'leads', jsonb_build_object(
      'new', (select count(*) from public.leads l where l.company_id = p_company and l.created_at >= v_from and not l.is_test),
      'high_priority_open', (select count(*) from public.leads l where l.company_id = p_company and l.priority = 'hoch'
        and l.status in ('new','reviewed') and not l.is_test),
      'unassigned', (select count(*) from public.leads l where l.company_id = p_company and l.assigned_user_id is null
        and l.status in ('new','reviewed') and not l.is_test)),
    'sales', jsonb_build_object(
      'open_opportunities', (select count(*) from public.opportunities o where o.company_id = p_company and o.stage not in ('won','lost') and not o.test_data),
      'won', (select count(*) from public.opportunities o where o.company_id = p_company and o.stage = 'won' and o.updated_at >= v_from and not o.test_data),
      'quotes_requested', (select count(*) from public.opportunities o where o.company_id = p_company and o.stage = 'quote_requested' and not o.test_data)),
    'campaigns', (select coalesce(jsonb_agg(jsonb_build_object('id', ca.id, 'name', ca.name, 'status', ca.status,
        'leads', (select count(*) from public.leads l where l.campaign_id = ca.id and not l.is_test and l.created_at >= v_from),
        'scans', (select count(*) from public.tracking_events te where te.campaign_id = ca.id and te.kind = 'qr_scan' and not te.is_test and te.occurred_at >= v_from))), '[]'::jsonb)
      from public.campaigns ca where ca.company_id = p_company and ca.status in ('planned','producing','review','approved','active')),
    'costs', jsonb_build_object(
      'period_micros', (select coalesce(sum(amount_micros),0) from public.cost_events ce where ce.company_id = p_company
        and ce.created_at >= v_from and ce.state <> 'reversed'),
      'ai_period_micros', (select coalesce(sum(amount_micros),0) from public.cost_events ce where ce.company_id = p_company
        and ce.created_at >= v_from and ce.category = 'ai' and ce.state <> 'reversed')),
    'tasks', jsonb_build_object(
      'open', (select count(*) from public.tasks t where t.company_id = p_company and t.status in ('queued','running','quality_check','rework','paused')),
      'awaiting_approval', (select count(*) from public.tasks t where t.company_id = p_company and t.status = 'approval_pending'),
      'human_open', (select count(*) from public.tasks t where t.company_id = p_company and t.kind = 'human' and t.status in ('queued','running')),
      'done_in_period', (select count(*) from public.tasks t where t.company_id = p_company and t.status = 'done' and t.updated_at >= v_from)),
    'approvals_open', (select count(*) from public.approvals a where a.company_id = p_company and a.state = 'pending'),
    'critical', v_crit,
    'recommendations', (select coalesce(jsonb_agg(jsonb_build_object('task_id', t.id, 'title', t.title, 'summary', t.output->>'summary')), '[]'::jsonb)
      from (select * from public.tasks t where t.company_id = p_company and t.status = 'approval_pending' and t.output is not null
            order by t.priority, t.updated_at desc limit 5) t),
    'revenue_note', 'Umsatz und Zahlungen stammen ausschließlich aus dem Kaufmännischen OS; fehlende Werte bleiben leer.'
  );
  v_sum := c.name || ': ' || (v_content#>>'{leads,new}') || ' neue Leads, ' || (v_content#>>'{tasks,awaiting_approval}') ||
    ' Aufträge warten auf Freigabe, ' || jsonb_array_length(v_crit) || ' kritische Punkte.';
  insert into public.reports (organization_id, company_id, kind, period_start, period_end, content, summary, critical_count)
  values (c.organization_id, c.id, p_kind, v_from, v_to, v_content, v_sum, jsonb_array_length(v_crit)) returning id into v_id;
  perform app.emit_event(c.organization_id, c.id, 'report.ready', v_id::text, 1,
    jsonb_build_object('reportId', v_id, 'reportKind', p_kind), false);
  return v_id;
end $$;
revoke all on function app.build_report(uuid,text) from public, anon, authenticated;

create or replace function public.generate_report(p_company uuid, p_kind text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_org uuid; v_id uuid;
begin
  select organization_id into v_org from public.companies where id = p_company;
  perform app.require(v_org is not null and app.has_company_permission(v_org, p_company, 'report.read'), 'Keine Berechtigung');
  perform app.require(p_kind in ('daily','weekly','monthly','management'), 'Unbekannte Berichtsart');
  v_id := app.build_report(p_company, p_kind);
  perform app.audit(v_org, p_company, 'user', app.current_user_id()::text, 'report.generate', 'report', v_id::text, 'success', '{}'::jsonb);
  return v_id;
end $$;

create or replace function public.worker_generate_report(p_company uuid, p_kind text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  v_id := app.build_report(p_company, p_kind);
  return jsonb_build_object('report_id', v_id, 'summary', (select summary from public.reports where id = v_id));
end $$;

-- API-Tokens für Personal Jarvis (nur Hash gespeichert, Scope auf Organisation, lesend)
create table app.api_tokens (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  label text not null,
  token_sha256 text not null unique,
  scopes text[] not null check (scopes <@ array['jarvis.read','events.read']),
  created_by uuid references public.users(id),
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  revoked_at timestamptz
);

create or replace function public.create_api_token(p_org uuid, p_label text)
returns text language plpgsql security definer set search_path = '' as $$
declare v_tok text := 'msoj_' || encode(extensions.gen_random_bytes(24), 'hex'); v_user uuid := app.current_user_id();
begin
  perform app.require(app.has_org_permission(p_org, 'org.admin'), 'Nur Organisations-Admins');
  insert into app.api_tokens (organization_id, label, token_sha256, scopes, created_by)
  values (p_org, p_label, encode(extensions.digest(v_tok, 'sha256'), 'hex'), array['jarvis.read'], v_user);
  perform app.audit(p_org, null, 'user', v_user::text, 'api_token.create', 'api_token', p_label, 'success', '{}'::jsonb);
  return v_tok;
end $$;

create or replace function public.list_api_tokens(p_org uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform app.require(app.has_org_permission(p_org, 'org.admin'), 'Nur Organisations-Admins');
  return (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'label', label, 'created_at', created_at,
    'last_used_at', last_used_at, 'revoked_at', revoked_at) order by created_at desc), '[]'::jsonb)
    from app.api_tokens where organization_id = p_org);
end $$;

create or replace function public.revoke_api_token(p_token uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_org uuid;
begin
  select organization_id into v_org from app.api_tokens where id = p_token;
  perform app.require(v_org is not null and app.has_org_permission(v_org, 'org.admin'), 'Nur Organisations-Admins');
  update app.api_tokens set revoked_at = now() where id = p_token;
  perform app.audit(v_org, null, 'user', app.current_user_id()::text, 'api_token.revoke', 'api_token', p_token::text, 'success', '{}'::jsonb);
end $$;

-- Jarvis: Status aller Firmen der Organisation (unternehmensübergreifend) oder einer Firma
create or replace function public.jarvis_status(p_token_sha256 text, p_company_slug text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare t app.api_tokens;
begin
  select * into t from app.api_tokens where token_sha256 = p_token_sha256 and revoked_at is null and 'jarvis.read' = any(scopes);
  if t.id is null then return null; end if;
  update app.api_tokens set last_used_at = now() where id = t.id;
  return jsonb_build_object('schemaVersion', '1.0', 'generatedAt', now(), 'organizationId', t.organization_id,
    'companies', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', c.id, 'slug', c.slug, 'name', c.name,
        'latest', (select jsonb_build_object('kind', r.kind, 'generated_at', r.generated_at, 'summary', r.summary, 'content', r.content)
                   from public.reports r where r.company_id = c.id order by r.generated_at desc limit 1),
        'open_approvals', (select count(*) from public.tasks x where x.company_id = c.id and x.status = 'approval_pending')
          + (select count(*) from public.approvals a where a.company_id = c.id and a.state = 'pending'),
        'critical', (select coalesce(r.content->'critical', '[]'::jsonb) from public.reports r where r.company_id = c.id
                     order by r.generated_at desc limit 1)) order by c.name), '[]'::jsonb)
      from public.companies c where c.organization_id = t.organization_id and (p_company_slug is null or c.slug = p_company_slug)));
end $$;

-- ---------------------------------------------------------------- Datenschutz: Export und Löschung (§22)
create table public.data_lifecycle_requests (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  company_id uuid not null,
  request_type text not null check (request_type in ('export','erase','restrict')),
  contact_id uuid,
  subject_reference text not null,
  requested_by uuid references public.users(id),
  verified_at timestamptz,
  due_at timestamptz not null default now() + interval '30 days',
  state text not null default 'open' check (state in ('open','completed','rejected')),
  execution_evidence jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  row_version bigint not null default 1,
  foreign key (organization_id, company_id) references public.companies(organization_id, id)
);
alter table public.data_lifecycle_requests enable row level security;
create policy dlr_read on public.data_lifecycle_requests for select to authenticated
  using (app.has_company_permission(organization_id, company_id, 'company.admin'));
grant select on public.data_lifecycle_requests to authenticated;
create trigger dlr_touch before update on public.data_lifecycle_requests for each row execute function app.touch_row();

create or replace function public.privacy_export_contact(p_contact uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare k public.contacts; v_user uuid := app.current_user_id(); v jsonb; v_req uuid;
begin
  select * into k from public.contacts where id = p_contact;
  perform app.require(k.id is not null and app.has_company_permission(k.organization_id, k.company_id, 'company.admin'), 'Keine Berechtigung');
  v := jsonb_build_object('exported_at', now(), 'contact', jsonb_build_object('id', k.id, 'name', k.display_name,
      'email', app.decrypt_pii(k.email_ciphertext), 'phone', app.decrypt_pii(k.phone_ciphertext), 'postal_code', k.postal_code,
      'processing_basis', k.processing_basis, 'marketing_opt_in', k.marketing_opt_in, 'created_at', k.created_at),
    'leads', (select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'created_at', l.created_at, 'status', l.status,
      'request', l.request, 'outcome', l.outcome)), '[]'::jsonb) from public.leads l where l.contact_id = k.id),
    'activities', (select coalesce(jsonb_agg(jsonb_build_object('kind', a.kind, 'occurred_at', a.occurred_at, 'summary', a.summary)), '[]'::jsonb)
      from public.contact_activities a where a.contact_id = k.id),
    'permissions', (select coalesce(jsonb_agg(jsonb_build_object('channel', p.channel, 'basis', p.basis, 'granted', p.granted,
      'recorded_at', p.recorded_at)), '[]'::jsonb) from public.contact_permissions p where p.contact_id = k.id));
  insert into public.data_lifecycle_requests (organization_id, company_id, request_type, contact_id, subject_reference,
    requested_by, verified_at, state, execution_evidence)
  values (k.organization_id, k.company_id, 'export', k.id, 'contact:' || k.id::text, v_user, now(), 'completed',
    jsonb_build_object('items', jsonb_array_length(v->'leads') + jsonb_array_length(v->'activities'))) returning id into v_req;
  perform app.audit(k.organization_id, k.company_id, 'user', v_user::text, 'privacy.export', 'contact', k.id::text, 'success',
    jsonb_build_object('request', v_req));
  return v;
end $$;

-- Löschung = Anonymisierung personenbezogener Daten; Kennzahlen bleiben ohne Personenbezug erhalten.
create or replace function public.privacy_erase_contact(p_contact uuid, p_reason text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare k public.contacts; v_user uuid := app.current_user_id(); v_req uuid;
begin
  select * into k from public.contacts where id = p_contact for update;
  perform app.require(k.id is not null and app.has_company_permission(k.organization_id, k.company_id, 'company.admin'), 'Keine Berechtigung');
  perform app.require(length(coalesce(p_reason,'')) >= 3, 'Begründung fehlt');
  perform set_config('app.erasure', 'on', true);
  if k.email_lookup_digest is not null then
    insert into public.suppression_entries (organization_id, company_id, email_lookup_digest, reason, created_by)
    values (k.organization_id, k.company_id, k.email_lookup_digest, 'rechtlich', v_user);
  end if;
  update public.contacts set display_name = 'Gelöschte Person', email_ciphertext = null, phone_ciphertext = null,
    email_lookup_digest = null, postal_code = null, marketing_opt_in = false, lifecycle_state = 'deleted' where id = k.id;
  update public.leads set request = jsonb_build_object('geloescht', true), notes = null where contact_id = k.id;
  update public.contact_activities set summary = '[gelöscht]' where contact_id = k.id;
  insert into public.data_lifecycle_requests (organization_id, company_id, request_type, contact_id, subject_reference,
    requested_by, verified_at, state, execution_evidence)
  values (k.organization_id, k.company_id, 'erase', k.id, 'contact:' || k.id::text, v_user, now(), 'completed',
    jsonb_build_object('reason', p_reason, 'anonymized', true, 'suppression', k.email_lookup_digest is not null)) returning id into v_req;
  perform app.emit_event(k.organization_id, k.company_id, 'privacy.request.completed', v_req::text, 1,
    jsonb_build_object('requestId', v_req, 'evidence', jsonb_build_array('contact_anonymized')), k.is_test);
  perform app.audit(k.organization_id, k.company_id, 'user', v_user::text, 'privacy.erase', 'contact', k.id::text, 'success',
    jsonb_build_object('request', v_req));
  return v_req;
end $$;

-- ---------------------------------------------------------------- Medienbibliothek (§13)
insert into storage.buckets (id, name, public, file_size_limit)
values ('media', 'media', false, 52428800) on conflict (id) do nothing;

create table public.media_files (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  company_id uuid not null,
  campaign_id uuid,
  storage_path text not null unique,
  file_name text not null,
  mime_type text not null,
  size_bytes bigint not null check (size_bytes > 0),
  sha256 char(64),
  origin text not null check (origin in ('upload','ai','provider','import')),
  provider text,
  version integer not null default 1,
  lineage_id uuid not null default gen_random_uuid(),
  rights jsonb not null default '{}'::jsonb,
  approval_state text not null default 'unreviewed' check (approval_state in ('unreviewed','approved','rejected')),
  tags text[] not null default '{}',
  uploaded_by uuid references public.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  row_version bigint not null default 1,
  check (storage_path like company_id::text || '/%'),
  unique (organization_id, company_id, id),
  foreign key (organization_id, company_id) references public.companies(organization_id, id),
  foreign key (organization_id, company_id, campaign_id) references public.campaigns(organization_id, company_id, id)
);
create trigger media_touch before update on public.media_files for each row execute function app.touch_row();
alter table public.media_files enable row level security;
create policy media_read on public.media_files for select to authenticated
  using (app.has_company_permission(organization_id, company_id, 'campaign.read'));
create policy media_insert on public.media_files for insert to authenticated
  with check (app.has_company_permission(organization_id, company_id, 'content.write') and uploaded_by = app.current_user_id()
    and approval_state = 'unreviewed');
create policy media_update on public.media_files for update to authenticated
  using (app.has_company_permission(organization_id, company_id, 'approval.decide'))
  with check (app.has_company_permission(organization_id, company_id, 'approval.decide'));
grant select on public.media_files to authenticated;
grant insert (organization_id, company_id, campaign_id, storage_path, file_name, mime_type, size_bytes, sha256, origin, provider,
  rights, tags, uploaded_by) on public.media_files to authenticated;
grant update (approval_state, rights, tags, campaign_id) on public.media_files to authenticated;

-- Storage-Zugriff nur innerhalb der eigenen Firma (erster Pfadteil = company_id)
create or replace function app.storage_company_allowed(p_name text, p_perm text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.companies c
    where c.id::text = split_part(p_name, '/', 1) and app.has_company_permission(c.organization_id, c.id, p_perm));
$$;
grant execute on function app.storage_company_allowed(text,text) to authenticated;
create policy media_objects_read on storage.objects for select to authenticated
  using (bucket_id = 'media' and app.storage_company_allowed(name, 'campaign.read'));
create policy media_objects_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and app.storage_company_allowed(name, 'content.write'));

-- ---------------------------------------------------------------- Integrationsregister (§21)
create table public.integration_catalog (
  provider text primary key,
  label text not null,
  functions jsonb not null,
  auth_method text not null,
  permissions text not null,
  cost_model text not null,
  limits text not null,
  runtime_status text not null check (runtime_status in ('connected','partial','test_adapter','not_connected','cowork_only')),
  status_note text not null,
  last_verified_at timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.integration_catalog enable row level security;
create policy ic_read on public.integration_catalog for select to authenticated using (true);
grant select on public.integration_catalog to authenticated;

insert into public.integration_catalog (provider, label, functions, auth_method, permissions, cost_model, limits, runtime_status, status_note, last_verified_at) values
  ('supabase','Supabase (Datenbank, Auth, Storage)','["Datenbank","Authentifizierung","Dateispeicher","Cron"]','Projektschlüssel (Vault/Env)','Vollzugriff Projekt marketing-sales-os','Free Tier; Upgrade nur nach Freigabe','Free-Tier-Grenzen (500 MB DB, 1 GB Storage)','connected','Produktiv genutzt',now()),
  ('vercel','Vercel (Hosting)','["Hosting","Deployments","Serverless-Worker"]','Git-Integration','Projekt wolf-marketing-os','Hobby/Team-Plan des Kontos','Funktionslaufzeit max. 60 s je Tick','connected','Produktiv genutzt',now()),
  ('github','GitHub (Versionsverwaltung)','["Code","Deploy-Auslöser"]','GitHub App','Repo ChuckNurris00/Wolf-Marketing-OS','kostenlos','—','connected','Produktiv genutzt',now()),
  ('anthropic','Claude API','["Kommandozentrale","Agentenaufträge","Textentwürfe"]','API-Key (Vercel Env)','Messages API','verbrauchsabhängig je Token, Budgets im System','Rate Limits des Kontos','not_connected','API-Key fehlt – KI-Aufträge werden sauber blockiert',null),
  ('commercial_os','Kaufmännisches OS','["Events lead/quote/order/invoice/payment"]','HMAC-Webhook + Bearer-Pull','Firmengebunden je Verbindung','intern','8 Zustellversuche/24 h','test_adapter','Testadapter aktiv; Live-Verbindung sobald Host-URL vorliegt',now()),
  ('personal_jarvis','Personal Jarvis','["Status, Berichte, kritische Punkte"]','Bearer-Token (Hash)','nur lesend, organisationsweit','intern','—','partial','Schnittstelle bereit, Token wird im System erzeugt',now()),
  ('make','Make.com','["ergänzende Automatisierungen"]','Make-Connector','—','Make-Operationen','Plan-Limits','cowork_only','Nur in Cowork verbunden, nicht in der Produktivlaufzeit',null),
  ('higgsfield','Higgsfield (Bild/Video)','["Bildgenerierung","Videogenerierung"]','MCP in Cowork; API-Zugang offen','—','Credits, separate API-Kosten','Credit-Limits','cowork_only','Produktiv-API-Zugang und Nutzungsrechte noch zu klären',null),
  ('google_business','Google-Unternehmensprofil','["Beiträge","Bewertungen"]','OAuth','—','kostenlos','API-Freischaltung nötig','not_connected','Noch nicht verbunden',null),
  ('google_ads','Google Ads','["Kampagnen","Berichte"]','OAuth + Developer Token','—','Werbebudget','Developer-Token-Freigabe','not_connected','Noch nicht verbunden',null),
  ('meta','Meta (Instagram/Facebook)','["Beiträge","Anzeigen","Statistiken"]','OAuth (Business)','—','Werbebudget','App-Review nötig','not_connected','Noch nicht verbunden',null),
  ('linkedin','LinkedIn','["Beiträge","Anzeigen"]','OAuth','—','Werbebudget','Partnerfreigabe','not_connected','Noch nicht verbunden',null),
  ('tiktok','TikTok','["Videos","Anzeigen"]','OAuth','—','Werbebudget','App-Review nötig','not_connected','Noch nicht verbunden',null),
  ('email_provider','E-Mail-Versand','["Newsletter","Benachrichtigungen"]','API-Key','—','verbrauchsabhängig','Versand ist gesperrt (outbound.send)','not_connected','Bewusst nicht aktiv: kein autonomer Versand',null)
on conflict (provider) do nothing;

-- ---------------------------------------------------------------- Periodische Prozesse (§19, §23)
-- Berichte deterministisch direkt in der DB (laufen auch ohne Worker-Key).
create or replace function app.scheduled_reports(p_kind text) returns integer
language plpgsql security definer set search_path = '' as $$
declare c record; n int := 0;
begin
  for c in select id from public.companies where status = 'active' loop
    perform app.build_report(c.id, p_kind); n := n + 1;
  end loop;
  return n;
end $$;

-- Technologie-Scout und Organisationsentwicklung: monatlich als Auftrag angelegt; mit Startautonomie
-- Stufe 2 wartet er auf Freigabe (keine unkontrollierte Dauerrecherche, Kosten erst nach Zustimmung).
create or replace function app.scheduled_reviews() returns integer
language plpgsql security definer set search_path = '' as $$
declare c record; n int := 0; v_month text := to_char(now(), 'YYYY-MM');
begin
  -- einmal je Organisation, gebucht auf die erste aktive Firma (Budget/Freigabe dort)
  for c in select distinct on (co.organization_id) co.id, co.organization_id from public.companies co
            where co.status = 'active' order by co.organization_id, co.created_at loop
    perform app.create_task(c.organization_id, c.id, null, jsonb_build_object('kind','agent','agent_code','technologie_scout',
      'title', 'Technologie-Scout ' || v_month, 'goal', 'Neue Werkzeuge/Integrationen für die aktiven Kanäle prüfen und mit Kosten/Nutzen/Risiko bewerten. Nur Empfehlungen.',
      'priority', 7, 'process_key', 'scout.technology'), 'schedule', null, null, null, 'scout:' || v_month);
    perform app.create_task(c.organization_id, c.id, null, jsonb_build_object('kind','agent','agent_code','organisationsentwickler',
      'title', 'KI-Organisationsentwicklung ' || v_month, 'goal', 'Agentenleistung, Fehler, Nachbesserungen und Kosten des Vormonats auswerten; versionierte Verbesserungen vorschlagen.',
      'priority', 7, 'process_key', 'orgdev.review'), 'schedule', null, null, null, 'orgdev:' || v_month);
    n := n + 2;
  end loop;
  return n;
end $$;

do $$
begin
  perform cron.schedule('mso-report-daily', '30 5 * * *', $c$select app.scheduled_reports('daily')$c$);
  perform cron.schedule('mso-report-weekly', '0 6 * * 1', $c$select app.scheduled_reports('weekly')$c$);
  perform cron.schedule('mso-report-monthly', '0 6 1 * *', $c$select app.scheduled_reports('monthly')$c$);
  perform cron.schedule('mso-reviews-monthly', '0 7 1 * *', $c$select app.scheduled_reviews()$c$);
end $$;

revoke all on function public.controlling_overview(uuid,date,date,boolean), public.generate_report(uuid,text),
  public.worker_generate_report(uuid,text), public.create_api_token(uuid,text), public.list_api_tokens(uuid),
  public.revoke_api_token(uuid), public.jarvis_status(text,text), public.privacy_export_contact(uuid),
  public.privacy_erase_contact(uuid,text) from public, anon, authenticated;
grant execute on function public.controlling_overview(uuid,date,date,boolean), public.generate_report(uuid,text),
  public.create_api_token(uuid,text), public.list_api_tokens(uuid), public.revoke_api_token(uuid),
  public.privacy_export_contact(uuid), public.privacy_erase_contact(uuid,text) to authenticated;
grant execute on function public.worker_generate_report(uuid,text), public.jarvis_status(text,text) to service_role;
revoke all on function app.build_report(uuid,text), app.scheduled_reports(text), app.scheduled_reviews() from public, anon, authenticated;
