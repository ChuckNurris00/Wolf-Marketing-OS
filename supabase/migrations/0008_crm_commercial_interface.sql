-- 0008 CRM (Vertriebschancen, Kontaktverlauf, Wiedervorlagen, Einwilligungen/Sperrliste) und
-- versionierte Schnittstelle zum Kaufmännischen OS (Outbox/Inbox, Webhook, Pull, Testadapter).
-- Masterauftrag §15, §16; Entscheidungen 021–024. Vertrag: docs/spec/EVENT_CATALOG.md, contracts/events.schema.json v1.0

-- ---------------------------------------------------------------- CRM
create table public.opportunities (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  company_id uuid not null,
  lead_id uuid,
  contact_id uuid,
  campaign_id uuid,
  title text not null,
  stage text not null default 'open' check (stage in ('open','qualified','quote_requested','quote_received','won','lost')),
  expected_value_micros bigint check (expected_value_micros is null or expected_value_micros >= 0),
  currency char(3) not null default 'EUR',
  owner_user_id uuid references public.users(id),
  outcome_reason text,
  next_step text,
  next_step_due date,
  test_data boolean not null default false,
  created_by uuid references public.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  row_version bigint not null default 1,
  unique (organization_id, company_id, id),
  foreign key (organization_id, company_id) references public.companies(organization_id, id),
  foreign key (organization_id, company_id, lead_id) references public.leads(organization_id, company_id, id),
  foreign key (organization_id, company_id, contact_id) references public.contacts(organization_id, company_id, id),
  foreign key (organization_id, company_id, campaign_id) references public.campaigns(organization_id, company_id, id)
);
create index opportunities_scope_idx on public.opportunities (company_id, stage, updated_at desc);

create table public.contact_activities (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  company_id uuid not null,
  contact_id uuid,
  lead_id uuid,
  opportunity_id uuid,
  kind text not null check (kind in ('note','call','email','meeting','appointment','followup','visit')),
  direction text not null default 'internal' check (direction in ('inbound','outbound','internal')),
  summary text not null check (length(summary) <= 4000),
  occurred_at timestamptz not null default now(),
  due_at timestamptz,
  done_at timestamptz,
  user_id uuid references public.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  row_version bigint not null default 1,
  unique (organization_id, company_id, id),
  foreign key (organization_id, company_id) references public.companies(organization_id, id),
  foreign key (organization_id, company_id, contact_id) references public.contacts(organization_id, company_id, id),
  foreign key (organization_id, company_id, lead_id) references public.leads(organization_id, company_id, id),
  foreign key (organization_id, company_id, opportunity_id) references public.opportunities(organization_id, company_id, id),
  check (contact_id is not null or lead_id is not null or opportunity_id is not null)
);
create index activities_due_idx on public.contact_activities (company_id, due_at) where done_at is null and due_at is not null;

-- Einwilligungen und Kontaktwege (§15: Datenschutz, Einwilligungen, Widersprüche, zulässige Kontaktwege)
create table public.contact_permissions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  company_id uuid not null,
  contact_id uuid not null,
  channel text not null check (channel in ('email','phone','post','visit','messenger')),
  basis text not null check (basis in ('consent','contract','legitimate_interest','inquiry_response')),
  granted boolean not null,
  evidence text not null,
  recorded_by uuid references public.users(id),
  recorded_at timestamptz not null default now(),
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (organization_id, company_id, contact_id) references public.contacts(organization_id, company_id, id)
);
create index contact_permissions_idx on public.contact_permissions (contact_id, channel, recorded_at desc);

create table public.suppression_entries (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  company_id uuid not null,
  email_lookup_digest text,
  phone_digest text,
  reason text not null check (reason in ('widerspruch','abmeldung','beschwerde','rechtlich','intern')),
  created_by uuid references public.users(id),
  created_at timestamptz not null default now(),
  check (email_lookup_digest is not null or phone_digest is not null),
  foreign key (organization_id, company_id) references public.companies(organization_id, id)
);
create index suppression_lookup_idx on public.suppression_entries (company_id, email_lookup_digest);

-- ---------------------------------------------------------------- Kaufmännische Referenzen (kein zweites Rechnungsbuch)
create table public.commercial_references (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  company_id uuid not null,
  system_key text not null default 'commercial_os',
  object_type text not null check (object_type in ('quote','order','invoice','payment','order_costs')),
  external_id text not null,
  opportunity_id uuid,
  object_version bigint not null,
  amount_micros bigint,
  currency char(3),
  status text not null,
  values_snapshot jsonb not null,
  source_event_id uuid not null,
  test_data boolean not null default false,
  occurred_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  row_version bigint not null default 1,
  unique (company_id, system_key, object_type, external_id),
  unique (organization_id, company_id, id),
  foreign key (organization_id, company_id) references public.companies(organization_id, id),
  foreign key (organization_id, company_id, opportunity_id) references public.opportunities(organization_id, company_id, id)
);

-- ---------------------------------------------------------------- Verbindungen, Outbox, Inbox
create table public.event_connections (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  company_id uuid not null,
  system_key text not null default 'commercial_os',
  label text not null,
  mode text not null default 'test_adapter' check (mode in ('test_adapter','live')),
  inbound_secret_name text,          -- Vault-Secretname für eingehende HMAC-Prüfung
  outbound_url text,                 -- Webhook der Gegenseite (optional)
  outbound_secret_name text,         -- Vault-Secretname für ausgehende Signatur
  remote_base_url text,              -- Pull: GET {remote}/api/v1/events?after=
  remote_token_name text,            -- Vault-Secretname des Bearer-Tokens der Gegenseite
  remote_cursor text,
  pull_token_sha256 text unique,     -- Bearer-Token, mit dem die Gegenseite unsere Events abholt (nur Hash)
  outbox_cursor bigint not null default 0,
  status text not null default 'active' check (status in ('active','paused','error')),
  last_success_at timestamptz,
  last_error text,
  created_by uuid references public.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  row_version bigint not null default 1,
  check (outbound_url is null or outbound_url ~ '^https://'),
  check (remote_base_url is null or remote_base_url ~ '^https://'),
  unique (company_id, system_key, label),
  unique (organization_id, company_id, id),
  foreign key (organization_id, company_id) references public.companies(organization_id, id)
);

create table public.outbox_events (
  seq bigserial primary key,
  event_id uuid not null unique default gen_random_uuid(),
  organization_id uuid not null,
  company_id uuid not null,
  event_type text not null,
  schema_version text not null default '1.0',
  aggregate_id text not null,
  aggregate_version bigint not null,
  envelope jsonb not null,
  test_data boolean not null default false,
  available_at timestamptz not null default now(),
  delivered_at timestamptz,
  attempts integer not null default 0,
  last_error text,
  created_at timestamptz not null default now(),
  foreign key (organization_id, company_id) references public.companies(organization_id, id)
);
create index outbox_company_seq_idx on public.outbox_events (company_id, seq);
create index outbox_pending_idx on public.outbox_events (delivered_at, available_at) where delivered_at is null;

create table public.inbox_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  company_id uuid not null,
  connection_id uuid not null,
  event_id uuid not null,
  event_type text not null,
  aggregate_id text not null,
  aggregate_version bigint not null,
  envelope jsonb not null,
  test_data boolean not null,
  received_via text not null check (received_via in ('webhook','pull','test_adapter')),
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  outcome text check (outcome in ('applied','stale','ignored','error')),
  error text,
  unique (connection_id, event_id),
  foreign key (organization_id, company_id, connection_id) references public.event_connections(organization_id, company_id, id)
);

do $$
declare t text;
begin
  foreach t in array array['opportunities','contact_activities','commercial_references','event_connections'] loop
    execute format('create trigger %I_touch before update on public.%I for each row execute function app.touch_row()', t, t);
  end loop;
  foreach t in array array['opportunities','contact_activities','contact_permissions','suppression_entries',
    'commercial_references','event_connections','outbox_events','inbox_events'] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;
create trigger contact_permissions_immutable before update or delete on public.contact_permissions
  for each row when (current_setting('app.erasure', true) is distinct from 'on') execute function app.forbid_mutation();

create policy opp_read on public.opportunities for select to authenticated
  using (app.has_company_permission(organization_id, company_id, 'lead.read'));
create policy opp_insert on public.opportunities for insert to authenticated
  with check (app.has_company_permission(organization_id, company_id, 'lead.write') and stage in ('open','qualified') and test_data = false);
create policy opp_update on public.opportunities for update to authenticated
  using (app.has_company_permission(organization_id, company_id, 'lead.write') and stage in ('open','qualified'))
  with check (stage in ('open','qualified','lost'));
create policy act_read on public.contact_activities for select to authenticated
  using (app.has_company_permission(organization_id, company_id, 'lead.read'));
create policy act_insert on public.contact_activities for insert to authenticated
  with check (app.has_company_permission(organization_id, company_id, 'lead.write') and user_id = app.current_user_id());
create policy act_update on public.contact_activities for update to authenticated
  using (app.has_company_permission(organization_id, company_id, 'lead.write'))
  with check (app.has_company_permission(organization_id, company_id, 'lead.write'));
create policy cp_perm_read on public.contact_permissions for select to authenticated
  using (app.has_company_permission(organization_id, company_id, 'lead.read'));
create policy cp_perm_insert on public.contact_permissions for insert to authenticated
  with check (app.has_company_permission(organization_id, company_id, 'lead.write') and recorded_by = app.current_user_id());
create policy sup_read on public.suppression_entries for select to authenticated
  using (app.has_company_permission(organization_id, company_id, 'lead.read'));
create policy cr_read on public.commercial_references for select to authenticated
  using (app.has_company_permission(organization_id, company_id, 'lead.read')
      or app.has_company_permission(organization_id, company_id, 'report.read'));
create policy ec_read on public.event_connections for select to authenticated
  using (app.has_company_permission(organization_id, company_id, 'company.admin'));
create policy ob_read on public.outbox_events for select to authenticated
  using (app.has_company_permission(organization_id, company_id, 'company.admin'));
create policy ib_read on public.inbox_events for select to authenticated
  using (app.has_company_permission(organization_id, company_id, 'company.admin'));

grant select on public.opportunities, public.contact_activities, public.contact_permissions, public.suppression_entries,
  public.commercial_references, public.inbox_events, public.outbox_events to authenticated;
grant select (id, organization_id, company_id, system_key, label, mode, outbound_url, remote_base_url, remote_cursor,
  outbox_cursor, status, last_success_at, last_error, created_at, updated_at) on public.event_connections to authenticated;
grant insert (organization_id, company_id, lead_id, contact_id, campaign_id, title, stage, expected_value_micros, currency,
  owner_user_id, next_step, next_step_due, created_by) on public.opportunities to authenticated;
grant update (title, stage, expected_value_micros, owner_user_id, outcome_reason, next_step, next_step_due) on public.opportunities to authenticated;
grant insert (organization_id, company_id, contact_id, lead_id, opportunity_id, kind, direction, summary, occurred_at, due_at, user_id)
  on public.contact_activities to authenticated;
grant update (summary, due_at, done_at) on public.contact_activities to authenticated;
grant insert (organization_id, company_id, contact_id, channel, basis, granted, evidence, recorded_by) on public.contact_permissions to authenticated;

-- ---------------------------------------------------------------- Events erzeugen (Outbox)
create or replace function app.emit_event(p_org uuid, p_company uuid, p_type text, p_aggregate text, p_version bigint,
  p_data jsonb, p_test boolean, p_correlation uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid := gen_random_uuid();
begin
  insert into public.outbox_events (event_id, organization_id, company_id, event_type, aggregate_id, aggregate_version,
    envelope, test_data)
  values (v_id, p_org, p_company, p_type, p_aggregate, greatest(p_version, 1),
    jsonb_build_object('id', v_id, 'schemaVersion', '1.0', 'type', p_type, 'source', 'marketing-sales-os',
      'organizationId', p_org, 'companyId', p_company, 'aggregateId', p_aggregate, 'aggregateVersion', greatest(p_version, 1),
      'occurredAt', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
      'correlationId', coalesce(p_correlation, gen_random_uuid()), 'testData', coalesce(p_test, false), 'data', p_data),
    coalesce(p_test, false));
  return v_id;
end $$;
revoke all on function app.emit_event(uuid,uuid,text,text,bigint,jsonb,boolean,uuid) from public, anon, authenticated;

create or replace function app.lead_events() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    perform app.emit_event(new.organization_id, new.company_id, 'lead.created', new.id::text, new.row_version,
      jsonb_build_object('leadId', new.id, 'sourceKind', new.source_kind), new.is_test);
  elsif new.status = 'qualified' and old.status is distinct from 'qualified' then
    perform app.emit_event(new.organization_id, new.company_id, 'lead.qualified', new.id::text, new.row_version,
      jsonb_build_object('leadId', new.id,
        'scoringVersion', coalesce((select s.scoring_version from public.lead_scores s where s.lead_id = new.id order by s.created_at desc limit 1), 'manuell'),
        'reasons', coalesce((select s.reasons from public.lead_scores s where s.lead_id = new.id order by s.created_at desc limit 1), '[]'::jsonb)),
      new.is_test);
  end if;
  return new;
end $$;
create trigger leads_emit_events after insert or update of status on public.leads
  for each row execute function app.lead_events();

-- Angebotsanforderung: unverbindliche Übergabe an das Kaufmännische OS
create or replace function public.request_quote(p_opportunity uuid, p_note text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare o public.opportunities; v_user uuid := app.current_user_id(); v_req uuid := gen_random_uuid(); v_ev uuid;
begin
  select * into o from public.opportunities where id = p_opportunity for update;
  perform app.require(o.id is not null and app.has_company_permission(o.organization_id, o.company_id, 'lead.write'), 'Keine Berechtigung');
  perform app.require(o.stage in ('open','qualified'), 'Angebot wurde bereits angefordert oder Vorgang ist abgeschlossen');
  update public.opportunities set stage = 'quote_requested' where id = o.id returning * into o;
  v_ev := app.emit_event(o.organization_id, o.company_id, 'quote.requested', o.id::text, o.row_version,
    jsonb_build_object('opportunityId', o.id, 'requestId', v_req), o.test_data);
  insert into public.contact_activities (organization_id, company_id, lead_id, opportunity_id, contact_id, kind, direction, summary, user_id)
  values (o.organization_id, o.company_id, o.lead_id, o.id, o.contact_id, 'note', 'internal',
    'Angebot beim Kaufmännischen OS angefordert' || coalesce(': ' || p_note, ''), v_user);
  perform app.audit(o.organization_id, o.company_id, 'user', v_user::text, 'quote.requested', 'opportunity', o.id::text, 'success',
    jsonb_build_object('event_id', v_ev, 'request_id', v_req));
  return v_ev;
end $$;

-- ---------------------------------------------------------------- Eingehende Events verarbeiten
create or replace function app.apply_inbound_event(p_conn public.event_connections, p_env jsonb, p_via text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_type text := p_env->>'type'; v_data jsonb := p_env->'data'; v_test boolean := coalesce((p_env->>'testData')::boolean, false);
  v_inbox uuid; v_opp public.opportunities; v_obj text; v_ext text; v_amount bigint; v_cur text; v_prev bigint;
  v_ver bigint := (p_env->>'aggregateVersion')::bigint; v_outcome text := 'applied';
begin
  -- Vertragsprüfung (Schema 1.0, Pflichtfelder, Firmenbindung aus der authentifizierten Verbindung)
  if p_env->>'schemaVersion' is distinct from '1.0' then raise exception 'schema_version' using errcode = '22023'; end if;
  if v_type not in ('quote.created','order.won','order.lost','invoice.issued','payment.received','order.costs.updated') then
    raise exception 'unsupported_type' using errcode = '22023'; end if;
  if (p_env->>'companyId')::uuid is distinct from p_conn.company_id or (p_env->>'organizationId')::uuid is distinct from p_conn.organization_id then
    raise exception 'company_mismatch' using errcode = '42501'; end if;
  if p_env->>'id' is null or p_env->>'aggregateId' is null or v_ver is null or v_data is null then
    raise exception 'missing_fields' using errcode = '22023'; end if;
  if p_conn.mode = 'test_adapter' and not v_test and p_via <> 'test_adapter' then
    raise exception 'test_adapter_requires_testdata' using errcode = '22023'; end if;

  insert into public.inbox_events (organization_id, company_id, connection_id, event_id, event_type, aggregate_id,
    aggregate_version, envelope, test_data, received_via)
  values (p_conn.organization_id, p_conn.company_id, p_conn.id, (p_env->>'id')::uuid, v_type, p_env->>'aggregateId', v_ver,
    p_env, v_test, p_via)
  on conflict (connection_id, event_id) do nothing returning id into v_inbox;
  if v_inbox is null then return jsonb_build_object('duplicate', true); end if;

  v_obj := case v_type when 'quote.created' then 'quote' when 'order.won' then 'order' when 'order.lost' then 'order'
    when 'invoice.issued' then 'invoice' when 'payment.received' then 'payment' else 'order_costs' end;
  v_ext := coalesce(v_data->>'quoteId', v_data->>'paymentId', v_data->>'invoiceId', v_data->>'orderId');
  if v_type in ('invoice.issued') then v_ext := v_data->>'invoiceId'; end if;
  if v_type = 'order.costs.updated' then v_ext := v_data->>'orderId'; end if;
  v_amount := coalesce((v_data#>>'{netAmount,amountMicros}')::bigint, (v_data#>>'{amount,amountMicros}')::bigint,
    (v_data#>>'{directCosts,amountMicros}')::bigint);
  v_cur := coalesce(v_data#>>'{netAmount,currency}', v_data#>>'{amount,currency}', v_data#>>'{directCosts,currency}');
  if v_data ? 'opportunityId' then
    select * into v_opp from public.opportunities where id = (v_data->>'opportunityId')::uuid and company_id = p_conn.company_id for update;
  elsif v_data ? 'orderId' then
    select o.* into v_opp from public.opportunities o join public.commercial_references r on r.opportunity_id = o.id
     where r.company_id = p_conn.company_id and r.object_type = 'order' and r.external_id = v_data->>'orderId' limit 1;
  end if;
  if v_opp.id is null and v_data ? 'invoiceId' and v_type = 'payment.received' then
    select o.* into v_opp from public.opportunities o join public.commercial_references r on r.opportunity_id = o.id
     where r.company_id = p_conn.company_id and r.object_type = 'invoice' and r.external_id = v_data->>'invoiceId' limit 1;
  end if;

  select object_version into v_prev from public.commercial_references
   where company_id = p_conn.company_id and system_key = p_conn.system_key and object_type = v_obj and external_id = v_ext;
  if v_prev is not null and v_prev >= v_ver then
    v_outcome := 'stale';
  else
    insert into public.commercial_references (organization_id, company_id, system_key, object_type, external_id, opportunity_id,
      object_version, amount_micros, currency, status, values_snapshot, source_event_id, test_data, occurred_at)
    values (p_conn.organization_id, p_conn.company_id, p_conn.system_key, v_obj, v_ext, v_opp.id, v_ver, v_amount, v_cur,
      case v_type when 'order.lost' then 'lost' when 'order.won' then 'won' when 'quote.created' then 'created'
        when 'invoice.issued' then 'issued' when 'payment.received' then 'received'
        else case when (v_data->>'complete')::boolean then 'complete' else 'partial' end end,
      v_data, (p_env->>'id')::uuid, v_test, coalesce((p_env->>'occurredAt')::timestamptz, now()))
    on conflict (company_id, system_key, object_type, external_id) do update set object_version = excluded.object_version,
      amount_micros = excluded.amount_micros, currency = excluded.currency, status = excluded.status,
      values_snapshot = excluded.values_snapshot, source_event_id = excluded.source_event_id,
      opportunity_id = coalesce(public.commercial_references.opportunity_id, excluded.opportunity_id), occurred_at = excluded.occurred_at;
    -- Fachliche Wirkung nur für echte Daten; Testdaten bleiben ohne Wirkung auf Vertriebsstatus
    if v_opp.id is not null and (not v_test or v_opp.test_data) then
      if v_type = 'quote.created' and v_opp.stage in ('open','qualified','quote_requested') then
        update public.opportunities set stage = 'quote_received' where id = v_opp.id;
      elsif v_type = 'order.won' then
        update public.opportunities set stage = 'won', expected_value_micros = coalesce(v_amount, expected_value_micros) where id = v_opp.id;
        update public.leads set status = 'converted', outcome = 'auftrag', outcome_source = 'kaufmaennisches_os' where id = v_opp.lead_id;
      elsif v_type = 'order.lost' then
        update public.opportunities set stage = 'lost', outcome_reason = v_data->>'reason' where id = v_opp.id;
        update public.leads set status = 'closed', outcome = 'kein_interesse', outcome_source = 'kaufmaennisches_os'
         where id = v_opp.lead_id and outcome is null;
      end if;
    end if;
  end if;
  update public.inbox_events set processed_at = now(), outcome = v_outcome where id = v_inbox;
  update public.event_connections set last_success_at = now(), last_error = null where id = p_conn.id;
  perform app.audit(p_conn.organization_id, p_conn.company_id, 'system', 'commercial:' || p_conn.id::text, 'event.inbound',
    'event', p_env->>'id', 'success', jsonb_build_object('type', v_type, 'outcome', v_outcome, 'test', v_test, 'via', p_via));
  return jsonb_build_object('duplicate', false, 'outcome', v_outcome);
end $$;
revoke all on function app.apply_inbound_event(public.event_connections,jsonb,text) from public, anon, authenticated;

-- Service-RPCs für Webhook/Pull (nur service_role)
create or replace function public.integration_connection(p_connection uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare c public.event_connections;
begin
  select * into c from public.event_connections where id = p_connection and status <> 'paused';
  if c.id is null then return null; end if;
  return jsonb_build_object('id', c.id, 'company_id', c.company_id, 'organization_id', c.organization_id, 'mode', c.mode,
    'outbound_url', c.outbound_url, 'remote_base_url', c.remote_base_url, 'remote_cursor', c.remote_cursor,
    'outbox_cursor', c.outbox_cursor,
    'inbound_secret', (select decrypted_secret from vault.decrypted_secrets where name = c.inbound_secret_name),
    'outbound_secret', (select decrypted_secret from vault.decrypted_secrets where name = c.outbound_secret_name),
    'remote_token', (select decrypted_secret from vault.decrypted_secrets where name = c.remote_token_name));
end $$;

create or replace function public.integration_ingest(p_connection uuid, p_envelope jsonb, p_via text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare c public.event_connections; r jsonb;
begin
  select * into c from public.event_connections where id = p_connection and status <> 'paused';
  if c.id is null then raise exception 'unknown_connection' using errcode = '42501'; end if;
  begin
    r := app.apply_inbound_event(c, p_envelope, p_via);
  exception when others then
    update public.event_connections set last_error = left(sqlerrm, 300) where id = c.id;
    raise;
  end;
  return r;
end $$;

-- Pull durch die Gegenseite: Bearer-Hash → Verbindung → Events der Firma ab Cursor
create or replace function public.integration_pull(p_token_sha256 text, p_after bigint, p_limit int default 100)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare c public.event_connections; v jsonb;
begin
  select * into c from public.event_connections where pull_token_sha256 = p_token_sha256 and status = 'active';
  if c.id is null then return null; end if;
  select coalesce(jsonb_agg(e.envelope order by e.seq), '[]'::jsonb), coalesce(max(e.seq), p_after, 0) into v, p_after
    from (select * from public.outbox_events o
           where o.company_id = c.company_id and o.seq > coalesce(p_after, 0)
             and o.event_type in ('lead.created','lead.qualified','quote.requested')
             and (c.mode = 'live' and not o.test_data or c.mode = 'test_adapter')
           order by o.seq limit greatest(1, least(p_limit, 500))) e;
  update public.event_connections set last_success_at = now() where id = c.id;
  return jsonb_build_object('events', v, 'nextCursor', p_after);
end $$;

-- Push an Webhook der Gegenseite: Ausstehende Events für eine Verbindung, danach Quittung
create or replace function public.integration_pending(p_connection uuid, p_limit int default 50)
returns jsonb language sql security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('seq', o.seq, 'envelope', o.envelope) order by o.seq), '[]'::jsonb)
  from public.event_connections c
  join lateral (select * from public.outbox_events o where o.company_id = c.company_id and o.seq > c.outbox_cursor
     and o.event_type in ('lead.created','lead.qualified','quote.requested')
     and (c.mode = 'test_adapter' or not o.test_data) order by o.seq limit p_limit) o on true
  where c.id = p_connection and c.outbound_url is not null and c.status = 'active';
$$;

create or replace function public.integration_ack(p_connection uuid, p_seq bigint, p_remote_cursor text, p_error text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.event_connections set outbox_cursor = greatest(outbox_cursor, coalesce(p_seq, outbox_cursor)),
    remote_cursor = coalesce(p_remote_cursor, remote_cursor),
    last_success_at = case when p_error is null then now() else last_success_at end, last_error = p_error
   where id = p_connection;
  if p_seq is not null then
    update public.outbox_events set delivered_at = coalesce(delivered_at, now()), attempts = attempts + 1
     where seq <= p_seq and delivered_at is null
       and company_id = (select company_id from public.event_connections where id = p_connection);
  end if;
end $$;

create or replace function public.integration_live_connections()
returns jsonb language sql security definer set search_path = '' as $$
  select coalesce(jsonb_agg(id), '[]'::jsonb) from public.event_connections
   where status = 'active' and mode = 'live' and (outbound_url is not null or remote_base_url is not null);
$$;

-- Admin: Verbindung anlegen. Gibt Secrets einmalig zurück; gespeichert wird nur Vault-Referenz bzw. Hash.
create or replace function public.create_event_connection(p_company uuid, p_label text, p_mode text,
  p_outbound_url text default null, p_remote_base_url text default null, p_remote_token text default null,
  p_outbound_secret text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_org uuid; v_user uuid := app.current_user_id(); v_id uuid := gen_random_uuid();
  v_in text := encode(extensions.gen_random_bytes(32), 'hex'); v_pull text := 'mso_' || encode(extensions.gen_random_bytes(24), 'hex');
  v_tok_name text;
begin
  select organization_id into v_org from public.companies where id = p_company;
  perform app.require(v_org is not null and app.has_company_permission(v_org, p_company, 'company.admin'), 'Keine Berechtigung');
  perform app.require(p_mode in ('test_adapter','live'), 'Ungültiger Modus');
  perform vault.create_secret(v_in, 'mso_conn_in_' || v_id::text, 'Webhook-Secret Verbindung ' || v_id::text);
  if coalesce(p_remote_token,'') <> '' then
    v_tok_name := 'mso_conn_remote_' || v_id::text;
    perform vault.create_secret(p_remote_token, v_tok_name, 'Bearer Gegenseite ' || v_id::text);
  end if;
  -- Eigenes Signatur-Secret der Gegenseite für ausgehende Webhooks; sonst wird das eigene Eingangs-Secret verwendet
  if coalesce(p_outbound_secret,'') <> '' then
    perform vault.create_secret(p_outbound_secret, 'mso_conn_out_' || v_id::text, 'Webhook-Secret Gegenseite ' || v_id::text);
  end if;
  insert into public.event_connections (id, organization_id, company_id, label, mode, inbound_secret_name, outbound_url,
    outbound_secret_name, remote_base_url, remote_token_name, pull_token_sha256, created_by)
  values (v_id, v_org, p_company, p_label, p_mode, 'mso_conn_in_' || v_id::text, nullif(p_outbound_url,''),
    case when coalesce(p_outbound_secret,'') <> '' then 'mso_conn_out_' || v_id::text else 'mso_conn_in_' || v_id::text end,
    nullif(rtrim(p_remote_base_url, '/'),''), v_tok_name,
    encode(extensions.digest(v_pull, 'sha256'), 'hex'), v_user);
  perform app.audit(v_org, p_company, 'user', v_user::text, 'integration.connection.create', 'event_connection', v_id::text,
    'success', jsonb_build_object('mode', p_mode, 'label', p_label));
  return jsonb_build_object('connection_id', v_id, 'webhook_secret', v_in, 'pull_token', v_pull);
end $$;

create or replace function public.set_event_connection_status(p_connection uuid, p_status text)
returns void language plpgsql security definer set search_path = '' as $$
declare c public.event_connections;
begin
  select * into c from public.event_connections where id = p_connection;
  perform app.require(c.id is not null and app.has_company_permission(c.organization_id, c.company_id, 'company.admin'), 'Keine Berechtigung');
  perform app.require(p_status in ('active','paused'), 'Ungültiger Status');
  update public.event_connections set status = p_status where id = c.id;
  perform app.audit(c.organization_id, c.company_id, 'user', app.current_user_id()::text, 'integration.connection.status',
    'event_connection', c.id::text, 'success', jsonb_build_object('status', p_status));
end $$;

-- Testadapter (klar gekennzeichnet): simuliert Antworten des Kaufmännischen OS mit testData=true.
-- Wirkt nur auf Testvorgänge (opportunities.test_data); echte Vorgänge erhalten nur einen Referenzeintrag.
create or replace function public.simulate_commercial_event(p_opportunity uuid, p_type text, p_amount_eur numeric default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare o public.opportunities; c public.event_connections; v_user uuid := app.current_user_id(); v_env jsonb; v_data jsonb;
  v_micros text := case when p_amount_eur is null then null else round(p_amount_eur * 1000000)::bigint::text end;
  v_ver bigint;
begin
  select * into o from public.opportunities where id = p_opportunity;
  perform app.require(o.id is not null and app.has_company_permission(o.organization_id, o.company_id, 'company.admin'), 'Keine Berechtigung');
  select * into c from public.event_connections where company_id = o.company_id and mode = 'test_adapter' and status = 'active'
   order by created_at limit 1;
  if c.id is null then
    insert into public.event_connections (organization_id, company_id, label, mode, created_by)
    values (o.organization_id, o.company_id, 'Testadapter Kaufmännisches OS', 'test_adapter', v_user) returning * into c;
  end if;
  v_data := case p_type
    when 'quote.created' then jsonb_build_object('quoteId', 'TEST-Q-' || left(o.id::text, 8), 'opportunityId', o.id,
      'netAmount', jsonb_build_object('amountMicros', coalesce(v_micros, '0'), 'currency', 'EUR'))
    when 'order.won' then jsonb_build_object('orderId', 'TEST-O-' || left(o.id::text, 8), 'opportunityId', o.id,
      'netAmount', jsonb_build_object('amountMicros', coalesce(v_micros, '0'), 'currency', 'EUR'))
    when 'order.lost' then jsonb_build_object('orderId', 'TEST-Q-' || left(o.id::text, 8), 'opportunityId', o.id, 'reason', 'Testfall')
    when 'invoice.issued' then jsonb_build_object('invoiceId', 'TEST-I-' || left(o.id::text, 8), 'orderId', 'TEST-O-' || left(o.id::text, 8),
      'netAmount', jsonb_build_object('amountMicros', coalesce(v_micros, '0'), 'currency', 'EUR'))
    when 'payment.received' then jsonb_build_object('paymentId', 'TEST-P-' || left(o.id::text, 8), 'invoiceId', 'TEST-I-' || left(o.id::text, 8),
      'amount', jsonb_build_object('amountMicros', coalesce(v_micros, '0'), 'currency', 'EUR'))
    when 'order.costs.updated' then jsonb_build_object('orderId', 'TEST-O-' || left(o.id::text, 8),
      'directCosts', jsonb_build_object('amountMicros', coalesce(v_micros, '0'), 'currency', 'EUR'), 'complete', true)
    else null end;
  perform app.require(v_data is not null, 'Unbekannter Ereignistyp');
  select coalesce(max(aggregate_version), 0) + 1 into v_ver from public.inbox_events
   where connection_id = c.id and aggregate_id = coalesce(v_data->>'quoteId', v_data->>'orderId', v_data->>'invoiceId', v_data->>'paymentId');
  v_env := jsonb_build_object('id', gen_random_uuid(), 'schemaVersion', '1.0', 'type', p_type, 'source', 'test-adapter-commercial-os',
    'organizationId', o.organization_id, 'companyId', o.company_id,
    'aggregateId', coalesce(v_data->>'quoteId', v_data->>'orderId', v_data->>'invoiceId', v_data->>'paymentId'),
    'aggregateVersion', v_ver, 'occurredAt', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    'correlationId', gen_random_uuid(), 'testData', true, 'data', v_data);
  return app.apply_inbound_event(c, v_env, 'test_adapter') || jsonb_build_object('event', v_env);
end $$;

-- Testvorgang anlegen (für Testadapter); klar als Testdaten markiert
create or replace function public.create_test_opportunity(p_company uuid, p_title text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_org uuid; v_id uuid; v_user uuid := app.current_user_id();
begin
  select organization_id into v_org from public.companies where id = p_company;
  perform app.require(v_org is not null and app.has_company_permission(v_org, p_company, 'company.admin'), 'Keine Berechtigung');
  insert into public.opportunities (organization_id, company_id, title, stage, test_data, created_by)
  values (v_org, p_company, '[TEST] ' || coalesce(p_title, 'Testvorgang'), 'qualified', true, v_user) returning id into v_id;
  return v_id;
end $$;

revoke all on function public.request_quote(uuid,text), public.integration_connection(uuid), public.integration_ingest(uuid,jsonb,text),
  public.integration_pull(text,bigint,int), public.integration_pending(uuid,int), public.integration_ack(uuid,bigint,text,text),
  public.integration_live_connections(), public.create_event_connection(uuid,text,text,text,text,text,text),
  public.set_event_connection_status(uuid,text), public.simulate_commercial_event(uuid,text,numeric),
  public.create_test_opportunity(uuid,text) from public, anon, authenticated;
grant execute on function public.request_quote(uuid,text), public.create_event_connection(uuid,text,text,text,text,text,text),
  public.set_event_connection_status(uuid,text), public.simulate_commercial_event(uuid,text,numeric),
  public.create_test_opportunity(uuid,text) to authenticated;
grant execute on function public.integration_connection(uuid), public.integration_ingest(uuid,jsonb,text),
  public.integration_pull(text,bigint,int), public.integration_pending(uuid,int), public.integration_ack(uuid,bigint,text,text),
  public.integration_live_connections() to service_role;
