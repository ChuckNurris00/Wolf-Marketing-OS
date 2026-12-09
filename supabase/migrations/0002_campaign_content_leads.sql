-- 0002 M1-Fachkern: Kampagnen, Content-Versionen, Freigaben, Landingpages, Tracking,
-- Kontakte/Leads/Scores, Budgets/Kosten, Runtime-Jobs.

-- ---------------------------------------------------------------- Kampagnen
create table public.campaigns (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  company_id uuid not null,
  name text not null check (length(name) between 2 and 200),
  objective text not null,
  audience jsonb not null default '{}'::jsonb,
  briefing jsonb not null default '{}'::jsonb,
  status text not null default 'draft' check (status in
    ('draft','planned','producing','review','approved','active','paused','completed','archived')),
  starts_at timestamptz,
  ends_at timestamptz,
  brief_version integer not null default 1,
  owner_user_id uuid references public.users(id),
  created_by uuid references public.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  row_version bigint not null default 1,
  check (ends_at is null or starts_at is null or ends_at >= starts_at),
  unique (organization_id, company_id, id),
  foreign key (organization_id, company_id) references public.companies(organization_id, id)
);
create index campaigns_scope_idx on public.campaigns (organization_id, company_id, created_at desc);

-- ---------------------------------------------------------------- Content
create table public.content_assets (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  company_id uuid not null,
  campaign_id uuid,
  kind text not null check (kind in ('text','image','video','print','landingpage','audio')),
  name text not null,
  active_version_id uuid,
  status text not null default 'draft' check (status in ('draft','review','approved','published','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  row_version bigint not null default 1,
  unique (organization_id, company_id, id),
  foreign key (organization_id, company_id) references public.companies(organization_id, id),
  foreign key (organization_id, company_id, campaign_id) references public.campaigns(organization_id, company_id, id)
);
create index content_assets_scope_idx on public.content_assets (organization_id, company_id, created_at desc);

create table public.content_versions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  company_id uuid not null,
  asset_id uuid not null,
  version integer not null,
  storage_key text,
  body jsonb,
  sha256 char(64) not null,
  origin text not null default 'human' check (origin in ('human','ai','template')),
  model_run_id uuid,
  validation_state text not null default 'unchecked' check (validation_state in ('unchecked','passed','failed')),
  validation_report jsonb not null default '[]'::jsonb,
  created_by uuid references public.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  row_version bigint not null default 1,
  check (body is not null or storage_key is not null),
  unique (asset_id, version),
  unique (organization_id, company_id, id),
  unique (organization_id, company_id, asset_id, id),
  foreign key (organization_id, company_id, asset_id) references public.content_assets(organization_id, company_id, id)
);
create trigger content_versions_immutable before update or delete on public.content_versions
  for each row execute function app.forbid_mutation();

-- active_version muss zum selben Asset gehoeren (zusammengesetzter FK inkl. asset_id)
alter table public.content_assets
  add constraint content_assets_active_version_fk
  foreign key (organization_id, company_id, id, active_version_id)
  references public.content_versions(organization_id, company_id, asset_id, id)
  deferrable initially deferred;

-- ---------------------------------------------------------------- Freigaben
create table public.approvals (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  company_id uuid not null,
  content_version_id uuid,
  action_type text not null check (action_type in ('landingpage.publish','print.release','tracking.activate','budget.spend')),
  target_account text not null,
  payload_digest char(64) not null,
  policy_version integer not null default 1,
  max_amount_micros bigint check (max_amount_micros is null or max_amount_micros >= 0),
  currency char(3),
  expires_at timestamptz not null,
  state text not null default 'pending' check (state in ('pending','approved','rejected','expired','revoked','consumed')),
  requester_id uuid references public.users(id),
  decision_by uuid references public.users(id),
  decided_at timestamptz,
  decision_comment text,
  self_approved boolean not null default false,
  consumed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  row_version bigint not null default 1,
  unique (organization_id, company_id, id),
  foreign key (organization_id, company_id, content_version_id) references public.content_versions(organization_id, company_id, id)
);
create index approvals_scope_idx on public.approvals (organization_id, company_id, state, created_at desc);

-- ---------------------------------------------------------------- Landingpages & Tracking
create table public.landing_pages (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  company_id uuid not null,
  campaign_id uuid not null,
  asset_id uuid not null,
  published_version_id uuid,
  slug text not null check (slug ~ '^[a-z0-9-]{3,80}$'),
  domain text not null default 'default',
  status text not null default 'draft' check (status in ('draft','published','unpublished')),
  published_approval_id uuid,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  row_version bigint not null default 1,
  unique (domain, slug),
  unique (organization_id, company_id, id),
  foreign key (organization_id, company_id, campaign_id) references public.campaigns(organization_id, company_id, id),
  foreign key (organization_id, company_id, asset_id) references public.content_assets(organization_id, company_id, id),
  foreign key (organization_id, company_id, asset_id, published_version_id)
    references public.content_versions(organization_id, company_id, asset_id, id),
  foreign key (organization_id, company_id, published_approval_id) references public.approvals(organization_id, company_id, id),
  check (status <> 'published' or (published_version_id is not null and published_approval_id is not null))
);

create table public.tracking_links (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  company_id uuid not null,
  campaign_id uuid not null,
  landing_page_id uuid not null,
  channel text not null default 'print' check (channel in ('print','web','social','email','other')),
  public_code text not null unique check (public_code ~ '^[A-Za-z0-9]{6,16}$'),
  variant_key text,
  status text not null default 'active' check (status in ('active','paused','retired')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  row_version bigint not null default 1,
  unique (organization_id, company_id, id),
  foreign key (organization_id, company_id, campaign_id) references public.campaigns(organization_id, company_id, id),
  foreign key (organization_id, company_id, landing_page_id) references public.landing_pages(organization_id, company_id, id)
);

-- Messereignisse ohne Personendaten (kein IP-Klartext)
create table public.tracking_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  company_id uuid not null,
  campaign_id uuid not null,
  landing_page_id uuid,
  tracking_link_id uuid,
  kind text not null check (kind in ('qr_scan','page_view','form_submit')),
  is_test boolean not null default false,
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  row_version bigint not null default 1,
  foreign key (organization_id, company_id, campaign_id) references public.campaigns(organization_id, company_id, id)
);
create index tracking_events_scope_idx on public.tracking_events (organization_id, company_id, campaign_id, occurred_at desc);
create trigger tracking_events_immutable before update or delete on public.tracking_events
  for each row execute function app.forbid_mutation();

-- ---------------------------------------------------------------- Kontakte & Leads
create table public.contacts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  company_id uuid not null,
  kind text not null default 'person' check (kind in ('person','organization')),
  display_name text not null,
  email_ciphertext text,
  email_lookup_digest text,
  phone_ciphertext text,
  postal_code text,
  processing_basis text not null check (processing_basis in ('inquiry','consent','contract','legitimate_interest')),
  marketing_opt_in boolean not null default false,
  lifecycle_state text not null default 'active' check (lifecycle_state in ('active','restricted','deleted')),
  is_test boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  row_version bigint not null default 1,
  unique (organization_id, company_id, id)
);
create index contacts_lookup_idx on public.contacts (company_id, email_lookup_digest);

create table public.leads (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  company_id uuid not null,
  contact_id uuid not null,
  campaign_id uuid,
  landing_page_id uuid,
  tracking_link_id uuid,
  status text not null default 'new' check (status in ('new','reviewed','qualified','disqualified','converted','closed')),
  priority text not null default 'unbewertet' check (priority in ('hoch','mittel','niedrig','daten_ergaenzen','unbewertet')),
  request jsonb not null,
  assigned_user_id uuid references public.users(id),
  source_kind text not null check (source_kind in ('landingpage','manual','import')),
  dedupe_key text not null,
  is_test boolean not null default false,
  outcome text check (outcome in ('beratung_vereinbart','angebot','auftrag','kein_interesse','nicht_erreichbar')),
  outcome_source text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  row_version bigint not null default 1,
  unique (company_id, dedupe_key),
  unique (organization_id, company_id, id),
  foreign key (organization_id, company_id, contact_id) references public.contacts(organization_id, company_id, id),
  foreign key (organization_id, company_id, campaign_id) references public.campaigns(organization_id, company_id, id),
  foreign key (organization_id, company_id, landing_page_id) references public.landing_pages(organization_id, company_id, id),
  foreign key (organization_id, company_id, tracking_link_id) references public.tracking_links(organization_id, company_id, id)
);
create index leads_scope_idx on public.leads (organization_id, company_id, created_at desc);

create table public.lead_scores (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  company_id uuid not null,
  lead_id uuid not null,
  scoring_version text not null,
  score smallint check (score is null or score between 0 and 100),
  coverage numeric(5,4) not null check (coverage between 0 and 1),
  priority text not null,
  reasons jsonb not null,
  missing_fields jsonb not null,
  reviewed_by uuid references public.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  row_version bigint not null default 1,
  unique (organization_id, company_id, id),
  foreign key (organization_id, company_id, lead_id) references public.leads(organization_id, company_id, id)
);
create trigger lead_scores_immutable before update or delete on public.lead_scores
  for each row execute function app.forbid_mutation();

-- ---------------------------------------------------------------- Budgets & Kosten
create table public.budgets (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  company_id uuid not null,
  campaign_id uuid,
  category text not null check (category in ('total','ai','print','distribution','media','software','other')),
  currency char(3) not null default 'EUR',
  limit_micros bigint not null check (limit_micros >= 0),
  period_start timestamptz not null,
  period_end timestamptz not null,
  mode text not null default 'hard' check (mode in ('hard','soft')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  row_version bigint not null default 1,
  check (period_end > period_start),
  unique (organization_id, company_id, id),
  foreign key (organization_id, company_id) references public.companies(organization_id, id),
  foreign key (organization_id, company_id, campaign_id) references public.campaigns(organization_id, company_id, id)
);

create table public.budget_reservations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  company_id uuid not null,
  budget_id uuid not null,
  job_id uuid,
  logical_operation_id text not null,
  amount_micros bigint not null check (amount_micros >= 0),
  currency char(3) not null,
  state text not null default 'reserved' check (state in ('reserved','settled','released','unknown')),
  provider_reference text,
  reconciled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  row_version bigint not null default 1,
  unique (company_id, logical_operation_id),
  unique (organization_id, company_id, id),
  foreign key (organization_id, company_id, budget_id) references public.budgets(organization_id, company_id, id)
);

create table public.cost_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  company_id uuid not null,
  campaign_id uuid,
  reservation_id uuid,
  job_id uuid,
  provider text not null,
  provider_usage_key text not null,
  category text not null check (category in ('ai','print','distribution','media','software','other')),
  amount_micros bigint not null,
  currency char(3) not null default 'EUR',
  observed_at timestamptz not null default now(),
  state text not null check (state in ('estimated','accrued','confirmed','reversed')),
  description text,
  evidence_url text,
  original_amount numeric(20,6),
  original_currency char(3),
  fx_rate numeric(20,10),
  fx_source text,
  recorded_by uuid references public.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  row_version bigint not null default 1,
  unique (company_id, provider, provider_usage_key),
  unique (organization_id, company_id, id),
  foreign key (organization_id, company_id, campaign_id) references public.campaigns(organization_id, company_id, id),
  foreign key (organization_id, company_id, reservation_id) references public.budget_reservations(organization_id, company_id, id)
);
create index cost_events_scope_idx on public.cost_events (organization_id, company_id, observed_at desc);
create trigger cost_events_immutable before update or delete on public.cost_events
  for each row execute function app.forbid_mutation();

-- ---------------------------------------------------------------- Runtime (nicht exponiert)
create table app.jobs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  company_id uuid not null,
  campaign_id uuid,
  requester_id uuid references public.users(id),
  kind text not null check (kind in ('content.draft_copy','report.campaign','lead.enrich')),
  goal text not null,
  priority smallint not null default 5,
  state text not null default 'queued' check (state in
    ('queued','running','retry_wait','succeeded','failed','blocked','cancelled','dead_letter')),
  input jsonb not null,
  output jsonb,
  error jsonb,
  policy_snapshot jsonb not null default '{}'::jsonb,
  attempts integer not null default 0,
  max_attempts integer not null default 3,
  run_after timestamptz not null default now(),
  lease_owner text,
  lease_token uuid,
  lease_expires_at timestamptz,
  deadline_at timestamptz,
  cancel_requested_at timestamptz,
  logical_key text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  row_version bigint not null default 1,
  unique (company_id, logical_key),
  unique (organization_id, company_id, id),
  foreign key (organization_id, company_id) references public.companies(organization_id, id)
);
create index jobs_ready_idx on app.jobs (state, run_after) where state in ('queued','retry_wait','running');

create table app.job_runs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  company_id uuid not null,
  job_id uuid not null references app.jobs(id),
  attempt integer not null,
  worker_id text not null,
  provider text,
  model text,
  input_tokens integer,
  output_tokens integer,
  outcome text not null check (outcome in ('succeeded','failed','blocked','lease_lost')),
  error jsonb,
  started_at timestamptz not null,
  finished_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- touch triggers
do $$
declare t text;
begin
  foreach t in array array['campaigns','content_assets','approvals','landing_pages','tracking_links',
    'contacts','leads','budgets','budget_reservations']
  loop
    execute format('create trigger %I_touch before update on public.%I for each row execute function app.touch_row()', t, t);
  end loop;
end $$;
create trigger jobs_touch before update on app.jobs for each row execute function app.touch_row();

-- ---------------------------------------------------------------- RLS
alter table public.campaigns enable row level security;
alter table public.content_assets enable row level security;
alter table public.content_versions enable row level security;
alter table public.approvals enable row level security;
alter table public.landing_pages enable row level security;
alter table public.tracking_links enable row level security;
alter table public.tracking_events enable row level security;
alter table public.contacts enable row level security;
alter table public.leads enable row level security;
alter table public.lead_scores enable row level security;
alter table public.budgets enable row level security;
alter table public.budget_reservations enable row level security;
alter table public.cost_events enable row level security;

create policy campaigns_read on public.campaigns for select to authenticated
  using (app.has_company_permission(organization_id, company_id, 'campaign.read'));
create policy campaigns_insert on public.campaigns for insert to authenticated
  with check (app.has_company_permission(organization_id, company_id, 'campaign.write'));
create policy campaigns_update on public.campaigns for update to authenticated
  using (app.has_company_permission(organization_id, company_id, 'campaign.write'))
  with check (app.has_company_permission(organization_id, company_id, 'campaign.write'));

create policy assets_read on public.content_assets for select to authenticated
  using (app.has_company_permission(organization_id, company_id, 'campaign.read'));
create policy versions_read on public.content_versions for select to authenticated
  using (app.has_company_permission(organization_id, company_id, 'campaign.read'));
create policy approvals_read on public.approvals for select to authenticated
  using (app.has_company_permission(organization_id, company_id, 'campaign.read'));
create policy lp_read on public.landing_pages for select to authenticated
  using (app.has_company_permission(organization_id, company_id, 'campaign.read'));
create policy tl_read on public.tracking_links for select to authenticated
  using (app.has_company_permission(organization_id, company_id, 'campaign.read'));
create policy te_read on public.tracking_events for select to authenticated
  using (app.has_company_permission(organization_id, company_id, 'campaign.read'));

create policy contacts_read on public.contacts for select to authenticated
  using (app.has_company_permission(organization_id, company_id, 'lead.read'));
create policy leads_read on public.leads for select to authenticated
  using (app.has_company_permission(organization_id, company_id, 'lead.read'));
create policy leads_update on public.leads for update to authenticated
  using (app.has_company_permission(organization_id, company_id, 'lead.write'))
  with check (app.has_company_permission(organization_id, company_id, 'lead.write'));
create policy scores_read on public.lead_scores for select to authenticated
  using (app.has_company_permission(organization_id, company_id, 'lead.read'));

create policy budgets_read on public.budgets for select to authenticated
  using (app.has_company_permission(organization_id, company_id, 'budget.read'));
create policy budgets_insert on public.budgets for insert to authenticated
  with check (app.has_company_permission(organization_id, company_id, 'budget.write'));
create policy budgets_update on public.budgets for update to authenticated
  using (app.has_company_permission(organization_id, company_id, 'budget.write'))
  with check (app.has_company_permission(organization_id, company_id, 'budget.write'));
create policy reservations_read on public.budget_reservations for select to authenticated
  using (app.has_company_permission(organization_id, company_id, 'budget.read'));
create policy costs_read on public.cost_events for select to authenticated
  using (app.has_company_permission(organization_id, company_id, 'budget.read'));

revoke all on all tables in schema public from anon, authenticated;
grant select on all tables in schema public to authenticated;
grant insert (organization_id, company_id, name, objective, audience, briefing, status, starts_at, ends_at, owner_user_id, created_by)
  on public.campaigns to authenticated;
grant update (name, objective, audience, briefing, status, starts_at, ends_at, owner_user_id, brief_version)
  on public.campaigns to authenticated;
grant update (status, priority, assigned_user_id, outcome, outcome_source, notes) on public.leads to authenticated;
grant insert (organization_id, company_id, campaign_id, category, currency, limit_micros, period_start, period_end, mode)
  on public.budgets to authenticated;
grant update (limit_micros, period_end, mode) on public.budgets to authenticated;
-- Re-grant aus 0001
grant update (display_name, locale) on public.users to authenticated;
grant update (name, legal_controller, timezone, status, industry_code) on public.companies to authenticated;
grant insert, update on public.company_profiles to authenticated;
grant update (enabled, config) on public.company_features to authenticated;
revoke all on all tables in schema app from anon, authenticated;
