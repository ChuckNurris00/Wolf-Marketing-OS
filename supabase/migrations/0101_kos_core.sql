-- 0101 Kaufmaennisches OS (KOS) – Kern: Rechte, Einstellungen, Stammdaten, Belege, Freigaben, Ereignisse
-- Eigenstaendiges Produkt (KOS-030) im selben Supabase-Projekt: nutzt den gemeinsamen Plattformkern
-- (Auth, Organisationen, Firmen, Mitgliedschaften, Rollen, Audit) und besitzt eigene Tabellen mit Praefix kos_.
-- Mandantentrennung: zusammengesetzte FKs (organization_id, company_id, id) + RLS je Firma (KOS-002, KOS-005).
-- Keine erfundenen Firmen-, Steuer- oder Rechtsdaten: alles, was rechtlich relevant ist, bleibt leer bis gepflegt.

-- ---------------------------------------------------------------- Rechte und Rollen
insert into public.permissions (code, description) values
  ('kos.read',    'Kaufmaennisches OS lesen'),
  ('kos.write',   'Kunden, Leistungen, Kalkulationen, Angebote, Auftraege und Leistungsnachweise bearbeiten'),
  ('kos.approve', 'Kaufmaennische Freigaben entscheiden (Angebote, Rechnungen, Leistungsabnahmen)'),
  ('kos.finance', 'Rechnungen erstellen, Zahlungen erfassen, Stornos anlegen'),
  ('kos.admin',   'KOS-Einstellungen, Steuersaetze, Nummernkreise, API-Schluessel, Uebersteuerung')
on conflict (code) do nothing;

insert into public.roles (code, label) values
  ('operations', 'Auftragsabwicklung'),
  ('accounting', 'Buchhaltung')
on conflict (code) do nothing;

insert into public.role_permissions (role_id, permission_id)
select r.id, p.id from public.roles r, public.permissions p
where p.code like 'kos.%' and (
     r.code in ('owner','admin')
  or (r.code = 'reviewer'   and p.code in ('kos.read','kos.approve'))
  or (r.code = 'viewer'     and p.code in ('kos.read'))
  or (r.code = 'sales_agent' and p.code in ('kos.read'))
  or (r.code = 'marketing_manager' and p.code in ('kos.read'))
  or (r.code = 'operations' and p.code in ('kos.read','kos.write'))
  or (r.code = 'accounting' and p.code in ('kos.read','kos.finance')))
on conflict do nothing;

-- Der letzte aktive Owner einer Firma kann nicht entfernt werden (KOS-006: nie handlungsunfaehig)
create or replace function app.guard_last_owner() returns trigger
language plpgsql set search_path = '' as $$
declare v_owner uuid;
begin
  select id into v_owner from public.roles where code = 'owner';
  if old.role_id = v_owner and old.status = 'active'
     and (tg_op = 'DELETE' or new.status <> 'active' or new.role_id <> v_owner) then
    if not exists (select 1 from public.company_memberships cm
                   where cm.company_id = old.company_id and cm.id <> old.id
                     and cm.role_id = v_owner and cm.status = 'active') then
      raise exception 'Der letzte aktive Inhaber einer Firma kann nicht entfernt werden' using errcode = '42501';
    end if;
  end if;
  return coalesce(new, old);
end $$;
drop trigger if exists company_memberships_last_owner on public.company_memberships;
create trigger company_memberships_last_owner before update or delete on public.company_memberships
  for each row execute function app.guard_last_owner();

-- ---------------------------------------------------------------- Einstellungen je Firma
create table public.kos_company_settings (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  company_id uuid not null,
  -- Pflichtangaben fuer Belege: bewusst leer bis vom Unternehmen gepflegt
  legal_name text,
  street text,
  postal_code text,
  city text,
  country text,
  tax_number text,
  vat_id text,
  email text,
  phone text,
  website text,
  bank_name text,
  iban text,
  bic text,
  register_info text,
  managing_directors text,
  document_footer text,
  payment_terms_days integer check (payment_terms_days is null or payment_terms_days between 0 and 365),
  quote_validity_days integer check (quote_validity_days is null or quote_validity_days between 1 and 365),
  four_eyes boolean not null default false,
  industry_modules text[] not null default '{}',
  -- KOS-011: anfangs immer Human Approval. Automatische Freigabe ist im MVP gesperrt.
  autonomy jsonb not null default '{"quote":"human","invoice":"human","service_record":"human","payment":"human"}'::jsonb,
  master_data_confirmed_by uuid references public.users(id),
  master_data_confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  row_version bigint not null default 1,
  unique (company_id),
  unique (organization_id, company_id, id),
  foreign key (organization_id, company_id) references public.companies(organization_id, id)
);

create or replace function app.kos_guard_autonomy() returns trigger
language plpgsql set search_path = '' as $$
declare k text; v text;
begin
  for k, v in select key, value #>> '{}' from jsonb_each(new.autonomy) loop
    if v <> 'human' then
      raise exception 'Automatische Entscheidung für "%" ist noch nicht freigeschaltet (KOS-011: zunächst Human Approval)', k
        using errcode = '42501';
    end if;
  end loop;
  return new;
end $$;
create trigger kos_company_settings_autonomy before insert or update on public.kos_company_settings
  for each row execute function app.kos_guard_autonomy();

create table public.kos_number_ranges (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  company_id uuid not null,
  doc_type text not null check (doc_type in ('quote','order','invoice','credit_note','customer')),
  prefix text not null check (char_length(prefix) between 1 and 12),
  next_value bigint not null default 1 check (next_value >= 1),
  padding integer not null default 5 check (padding between 1 and 10),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  row_version bigint not null default 1,
  unique (company_id, doc_type),
  foreign key (organization_id, company_id) references public.companies(organization_id, id)
);

create table public.kos_tax_rates (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  company_id uuid not null,
  label text not null check (char_length(label) between 1 and 80),
  rate_percent numeric(5,2) not null check (rate_percent >= 0 and rate_percent <= 100),
  invoice_note text,
  active boolean not null default true,
  created_by uuid references public.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  row_version bigint not null default 1,
  unique (organization_id, company_id, id),
  foreign key (organization_id, company_id) references public.companies(organization_id, id)
);

-- ---------------------------------------------------------------- Stammdaten (KOS-007)
create table public.kos_customers (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  company_id uuid not null,
  customer_no text,
  kind text not null default 'business' check (kind in ('business','private','public')),
  name text not null check (char_length(name) between 1 and 200),
  contact_person text,
  email text,
  phone text,
  street text,
  postal_code text,
  city text,
  country text,
  vat_id text,
  notes text,
  custom jsonb not null default '{}'::jsonb,
  source text not null default 'manual' check (source in ('manual','mso','import','api')),
  external_ref text,
  status text not null default 'active' check (status in ('active','archived')),
  created_by uuid references public.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  row_version bigint not null default 1,
  unique (organization_id, company_id, id),
  unique (company_id, customer_no),
  unique (company_id, source, external_ref),
  foreign key (organization_id, company_id) references public.companies(organization_id, id)
);
create index kos_customers_scope_idx on public.kos_customers (company_id, status, name);

create table public.kos_items (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  company_id uuid not null,
  sku text,
  name text not null check (char_length(name) between 1 and 200),
  description text,
  kind text not null default 'service' check (kind in ('service','product','rental','material','labor','subscription','other')),
  unit text not null default 'Stk' check (char_length(unit) between 1 and 20),
  cost_cents bigint check (cost_cents is null or cost_cents >= 0),
  price_cents bigint check (price_cents is null or price_cents >= 0),
  min_price_cents bigint check (min_price_cents is null or min_price_cents >= 0),
  default_tax_rate_id uuid,
  custom jsonb not null default '{}'::jsonb,
  active boolean not null default true,
  created_by uuid references public.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  row_version bigint not null default 1,
  unique (organization_id, company_id, id),
  unique (company_id, sku),
  foreign key (organization_id, company_id) references public.companies(organization_id, id),
  foreign key (organization_id, company_id, default_tax_rate_id) references public.kos_tax_rates(organization_id, company_id, id)
);

-- ---------------------------------------------------------------- Kalkulation (KOS-009)
create table public.kos_calculations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  company_id uuid not null,
  customer_id uuid,
  title text not null check (char_length(title) between 1 and 200),
  status text not null default 'draft' check (status in ('draft','final','archived')),
  overhead_pct numeric(7,3) not null default 0 check (overhead_pct >= 0 and overhead_pct <= 1000),
  risk_pct numeric(7,3) not null default 0 check (risk_pct >= 0 and risk_pct <= 1000),
  margin_pct numeric(7,3) not null default 0 check (margin_pct >= -100 and margin_pct <= 1000),
  notes text,
  assumptions text,
  source_ref text,
  created_by uuid references public.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  row_version bigint not null default 1,
  unique (organization_id, company_id, id),
  foreign key (organization_id, company_id) references public.companies(organization_id, id),
  foreign key (organization_id, company_id, customer_id) references public.kos_customers(organization_id, company_id, id)
);

create table public.kos_calc_lines (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  company_id uuid not null,
  calculation_id uuid not null,
  position integer not null default 0,
  item_id uuid,
  description text not null check (char_length(description) between 1 and 500),
  quantity numeric(14,3) not null check (quantity > 0),
  unit text not null default 'Stk',
  unit_cost_cents bigint not null default 0 check (unit_cost_cents >= 0),
  unit_price_cents bigint check (unit_price_cents is null or unit_price_cents >= 0),
  tax_rate_id uuid,
  cost_source text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  row_version bigint not null default 1,
  unique (organization_id, company_id, id),
  foreign key (organization_id, company_id, calculation_id) references public.kos_calculations(organization_id, company_id, id) on delete cascade,
  foreign key (organization_id, company_id, item_id) references public.kos_items(organization_id, company_id, id),
  foreign key (organization_id, company_id, tax_rate_id) references public.kos_tax_rates(organization_id, company_id, id)
);

-- ---------------------------------------------------------------- Belege: Angebot, Auftrag, Rechnung
create table public.kos_quotes (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  company_id uuid not null,
  number text,
  version integer not null default 1,
  previous_quote_id uuid,
  customer_id uuid not null,
  calculation_id uuid,
  title text not null check (char_length(title) between 1 and 200),
  intro_text text,
  closing_text text,
  valid_until date,
  discount_pct numeric(6,3) not null default 0 check (discount_pct >= 0 and discount_pct < 100),
  status text not null default 'draft' check (status in
    ('draft','pending_approval','approved','sent','accepted','declined','expired','cancelled','superseded')),
  net_cents bigint,
  tax_cents bigint,
  gross_cents bigint,
  content_digest char(64),
  approval_id uuid,
  sent_at timestamptz,
  decided_at timestamptz,
  customer_signer text,
  decision_note text,
  source_ref text,
  created_by uuid references public.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  row_version bigint not null default 1,
  unique (organization_id, company_id, id),
  unique (company_id, number, version),
  foreign key (organization_id, company_id) references public.companies(organization_id, id),
  foreign key (organization_id, company_id, customer_id) references public.kos_customers(organization_id, company_id, id),
  foreign key (organization_id, company_id, calculation_id) references public.kos_calculations(organization_id, company_id, id),
  foreign key (organization_id, company_id, previous_quote_id) references public.kos_quotes(organization_id, company_id, id)
);
create index kos_quotes_scope_idx on public.kos_quotes (company_id, status, created_at desc);

create table public.kos_orders (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  company_id uuid not null,
  number text not null,
  customer_id uuid not null,
  quote_id uuid,
  title text not null check (char_length(title) between 1 and 200),
  description text,
  discount_pct numeric(6,3) not null default 0 check (discount_pct >= 0 and discount_pct < 100),
  status text not null default 'open' check (status in ('open','in_progress','completed','invoiced','cancelled')),
  planned_start date,
  planned_end date,
  responsible text,
  location text,
  completed_at timestamptz,
  status_reason text,
  created_by uuid references public.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  row_version bigint not null default 1,
  unique (organization_id, company_id, id),
  unique (company_id, number),
  unique (quote_id),
  foreign key (organization_id, company_id) references public.companies(organization_id, id),
  foreign key (organization_id, company_id, customer_id) references public.kos_customers(organization_id, company_id, id),
  foreign key (organization_id, company_id, quote_id) references public.kos_quotes(organization_id, company_id, id)
);
create index kos_orders_scope_idx on public.kos_orders (company_id, status, created_at desc);

create table public.kos_invoices (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  company_id uuid not null,
  number text,
  kind text not null default 'invoice' check (kind in ('invoice','partial','final','credit_note')),
  customer_id uuid not null,
  order_id uuid,
  cancels_invoice_id uuid,
  title text not null check (char_length(title) between 1 and 200),
  intro_text text,
  closing_text text,
  discount_pct numeric(6,3) not null default 0 check (discount_pct >= 0 and discount_pct < 100),
  service_date date,
  service_period_from date,
  service_period_to date,
  issue_date date,
  due_date date,
  status text not null default 'draft' check (status in
    ('draft','pending_approval','issued','partially_paid','paid','cancelled')),
  net_cents bigint,
  tax_cents bigint,
  gross_cents bigint,
  paid_cents bigint not null default 0,
  content_digest char(64),
  approval_id uuid,
  issued_at timestamptz,
  issuer_snapshot jsonb,
  customer_snapshot jsonb,
  cancel_reason text,
  created_by uuid references public.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  row_version bigint not null default 1,
  unique (organization_id, company_id, id),
  unique (company_id, number),
  foreign key (organization_id, company_id) references public.companies(organization_id, id),
  foreign key (organization_id, company_id, customer_id) references public.kos_customers(organization_id, company_id, id),
  foreign key (organization_id, company_id, order_id) references public.kos_orders(organization_id, company_id, id),
  foreign key (organization_id, company_id, cancels_invoice_id) references public.kos_invoices(organization_id, company_id, id)
);
create index kos_invoices_scope_idx on public.kos_invoices (company_id, status, created_at desc);
-- Doppelabrechnung verhindern: hoechstens eine nicht stornierte Schlussrechnung je Auftrag
create unique index kos_invoices_one_final_per_order on public.kos_invoices (order_id)
  where kind = 'final' and status <> 'cancelled';
-- Hoechstens eine Stornorechnung je Rechnung
create unique index kos_invoices_one_storno on public.kos_invoices (cancels_invoice_id)
  where cancels_invoice_id is not null;

-- Gemeinsame Positionstabelle fuer Angebot, Auftrag und Rechnung (genau ein Elternbeleg)
create table public.kos_lines (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  company_id uuid not null,
  quote_id uuid,
  order_id uuid,
  invoice_id uuid,
  position integer not null default 0,
  item_id uuid,
  description text not null check (char_length(description) between 1 and 1000),
  quantity numeric(14,3) not null check (quantity <> 0),
  unit text not null default 'Stk' check (char_length(unit) between 1 and 20),
  unit_price_cents bigint not null default 0,
  unit_cost_cents bigint,
  tax_rate_id uuid,
  tax_rate_percent numeric(5,2),
  tax_note text,
  period_from date,
  period_to date,
  source_line_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  row_version bigint not null default 1,
  check (num_nonnulls(quote_id, order_id, invoice_id) = 1),
  check (period_to is null or period_from is null or period_to >= period_from),
  unique (organization_id, company_id, id),
  foreign key (organization_id, company_id, quote_id) references public.kos_quotes(organization_id, company_id, id) on delete cascade,
  foreign key (organization_id, company_id, order_id) references public.kos_orders(organization_id, company_id, id) on delete cascade,
  foreign key (organization_id, company_id, invoice_id) references public.kos_invoices(organization_id, company_id, id) on delete cascade,
  foreign key (organization_id, company_id, item_id) references public.kos_items(organization_id, company_id, id),
  foreign key (organization_id, company_id, tax_rate_id) references public.kos_tax_rates(organization_id, company_id, id)
);
create index kos_lines_quote_idx on public.kos_lines (quote_id, position);
create index kos_lines_order_idx on public.kos_lines (order_id, position);
create index kos_lines_invoice_idx on public.kos_lines (invoice_id, position);

-- ---------------------------------------------------------------- Leistungsnachweis (KOS-016)
create table public.kos_service_records (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  company_id uuid not null,
  order_id uuid not null,
  performed_on date not null,
  performed_by text,
  hours numeric(8,2) check (hours is null or hours >= 0),
  description text not null check (char_length(description) between 1 and 4000),
  checklist jsonb not null default '[]'::jsonb,
  customer_signoff_name text,
  customer_signoff_at timestamptz,
  status text not null default 'draft' check (status in ('draft','submitted','accepted','rejected')),
  decision_comment text,
  decided_by uuid references public.users(id),
  decided_at timestamptz,
  created_by uuid references public.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  row_version bigint not null default 1,
  unique (organization_id, company_id, id),
  foreign key (organization_id, company_id, order_id) references public.kos_orders(organization_id, company_id, id)
);
create index kos_service_records_order_idx on public.kos_service_records (order_id, performed_on);

-- ---------------------------------------------------------------- Zahlungen (Eingang, manuell erfasst)
create table public.kos_payments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  company_id uuid not null,
  invoice_id uuid not null,
  amount_cents bigint not null check (amount_cents > 0),
  received_on date not null,
  method text,
  reference text,
  created_by uuid references public.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  row_version bigint not null default 1,
  unique (organization_id, company_id, id),
  foreign key (organization_id, company_id, invoice_id) references public.kos_invoices(organization_id, company_id, id)
);

-- ---------------------------------------------------------------- Freigaben (KOS-011)
create table public.kos_approvals (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  company_id uuid not null,
  subject_type text not null check (subject_type in ('quote','invoice')),
  subject_id uuid not null,
  action text not null check (action in ('quote.issue','invoice.issue')),
  digest char(64) not null,
  summary jsonb not null default '{}'::jsonb,
  risk_flags text[] not null default '{}',
  state text not null default 'pending' check (state in ('pending','approved','rejected','withdrawn')),
  requester_id uuid references public.users(id),
  decided_by uuid references public.users(id),
  decided_at timestamptz,
  decision_comment text,
  self_approved boolean not null default false,
  override boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  row_version bigint not null default 1,
  unique (organization_id, company_id, id),
  foreign key (organization_id, company_id) references public.companies(organization_id, id)
);
create index kos_approvals_scope_idx on public.kos_approvals (company_id, state, created_at desc);
create unique index kos_approvals_one_pending on public.kos_approvals (subject_type, subject_id) where state = 'pending';

-- ---------------------------------------------------------------- Ereignisse und API (KOS-030)
create table public.kos_events (
  seq bigserial primary key,
  id uuid not null default gen_random_uuid() unique,
  organization_id uuid not null,
  company_id uuid not null,
  event_type text not null,
  subject_type text not null,
  subject_id uuid not null,
  payload jsonb not null default '{}'::jsonb,
  occurred_at timestamptz not null default now(),
  foreign key (organization_id, company_id) references public.companies(organization_id, id)
);
create index kos_events_company_idx on public.kos_events (company_id, seq);
create trigger kos_events_immutable before update or delete on public.kos_events
  for each row execute function app.forbid_mutation();

create table public.kos_api_keys (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  company_id uuid not null,
  label text not null check (char_length(label) between 1 and 80),
  key_prefix text not null,
  key_sha256 char(64) not null unique,
  scopes text[] not null default '{intake,events.read,status.read}',
  revoked_at timestamptz,
  last_used_at timestamptz,
  created_by uuid references public.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  row_version bigint not null default 1,
  unique (organization_id, company_id, id),
  foreign key (organization_id, company_id) references public.companies(organization_id, id)
);

-- ---------------------------------------------------------------- Pflege-Trigger
do $$
declare t text;
begin
  foreach t in array array['kos_company_settings','kos_number_ranges','kos_tax_rates','kos_customers','kos_items',
    'kos_calculations','kos_calc_lines','kos_quotes','kos_orders','kos_invoices','kos_lines','kos_service_records',
    'kos_payments','kos_approvals','kos_api_keys']
  loop
    execute format('create trigger %I_touch before update on public.%I for each row execute function app.touch_row()', t, t);
  end loop;
end $$;

-- created_by automatisch aus dem angemeldeten Nutzer
create or replace function app.kos_set_creator() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.created_by is null then new.created_by := app.current_user_id(); end if;
  return new;
end $$;
do $$
declare t text;
begin
  foreach t in array array['kos_tax_rates','kos_customers','kos_items','kos_calculations','kos_quotes','kos_orders',
    'kos_invoices','kos_service_records','kos_payments','kos_api_keys']
  loop
    execute format('create trigger %I_creator before insert on public.%I for each row execute function app.kos_set_creator()', t, t);
  end loop;
end $$;

-- Positionen: Steuersatz-Snapshot setzen und nur in bearbeitbaren Belegen erlauben
create or replace function app.kos_guard_lines() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r public.kos_lines; v_status text; v_rate numeric;
begin
  r := coalesce(new, old);
  if r.quote_id is not null then
    select status into v_status from public.kos_quotes where id = r.quote_id;
    if v_status is distinct from 'draft' and current_setting('kos.bypass_lock', true) is distinct from 'on' then
      raise exception 'Angebot ist nicht im Entwurf (Status %): Positionen sind gesperrt', v_status using errcode = '42501';
    end if;
  elsif r.order_id is not null then
    select status into v_status from public.kos_orders where id = r.order_id;
    if v_status not in ('open','in_progress') and current_setting('kos.bypass_lock', true) is distinct from 'on' then
      raise exception 'Auftrag ist abgeschlossen (Status %): Positionen sind gesperrt', v_status using errcode = '42501';
    end if;
  else
    select status into v_status from public.kos_invoices where id = r.invoice_id;
    if v_status is distinct from 'draft' and current_setting('kos.bypass_lock', true) is distinct from 'on' then
      raise exception 'Rechnung ist nicht im Entwurf (Status %): Positionen sind unveränderlich', v_status using errcode = '42501';
    end if;
  end if;
  if tg_op = 'DELETE' then return old; end if;
  if new.tax_rate_id is not null then
    select rate_percent into v_rate from public.kos_tax_rates where id = new.tax_rate_id;
    new.tax_rate_percent := v_rate;
  else
    new.tax_rate_percent := null;
  end if;
  return new;
end $$;
create trigger kos_lines_guard before insert or update or delete on public.kos_lines
  for each row execute function app.kos_guard_lines();

-- Belegkoepfe: nach Entwurf nur noch Statusfelder ueber Funktionen aenderbar
create or replace function app.kos_guard_doc_header() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_setting('kos.bypass_lock', true) = 'on' then return new; end if;
  if old.status <> 'draft' then
    raise exception 'Beleg ist nicht im Entwurf (Status %): Änderungen nur über Statusaktionen', old.status
      using errcode = '42501';
  end if;
  if new.status is distinct from old.status or new.number is distinct from old.number then
    raise exception 'Status und Nummer werden nur über Statusaktionen geändert' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger kos_quotes_guard before update on public.kos_quotes
  for each row execute function app.kos_guard_doc_header();
create trigger kos_invoices_guard before update on public.kos_invoices
  for each row execute function app.kos_guard_doc_header();

create or replace function app.kos_guard_order_header() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_setting('kos.bypass_lock', true) = 'on' then return new; end if;
  if new.status is distinct from old.status or new.number is distinct from old.number
     or new.quote_id is distinct from old.quote_id or new.customer_id is distinct from old.customer_id then
    raise exception 'Status, Nummer, Kunde und Angebot werden nur über Statusaktionen geändert' using errcode = '42501';
  end if;
  if old.status in ('completed','invoiced','cancelled') then
    raise exception 'Auftrag ist abgeschlossen (Status %)', old.status using errcode = '42501';
  end if;
  return new;
end $$;
create trigger kos_orders_guard before update on public.kos_orders
  for each row execute function app.kos_guard_order_header();

create or replace function app.kos_guard_service_record() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_setting('kos.bypass_lock', true) = 'on' then return coalesce(new, old); end if;
  if tg_op = 'DELETE' then
    if old.status <> 'draft' then raise exception 'Nur Entwürfe können gelöscht werden' using errcode = '42501'; end if;
    return old;
  end if;
  if old.status <> 'draft' or new.status is distinct from old.status then
    raise exception 'Leistungsnachweis ist eingereicht oder entschieden: Änderungen nur über Statusaktionen' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger kos_service_records_guard before update or delete on public.kos_service_records
  for each row execute function app.kos_guard_service_record();

-- Zahlungen sind unveraenderlich (Korrektur ueber Gegenbuchung/Storno)
create trigger kos_payments_immutable before update or delete on public.kos_payments
  for each row execute function app.forbid_mutation();

-- ---------------------------------------------------------------- RLS
do $$
declare t text;
begin
  foreach t in array array['kos_company_settings','kos_number_ranges','kos_tax_rates','kos_customers','kos_items',
    'kos_calculations','kos_calc_lines','kos_quotes','kos_orders','kos_invoices','kos_lines','kos_service_records',
    'kos_payments','kos_approvals','kos_events','kos_api_keys']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('create policy %I on public.%I for select to authenticated using (app.has_company_permission(organization_id, company_id, %L))',
      t || '_read', t, 'kos.read');
  end loop;
end $$;

-- Lesen API-Schluessel nur Admin
drop policy kos_api_keys_read on public.kos_api_keys;
create policy kos_api_keys_read on public.kos_api_keys for select to authenticated
  using (app.has_company_permission(organization_id, company_id, 'kos.admin'));

-- Schreibrechte (Statuswechsel ausschliesslich ueber RPCs)
create policy kos_settings_ins on public.kos_company_settings for insert to authenticated
  with check (app.has_company_permission(organization_id, company_id, 'kos.admin'));
create policy kos_settings_upd on public.kos_company_settings for update to authenticated
  using (app.has_company_permission(organization_id, company_id, 'kos.admin'))
  with check (app.has_company_permission(organization_id, company_id, 'kos.admin'));
create policy kos_ranges_upd on public.kos_number_ranges for update to authenticated
  using (app.has_company_permission(organization_id, company_id, 'kos.admin'))
  with check (app.has_company_permission(organization_id, company_id, 'kos.admin'));
create policy kos_ranges_ins on public.kos_number_ranges for insert to authenticated
  with check (app.has_company_permission(organization_id, company_id, 'kos.admin'));
create policy kos_tax_ins on public.kos_tax_rates for insert to authenticated
  with check (app.has_company_permission(organization_id, company_id, 'kos.admin'));
create policy kos_tax_upd on public.kos_tax_rates for update to authenticated
  using (app.has_company_permission(organization_id, company_id, 'kos.admin'))
  with check (app.has_company_permission(organization_id, company_id, 'kos.admin'));

do $$
declare t text;
begin
  foreach t in array array['kos_customers','kos_items','kos_calculations','kos_calc_lines','kos_quotes','kos_orders','kos_service_records']
  loop
    execute format('create policy %I on public.%I for insert to authenticated with check (app.has_company_permission(organization_id, company_id, %L))', t || '_ins', t, 'kos.write');
    execute format('create policy %I on public.%I for update to authenticated using (app.has_company_permission(organization_id, company_id, %L)) with check (app.has_company_permission(organization_id, company_id, %L))', t || '_upd', t, 'kos.write', 'kos.write');
  end loop;
end $$;
create policy kos_calc_lines_del on public.kos_calc_lines for delete to authenticated
  using (app.has_company_permission(organization_id, company_id, 'kos.write'));
create policy kos_service_records_del on public.kos_service_records for delete to authenticated
  using (app.has_company_permission(organization_id, company_id, 'kos.write'));

create policy kos_invoices_ins on public.kos_invoices for insert to authenticated
  with check (app.has_company_permission(organization_id, company_id, 'kos.finance'));
create policy kos_invoices_upd on public.kos_invoices for update to authenticated
  using (app.has_company_permission(organization_id, company_id, 'kos.finance'))
  with check (app.has_company_permission(organization_id, company_id, 'kos.finance'));

-- Positionen: Angebot/Auftrag mit kos.write, Rechnung mit kos.finance
create policy kos_lines_ins on public.kos_lines for insert to authenticated
  with check (app.has_company_permission(organization_id, company_id, case when invoice_id is null then 'kos.write' else 'kos.finance' end));
create policy kos_lines_upd on public.kos_lines for update to authenticated
  using (app.has_company_permission(organization_id, company_id, case when invoice_id is null then 'kos.write' else 'kos.finance' end))
  with check (app.has_company_permission(organization_id, company_id, case when invoice_id is null then 'kos.write' else 'kos.finance' end));
create policy kos_lines_del on public.kos_lines for delete to authenticated
  using (app.has_company_permission(organization_id, company_id, case when invoice_id is null then 'kos.write' else 'kos.finance' end));

grant select on public.kos_company_settings, public.kos_number_ranges, public.kos_tax_rates, public.kos_customers,
  public.kos_items, public.kos_calculations, public.kos_calc_lines, public.kos_quotes, public.kos_orders,
  public.kos_invoices, public.kos_lines, public.kos_service_records, public.kos_payments, public.kos_approvals,
  public.kos_events, public.kos_api_keys to authenticated;

grant insert (organization_id, company_id, legal_name, street, postal_code, city, country, tax_number, vat_id, email, phone,
  website, bank_name, iban, bic, register_info, managing_directors, document_footer, payment_terms_days,
  quote_validity_days, four_eyes, industry_modules),
  update (legal_name, street, postal_code, city, country, tax_number, vat_id, email, phone,
  website, bank_name, iban, bic, register_info, managing_directors, document_footer, payment_terms_days,
  quote_validity_days, four_eyes, industry_modules) on public.kos_company_settings to authenticated;
grant insert (organization_id, company_id, doc_type, prefix, next_value, padding), update (prefix, padding)
  on public.kos_number_ranges to authenticated;
grant insert (organization_id, company_id, label, rate_percent, invoice_note, active), update (label, invoice_note, active)
  on public.kos_tax_rates to authenticated;
grant insert (organization_id, company_id, customer_no, kind, name, contact_person, email, phone, street, postal_code, city,
  country, vat_id, notes, custom),
  update (customer_no, kind, name, contact_person, email, phone, street, postal_code, city, country, vat_id, notes, custom, status)
  on public.kos_customers to authenticated;
grant insert (organization_id, company_id, sku, name, description, kind, unit, cost_cents, price_cents, min_price_cents,
  default_tax_rate_id, custom, active),
  update (sku, name, description, kind, unit, cost_cents, price_cents, min_price_cents, default_tax_rate_id, custom, active)
  on public.kos_items to authenticated;
grant insert (organization_id, company_id, customer_id, title, overhead_pct, risk_pct, margin_pct, notes, assumptions),
  update (customer_id, title, overhead_pct, risk_pct, margin_pct, notes, assumptions, status) on public.kos_calculations to authenticated;
grant insert (organization_id, company_id, calculation_id, position, item_id, description, quantity, unit, unit_cost_cents,
  unit_price_cents, tax_rate_id, cost_source),
  update (position, item_id, description, quantity, unit, unit_cost_cents, unit_price_cents, tax_rate_id, cost_source),
  delete on public.kos_calc_lines to authenticated;
grant insert (organization_id, company_id, customer_id, calculation_id, title, intro_text, closing_text, valid_until, discount_pct),
  update (customer_id, title, intro_text, closing_text, valid_until, discount_pct) on public.kos_quotes to authenticated;
grant update (title, description, planned_start, planned_end, responsible, location) on public.kos_orders to authenticated;
grant insert (organization_id, company_id, customer_id, order_id, kind, title, intro_text, closing_text, discount_pct,
  service_date, service_period_from, service_period_to, due_date),
  update (customer_id, title, intro_text, closing_text, discount_pct, service_date, service_period_from, service_period_to, due_date)
  on public.kos_invoices to authenticated;
grant insert (organization_id, company_id, quote_id, order_id, invoice_id, position, item_id, description, quantity, unit,
  unit_price_cents, unit_cost_cents, tax_rate_id, tax_note, period_from, period_to),
  update (position, item_id, description, quantity, unit, unit_price_cents, unit_cost_cents, tax_rate_id, tax_note, period_from, period_to),
  delete on public.kos_lines to authenticated;
grant insert (organization_id, company_id, order_id, performed_on, performed_by, hours, description, checklist),
  update (performed_on, performed_by, hours, description, checklist), delete on public.kos_service_records to authenticated;
