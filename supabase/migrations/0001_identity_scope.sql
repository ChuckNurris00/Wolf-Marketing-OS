-- 0001 Identity, Organisationen, Firmen, Rollen, Mitgliedschaften (DEV-201)
-- Konventionen gemaess DATABASE_SCHEMA.md: UUID, timestamptz, row_version,
-- zusammengesetzte Firmen-FKs (organization_id, company_id, id), RLS ueberall.

create extension if not exists pgcrypto with schema extensions;

create schema if not exists app;
revoke all on schema app from public, anon, authenticated;
grant usage on schema app to authenticated, anon, service_role;

-- updated_at / row_version Pflege
create or replace function app.touch_row() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  new.row_version := coalesce(old.row_version, 0) + 1;
  return new;
end $$;

-- Unveraenderliche Tabellen
create or replace function app.forbid_mutation() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception 'Tabelle % ist unveraenderlich (INSERT-only)', tg_table_name
    using errcode = '42501';
end $$;

-- ---------------------------------------------------------------- Kataloge
create table public.roles (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  label text not null,
  system_role boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  row_version bigint not null default 1
);

create table public.permissions (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  description text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  row_version bigint not null default 1
);

create table public.role_permissions (
  id uuid primary key default gen_random_uuid(),
  role_id uuid not null references public.roles(id),
  permission_id uuid not null references public.permissions(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  row_version bigint not null default 1,
  unique (role_id, permission_id)
);

-- ---------------------------------------------------------------- Identitaet
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  legal_name text not null,
  status text not null default 'active' check (status in ('active','suspended','closing')),
  billing_currency char(3) not null default 'EUR',
  controller_reference text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  row_version bigint not null default 1
);

create table public.users (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid not null unique references auth.users(id) on delete restrict,
  display_name text not null,
  locale text not null default 'de-DE',
  disabled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  row_version bigint not null default 1
);

create table public.organization_memberships (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  user_id uuid not null references public.users(id),
  role_id uuid not null references public.roles(id),
  status text not null default 'active' check (status in ('invited','active','suspended','revoked')),
  invited_by uuid references public.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  row_version bigint not null default 1,
  unique (organization_id, user_id)
);

create table public.companies (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  name text not null,
  legal_controller text not null,
  timezone text not null default 'Europe/Berlin',
  base_currency char(3) not null default 'EUR',
  status text not null default 'active' check (status in ('active','paused','archived')),
  industry_code text,
  slug text not null unique check (slug ~ '^[a-z0-9-]{2,60}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  row_version bigint not null default 1,
  unique (organization_id, id)
);

create table public.company_memberships (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  company_id uuid not null,
  user_id uuid not null references public.users(id),
  role_id uuid not null references public.roles(id),
  status text not null default 'active' check (status in ('active','suspended','revoked')),
  valid_until timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  row_version bigint not null default 1,
  unique (organization_id, company_id, user_id),
  unique (organization_id, company_id, id),
  foreign key (organization_id, company_id) references public.companies(organization_id, id)
);

create table public.company_profiles (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  company_id uuid not null,
  version integer not null,
  business_model text not null,
  website_url text,
  brand jsonb not null default '{}'::jsonb,
  legal_notice jsonb not null default '{}'::jsonb,
  confirmed_by uuid references public.users(id),
  confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  row_version bigint not null default 1,
  unique (company_id, version),
  unique (organization_id, company_id, id),
  foreign key (organization_id, company_id) references public.companies(organization_id, id)
);

create table public.company_features (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  company_id uuid not null,
  feature_key text not null,
  enabled boolean not null default false,
  config jsonb not null default '{}'::jsonb,
  schema_version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  row_version bigint not null default 1,
  unique (company_id, feature_key),
  unique (organization_id, company_id, id),
  foreign key (organization_id, company_id) references public.companies(organization_id, id)
);

-- Einmalige Bootstrap-Codes fuer den ersten Owner (Hash, kein Klartext)
create table app.bootstrap_tokens (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  token_sha256 text not null unique,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  consumed_by uuid references public.users(id),
  created_at timestamptz not null default now()
);

-- Audit (INSERT-only)
create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  company_id uuid,
  actor_kind text not null check (actor_kind in ('user','worker','system','public')),
  actor_id text not null,
  action text not null,
  subject_type text not null,
  subject_id text not null,
  outcome text not null check (outcome in ('success','denied','failed')),
  correlation_id uuid not null default gen_random_uuid(),
  metadata jsonb not null default '{}'::jsonb,
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  row_version bigint not null default 1
);
create index audit_logs_scope_idx on public.audit_logs (organization_id, company_id, occurred_at desc);
create trigger audit_logs_immutable before update or delete on public.audit_logs
  for each row execute function app.forbid_mutation();

-- touch triggers
do $$
declare t text;
begin
  foreach t in array array['roles','permissions','role_permissions','organizations','users',
    'organization_memberships','companies','company_memberships','company_profiles','company_features']
  loop
    execute format('create trigger %I_touch before update on public.%I for each row execute function app.touch_row()', t, t);
  end loop;
end $$;

-- ---------------------------------------------------------------- Hilfsfunktionen
-- Aktueller App-User (nur ueber auth.uid(), nie ueber Clientparameter)
create or replace function app.current_user_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select u.id from public.users u
  where u.auth_user_id = auth.uid() and u.disabled_at is null
$$;

-- Firmenrecht: aktive Firmenmitgliedschaft mit Rolle, die die Permission hat.
create or replace function app.has_company_permission(p_org uuid, p_company uuid, p_permission text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.users u
    join public.company_memberships cm on cm.user_id = u.id
    join public.organization_memberships om
      on om.user_id = u.id and om.organization_id = cm.organization_id and om.status = 'active'
    join public.companies c on c.id = cm.company_id and c.organization_id = cm.organization_id
    join public.role_permissions rp on rp.role_id = cm.role_id
    join public.permissions p on p.id = rp.permission_id
    where u.auth_user_id = auth.uid()
      and u.disabled_at is null
      and cm.organization_id = p_org
      and cm.company_id = p_company
      and cm.status = 'active'
      and (cm.valid_until is null or cm.valid_until > now())
      and p.code = p_permission
  )
$$;

create or replace function app.is_company_member(p_org uuid, p_company uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.users u
    join public.company_memberships cm on cm.user_id = u.id
    join public.organization_memberships om
      on om.user_id = u.id and om.organization_id = cm.organization_id and om.status = 'active'
    where u.auth_user_id = auth.uid() and u.disabled_at is null
      and cm.organization_id = p_org and cm.company_id = p_company
      and cm.status = 'active' and (cm.valid_until is null or cm.valid_until > now())
  )
$$;

create or replace function app.has_org_permission(p_org uuid, p_permission text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.users u
    join public.organization_memberships om on om.user_id = u.id
    join public.role_permissions rp on rp.role_id = om.role_id
    join public.permissions p on p.id = rp.permission_id
    where u.auth_user_id = auth.uid() and u.disabled_at is null
      and om.organization_id = p_org and om.status = 'active' and p.code = p_permission
  )
$$;

revoke all on all functions in schema app from public, anon;
grant execute on function app.current_user_id(), app.has_company_permission(uuid,uuid,text),
  app.is_company_member(uuid,uuid), app.has_org_permission(uuid,text) to authenticated;

-- ---------------------------------------------------------------- RLS
alter table public.roles enable row level security;
alter table public.permissions enable row level security;
alter table public.role_permissions enable row level security;
alter table public.organizations enable row level security;
alter table public.users enable row level security;
alter table public.organization_memberships enable row level security;
alter table public.companies enable row level security;
alter table public.company_memberships enable row level security;
alter table public.company_profiles enable row level security;
alter table public.company_features enable row level security;
alter table public.audit_logs enable row level security;

revoke all on all tables in schema public from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke execute on functions from anon, authenticated, public;

create policy roles_read on public.roles for select to authenticated using (true);
create policy permissions_read on public.permissions for select to authenticated using (true);
create policy role_permissions_read on public.role_permissions for select to authenticated using (true);

create policy users_self on public.users for select to authenticated
  using (auth_user_id = auth.uid()
    or exists (select 1 from public.organization_memberships me
               join public.organization_memberships other on other.organization_id = me.organization_id
               where me.user_id = app.current_user_id() and me.status = 'active' and other.user_id = users.id));
create policy users_update_self on public.users for update to authenticated
  using (auth_user_id = auth.uid()) with check (auth_user_id = auth.uid());

create policy org_read on public.organizations for select to authenticated
  using (exists (select 1 from public.organization_memberships om
                 where om.organization_id = organizations.id
                   and om.user_id = app.current_user_id() and om.status = 'active'));

create policy orgm_read on public.organization_memberships for select to authenticated
  using (user_id = app.current_user_id() or app.has_org_permission(organization_id, 'org.admin'));

-- Firmenliste nur ueber Mitgliedschaft (DB-Spec: "Companies-Liste liefert nur Mitgliedschaften")
create policy companies_read on public.companies for select to authenticated
  using (app.is_company_member(organization_id, id));
create policy companies_update on public.companies for update to authenticated
  using (app.has_company_permission(organization_id, id, 'company.admin'))
  with check (app.has_company_permission(organization_id, id, 'company.admin'));

create policy cm_read on public.company_memberships for select to authenticated
  using (user_id = app.current_user_id() or app.has_company_permission(organization_id, company_id, 'company.admin'));

create policy cp_read on public.company_profiles for select to authenticated
  using (app.is_company_member(organization_id, company_id));
create policy cp_write on public.company_profiles for insert to authenticated
  with check (app.has_company_permission(organization_id, company_id, 'company.admin'));
create policy cp_update on public.company_profiles for update to authenticated
  using (confirmed_at is null and app.has_company_permission(organization_id, company_id, 'company.admin'))
  with check (app.has_company_permission(organization_id, company_id, 'company.admin'));

create policy cf_read on public.company_features for select to authenticated
  using (app.is_company_member(organization_id, company_id));
create policy cf_update on public.company_features for update to authenticated
  using (app.has_company_permission(organization_id, company_id, 'company.admin'))
  with check (app.has_company_permission(organization_id, company_id, 'company.admin'));

create policy audit_read on public.audit_logs for select to authenticated
  using ((company_id is not null and app.has_company_permission(organization_id, company_id, 'audit.read'))
      or (company_id is null and app.has_org_permission(organization_id, 'org.admin')));

grant select on public.roles, public.permissions, public.role_permissions, public.organizations,
  public.users, public.organization_memberships, public.companies, public.company_memberships,
  public.company_profiles, public.company_features, public.audit_logs to authenticated;
grant update (display_name, locale) on public.users to authenticated;
grant update (name, legal_controller, timezone, status, industry_code) on public.companies to authenticated;
grant insert, update on public.company_profiles to authenticated;
grant update (enabled, config) on public.company_features to authenticated;

-- Audit-Schreiber (nur intern)
create or replace function app.audit(p_org uuid, p_company uuid, p_actor_kind text, p_actor_id text,
  p_action text, p_subject_type text, p_subject_id text, p_outcome text, p_meta jsonb default '{}'::jsonb)
returns void language sql security definer set search_path = '' as $$
  insert into public.audit_logs (organization_id, company_id, actor_kind, actor_id, action,
    subject_type, subject_id, outcome, metadata)
  values (p_org, p_company, p_actor_kind, p_actor_id, p_action, p_subject_type, p_subject_id, p_outcome, coalesce(p_meta,'{}'::jsonb));
$$;
revoke all on function app.audit(uuid,uuid,text,text,text,text,text,text,jsonb) from public, anon, authenticated;
