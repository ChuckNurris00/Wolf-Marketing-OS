-- 0006 Unternehmensgedächtnis, Strategie, Ziele, Marketingkanäle (inkl. Channel Builder), Autonomie-Regeln.
-- Masterauftrag §9, §10, §12, Entscheidungen 001–004, 013, 014.

insert into public.permissions (code, description) values
  ('knowledge.write', 'Unternehmensgedächtnis pflegen und Fakten bestätigen'),
  ('strategy.write', 'Strategien, Ziele und Kanäle pflegen'),
  ('task.write', 'Aufträge anlegen, steuern und Kommandozentrale nutzen'),
  ('policy.admin', 'Autonomiestufen und Freigaberegeln festlegen'),
  ('report.read', 'Managementberichte und Controlling lesen')
on conflict (code) do nothing;

insert into public.role_permissions (role_id, permission_id)
select r.id, p.id from public.roles r, public.permissions p
where p.code in ('knowledge.write','strategy.write','task.write','policy.admin','report.read')
  and (r.code in ('owner','admin')
    or (r.code = 'marketing_manager' and p.code in ('knowledge.write','strategy.write','task.write','report.read'))
    or (r.code = 'reviewer' and p.code in ('report.read'))
    or (r.code = 'sales_agent' and p.code in ('task.write')))
on conflict do nothing;

-- ---------------------------------------------------------------- Unternehmensgedächtnis
create table public.knowledge_items (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  company_id uuid not null,
  lineage_id uuid not null default gen_random_uuid(),
  version integer not null default 1,
  category text not null check (category in ('stammdaten','geschaeftsmodell','leistung','preis','zielgruppe',
    'wettbewerber','corporate_design','strategie','kampagnenhistorie','kundenerkenntnis','entscheidung',
    'arbeitsmethode','erfahrung','dokument','sonstiges')),
  title text not null check (length(title) between 2 and 300),
  body text not null check (length(body) <= 20000),
  fact_status text not null check (fact_status in ('confirmed','human_input','ai_assumption','external_research')),
  source_kind text not null check (source_kind in ('manual','web','file','ai','system','integration')),
  source_ref text,
  valid_from timestamptz not null default now(),
  valid_until timestamptz,
  is_current boolean not null default true,
  confirmed_by uuid references public.users(id),
  confirmed_at timestamptz,
  created_by uuid references public.users(id),
  created_by_task uuid,
  test_data boolean not null default false,
  tsv tsvector generated always as (to_tsvector('german', coalesce(title,'') || ' ' || coalesce(body,''))) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  row_version bigint not null default 1,
  check (valid_until is null or valid_until > valid_from),
  check (fact_status <> 'confirmed' or confirmed_at is not null),
  unique (lineage_id, version),
  unique (organization_id, company_id, id),
  foreign key (organization_id, company_id) references public.companies(organization_id, id)
);
create index knowledge_scope_idx on public.knowledge_items (company_id, category) where is_current;
create index knowledge_tsv_idx on public.knowledge_items using gin (tsv);
create unique index knowledge_current_uq on public.knowledge_items (lineage_id) where is_current;

-- Versionen sind unveränderlich; nur is_current/valid_until dürfen beim Ablösen gesetzt werden.
create or replace function app.knowledge_guard() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    if current_setting('app.erasure', true) = 'on' then return old; end if;
    raise exception 'Wissenseinträge werden nicht gelöscht, sondern abgelöst' using errcode = '42501';
  end if;
  if (new.title, new.body, new.category, new.fact_status, new.version, new.lineage_id, new.company_id)
     is distinct from (old.title, old.body, old.category, old.fact_status, old.version, old.lineage_id, old.company_id) then
    raise exception 'Wissenseinträge sind versioniert: neue Version anlegen' using errcode = '42501';
  end if;
  new.updated_at := now(); new.row_version := old.row_version + 1;
  return new;
end $$;
create trigger knowledge_guard before update or delete on public.knowledge_items
  for each row execute function app.knowledge_guard();

-- ---------------------------------------------------------------- Strategie und Ziele
create table public.strategies (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  company_id uuid not null,
  version integer not null,
  title text not null,
  objective text not null,
  plan jsonb not null default '{}'::jsonb,
  status text not null default 'draft' check (status in ('draft','proposed','approved','retired')),
  origin text not null default 'human' check (origin in ('human','ai')),
  created_by uuid references public.users(id),
  created_by_task uuid,
  approved_by uuid references public.users(id),
  approved_at timestamptz,
  review_at date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  row_version bigint not null default 1,
  check (status <> 'approved' or approved_at is not null),
  unique (company_id, version),
  unique (organization_id, company_id, id),
  foreign key (organization_id, company_id) references public.companies(organization_id, id)
);

create table public.goals (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  company_id uuid not null,
  strategy_id uuid,
  title text not null,
  metric_key text not null check (metric_key in ('leads','qualified_leads','orders_won','order_volume','revenue',
    'contribution_margin','cost_per_lead','roas','reach','custom')),
  target numeric(20,6) not null check (target >= 0),
  unit text not null,
  horizon text not null default 'short' check (horizon in ('short','mid','long')),
  period_start date not null,
  period_end date not null,
  status text not null default 'active' check (status in ('active','achieved','missed','retired')),
  created_by uuid references public.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  row_version bigint not null default 1,
  check (period_end >= period_start),
  unique (organization_id, company_id, id),
  foreign key (organization_id, company_id) references public.companies(organization_id, id),
  foreign key (organization_id, company_id, strategy_id) references public.strategies(organization_id, company_id, id)
);

-- ---------------------------------------------------------------- Kanäle
create table public.channel_definitions (
  id uuid primary key default gen_random_uuid(),
  key text not null unique check (key ~ '^[a-z0-9_]{2,40}$'),
  label text not null,
  category text not null check (category in ('social','search','web','ads','print','email','marketplace','direct','partner','custom')),
  capabilities jsonb not null default '[]'::jsonb,
  integration_provider text,
  integration_state text not null default 'manual' check (integration_state in ('manual','api_planned','api_available')),
  sort_order integer not null default 100,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  row_version bigint not null default 1
);

create table public.company_channels (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  company_id uuid not null,
  definition_id uuid not null references public.channel_definitions(id),
  label text not null,
  status text not null default 'planned' check (status in ('planned','active','paused','retired')),
  strategy text,
  config jsonb not null default '{}'::jsonb,
  custom_capabilities jsonb not null default '[]'::jsonb,
  monthly_budget_micros bigint check (monthly_budget_micros is null or monthly_budget_micros >= 0),
  owner_user_id uuid references public.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  row_version bigint not null default 1,
  unique (company_id, definition_id, label),
  unique (organization_id, company_id, id),
  foreign key (organization_id, company_id) references public.companies(organization_id, id)
);

create table public.campaign_channels (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  company_id uuid not null,
  campaign_id uuid not null,
  company_channel_id uuid not null,
  planned_budget_micros bigint check (planned_budget_micros is null or planned_budget_micros >= 0),
  status text not null default 'planned' check (status in ('planned','active','paused','completed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  row_version bigint not null default 1,
  unique (campaign_id, company_channel_id),
  unique (organization_id, company_id, id),
  foreign key (organization_id, company_id, campaign_id) references public.campaigns(organization_id, company_id, id),
  foreign key (organization_id, company_id, company_channel_id) references public.company_channels(organization_id, company_id, id)
);

insert into public.channel_definitions (key, label, category, capabilities, integration_provider, sort_order) values
  ('instagram','Instagram','social','["posts","reels","stories","ads"]','meta',10),
  ('facebook','Facebook','social','["posts","ads","gruppen"]','meta',11),
  ('tiktok','TikTok','social','["videos","ads"]','tiktok',12),
  ('snapchat','Snapchat','social','["ads"]',null,13),
  ('youtube','YouTube','social','["videos","shorts","ads"]','google',14),
  ('linkedin','LinkedIn','social','["posts","artikel","ads"]','linkedin',15),
  ('website','Website','web','["seiten","landingpages","blog"]',null,20),
  ('seo','SEO','search','["keywords","onpage","technik","content"]',null,21),
  ('geo','GEO (KI-Suchmaschinen)','search','["sichtbarkeit","strukturierte_daten","faq"]',null,22),
  ('google_business','Google-Unternehmensprofil','search','["beitraege","bewertungen","fotos"]','google',23),
  ('google_ads','Google Ads','ads','["suche","display","pmax"]','google',30),
  ('other_ads','Weitere Werbeplattformen','ads','[]',null,31),
  ('print','Printmarketing','print','["flyer","broschueren","plakate","verteilung"]',null,40),
  ('email','E-Mail-Marketing','email','["newsletter","sequenzen"]',null,50),
  ('marketplace','Kleinanzeigen und Marktplätze','marketplace','["anzeigen"]',null,60),
  ('direct_sales','Direktvertrieb','direct','["besuche","telefon","messen"]',null,70),
  ('partner','Kooperationsmarketing','partner','["vereine","veranstalter","empfehlungen"]',null,80),
  ('custom','Individueller Kanal','custom','[]',null,999)
on conflict (key) do nothing;

-- ---------------------------------------------------------------- Autonomie- und Freigaberegeln
create table public.policy_rules (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  company_id uuid not null,
  scope_kind text not null check (scope_kind in ('company','department','channel','campaign','process','risk_class')),
  scope_ref text not null default '*',
  autonomy smallint not null check (autonomy between 1 and 4),
  budget_mode text not null default 'advisory' check (budget_mode in ('advisory','autonomous')),
  limits jsonb not null default '{}'::jsonb,
  note text,
  enabled boolean not null default true,
  version integer not null default 1,
  created_by uuid references public.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  row_version bigint not null default 1,
  unique (company_id, scope_kind, scope_ref),
  unique (organization_id, company_id, id),
  foreign key (organization_id, company_id) references public.companies(organization_id, id)
);

-- Effektive Autonomie = strengste passende Regel; Risikoklasse "critical" höchstens Stufe 2,
-- "high" höchstens Stufe 2 für externe Wirkungen. Ohne Regel gilt Stufe 2 (assistiert).
create or replace function app.effective_autonomy(p_company uuid, p_department text, p_channel text,
  p_campaign uuid, p_process text, p_risk text, p_external boolean default false)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v int; v_rules jsonb; v_budget text := 'advisory';
begin
  select min(autonomy), jsonb_agg(jsonb_build_object('scope', scope_kind, 'ref', scope_ref, 'autonomy', autonomy)),
         case when bool_and(budget_mode = 'autonomous') then 'autonomous' else 'advisory' end
    into v, v_rules, v_budget
    from public.policy_rules r
   where r.company_id = p_company and r.enabled
     and ((r.scope_kind = 'company')
       or (r.scope_kind = 'department' and r.scope_ref = coalesce(p_department,''))
       or (r.scope_kind = 'channel' and r.scope_ref = coalesce(p_channel,''))
       or (r.scope_kind = 'campaign' and r.scope_ref = coalesce(p_campaign::text,''))
       or (r.scope_kind = 'process' and r.scope_ref = coalesce(p_process,''))
       or (r.scope_kind = 'risk_class' and r.scope_ref = coalesce(p_risk,'')));
  v := coalesce(v, 2);
  if p_risk = 'critical' then v := least(v, 1);
  elsif p_risk = 'high' or p_external then v := least(v, 2);
  end if;
  return jsonb_build_object('autonomy', v, 'budget_mode', coalesce(v_budget,'advisory'), 'rules', coalesce(v_rules,'[]'::jsonb),
    'reason', case when p_risk in ('critical','high') or p_external then 'Sicherheitsgrenze: externe/risikoreiche Wirkung braucht Menschen' else null end);
end $$;
revoke all on function app.effective_autonomy(uuid,text,text,uuid,text,text,boolean) from public, anon;
grant execute on function app.effective_autonomy(uuid,text,text,uuid,text,text,boolean) to authenticated;

-- ---------------------------------------------------------------- touch, RLS, Grants
do $$
declare t text;
begin
  foreach t in array array['strategies','goals','channel_definitions','company_channels','campaign_channels','policy_rules']
  loop
    execute format('create trigger %I_touch before update on public.%I for each row execute function app.touch_row()', t, t);
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;
alter table public.knowledge_items enable row level security;

create policy ki_read on public.knowledge_items for select to authenticated
  using (app.has_company_permission(organization_id, company_id, 'campaign.read'));
create policy ki_insert on public.knowledge_items for insert to authenticated
  with check (app.has_company_permission(organization_id, company_id, 'knowledge.write')
    and fact_status in ('human_input','external_research') and created_by = app.current_user_id());

create policy st_read on public.strategies for select to authenticated
  using (app.has_company_permission(organization_id, company_id, 'campaign.read'));
create policy st_insert on public.strategies for insert to authenticated
  with check (app.has_company_permission(organization_id, company_id, 'strategy.write') and status in ('draft','proposed')
    and approved_at is null);
create policy st_update on public.strategies for update to authenticated
  using (app.has_company_permission(organization_id, company_id, 'strategy.write') and status in ('draft','proposed'))
  with check (status in ('draft','proposed','retired') and approved_at is null);

create policy goals_read on public.goals for select to authenticated
  using (app.has_company_permission(organization_id, company_id, 'campaign.read'));
create policy goals_write on public.goals for insert to authenticated
  with check (app.has_company_permission(organization_id, company_id, 'strategy.write'));
create policy goals_update on public.goals for update to authenticated
  using (app.has_company_permission(organization_id, company_id, 'strategy.write'))
  with check (app.has_company_permission(organization_id, company_id, 'strategy.write'));

create policy cd_read on public.channel_definitions for select to authenticated using (true);

create policy cc_read on public.company_channels for select to authenticated
  using (app.has_company_permission(organization_id, company_id, 'campaign.read'));
create policy cc_insert on public.company_channels for insert to authenticated
  with check (app.has_company_permission(organization_id, company_id, 'strategy.write'));
create policy cc_update on public.company_channels for update to authenticated
  using (app.has_company_permission(organization_id, company_id, 'strategy.write'))
  with check (app.has_company_permission(organization_id, company_id, 'strategy.write'));

create policy cch_read on public.campaign_channels for select to authenticated
  using (app.has_company_permission(organization_id, company_id, 'campaign.read'));
create policy cch_insert on public.campaign_channels for insert to authenticated
  with check (app.has_company_permission(organization_id, company_id, 'campaign.write'));
create policy cch_update on public.campaign_channels for update to authenticated
  using (app.has_company_permission(organization_id, company_id, 'campaign.write'))
  with check (app.has_company_permission(organization_id, company_id, 'campaign.write'));

create policy pr_read on public.policy_rules for select to authenticated
  using (app.has_company_permission(organization_id, company_id, 'campaign.read'));
create policy pr_insert on public.policy_rules for insert to authenticated
  with check (app.has_company_permission(organization_id, company_id, 'policy.admin'));
create policy pr_update on public.policy_rules for update to authenticated
  using (app.has_company_permission(organization_id, company_id, 'policy.admin'))
  with check (app.has_company_permission(organization_id, company_id, 'policy.admin'));

grant select on public.knowledge_items, public.strategies, public.goals, public.channel_definitions,
  public.company_channels, public.campaign_channels, public.policy_rules to authenticated;
grant insert (organization_id, company_id, category, title, body, fact_status, source_kind, source_ref, valid_until, created_by)
  on public.knowledge_items to authenticated;
grant insert (organization_id, company_id, version, title, objective, plan, status, origin, created_by, review_at)
  on public.strategies to authenticated;
grant update (title, objective, plan, status, review_at) on public.strategies to authenticated;
grant insert (organization_id, company_id, strategy_id, title, metric_key, target, unit, horizon, period_start, period_end, created_by)
  on public.goals to authenticated;
grant update (title, target, unit, horizon, period_start, period_end, status) on public.goals to authenticated;
grant insert (organization_id, company_id, definition_id, label, status, strategy, config, custom_capabilities, monthly_budget_micros, owner_user_id)
  on public.company_channels to authenticated;
grant update (label, status, strategy, config, custom_capabilities, monthly_budget_micros, owner_user_id) on public.company_channels to authenticated;
grant insert (organization_id, company_id, campaign_id, company_channel_id, planned_budget_micros, status) on public.campaign_channels to authenticated;
grant update (planned_budget_micros, status) on public.campaign_channels to authenticated;
grant insert (organization_id, company_id, scope_kind, scope_ref, autonomy, budget_mode, limits, note, enabled, created_by)
  on public.policy_rules to authenticated;
grant update (autonomy, budget_mode, limits, note, enabled) on public.policy_rules to authenticated;

-- ---------------------------------------------------------------- RPCs Gedächtnis/Strategie
-- Neue Version eines Wissenseintrags (ältere wird abgelöst, nicht gelöscht)
create or replace function public.revise_knowledge(p_item uuid, p_title text, p_body text, p_confirm boolean default false)
returns uuid language plpgsql security definer set search_path = '' as $$
declare k public.knowledge_items; v_user uuid := app.current_user_id(); v_new uuid;
begin
  select * into k from public.knowledge_items where id = p_item and is_current for update;
  perform app.require(k.id is not null and app.has_company_permission(k.organization_id, k.company_id, 'knowledge.write'), 'Keine Berechtigung');
  update public.knowledge_items set is_current = false, valid_until = now() where id = k.id;
  insert into public.knowledge_items (organization_id, company_id, lineage_id, version, category, title, body, fact_status,
    source_kind, source_ref, confirmed_by, confirmed_at, created_by, test_data)
  values (k.organization_id, k.company_id, k.lineage_id, k.version + 1, k.category, coalesce(p_title, k.title),
    coalesce(p_body, k.body), case when p_confirm then 'confirmed' else 'human_input' end, 'manual', k.source_ref,
    case when p_confirm then v_user end, case when p_confirm then now() end, v_user, k.test_data)
  returning id into v_new;
  perform app.audit(k.organization_id, k.company_id, 'user', v_user::text, 'knowledge.revise', 'knowledge_item', v_new::text,
    'success', jsonb_build_object('lineage', k.lineage_id, 'version', k.version + 1, 'confirmed', p_confirm));
  return v_new;
end $$;

-- Bestätigen ohne Textänderung: neue Version mit Status confirmed (Herkunft bleibt nachvollziehbar)
create or replace function public.confirm_knowledge(p_item uuid)
returns uuid language sql security definer set search_path = '' as $$
  select public.revise_knowledge(p_item, null, null, true);
$$;

create or replace function public.approve_strategy(p_strategy uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare s public.strategies; v_user uuid := app.current_user_id();
begin
  select * into s from public.strategies where id = p_strategy for update;
  perform app.require(s.id is not null and app.has_company_permission(s.organization_id, s.company_id, 'approval.decide'),
    'Keine Berechtigung für Strategiefreigaben');
  perform app.require(s.status in ('draft','proposed'), 'Strategie ist nicht freigabefähig');
  update public.strategies set status = 'retired' where company_id = s.company_id and status = 'approved' and id <> s.id;
  update public.strategies set status = 'approved', approved_by = v_user, approved_at = now() where id = s.id;
  perform app.audit(s.organization_id, s.company_id, 'user', v_user::text, 'strategy.approve', 'strategy', s.id::text,
    'success', jsonb_build_object('version', s.version, 'origin', s.origin));
end $$;

-- Aufgabenbezogene Kontextauswahl (§10): nur relevante, aktuelle Einträge, begrenzt.
create or replace function app.select_context(p_company uuid, p_query text, p_categories text[], p_limit int default 12)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('title', k.title, 'body', left(k.body, 1500), 'category', k.category,
      'status', k.fact_status, 'since', k.valid_from::date) order by k.rank desc, k.valid_from desc), '[]'::jsonb)
  from (
    select ki.*, case when p_query is null or p_query = '' then 0
                  else ts_rank(ki.tsv, websearch_to_tsquery('german', p_query)) end as rank
    from public.knowledge_items ki
    where ki.company_id = p_company and ki.is_current
      and (p_categories is null or ki.category = any(p_categories)
           or (p_query is not null and p_query <> '' and ki.tsv @@ websearch_to_tsquery('german', p_query)))
    order by rank desc, (ki.fact_status = 'confirmed') desc, ki.valid_from desc
    limit greatest(1, least(p_limit, 40))
  ) k;
$$;
revoke all on function app.select_context(uuid,text,text[],int) from public, anon, authenticated;

revoke all on function public.revise_knowledge(uuid,text,text,boolean), public.confirm_knowledge(uuid),
  public.approve_strategy(uuid) from public, anon;
grant execute on function public.revise_knowledge(uuid,text,text,boolean), public.confirm_knowledge(uuid),
  public.approve_strategy(uuid) to authenticated;

-- ---------------------------------------------------------------- Pilot-Startwerte (keine erfundenen Fakten)
do $$
declare r record;
begin
  for r in select id, organization_id, slug from public.companies loop
    -- Sicherer Standard: Stufe 2 (assistiert) für alles
    insert into public.policy_rules (organization_id, company_id, scope_kind, scope_ref, autonomy, budget_mode, note)
    values (r.organization_id, r.id, 'company', '*', 2, 'advisory', 'Startwert: Claude bereitet vor, Menschen entscheiden')
    on conflict do nothing;
    insert into public.policy_rules (organization_id, company_id, scope_kind, scope_ref, autonomy, note)
    values (r.organization_id, r.id, 'process', 'customer_contact', 1, 'Kundenkommunikation bleibt manuell (Masterauftrag §3.1)')
    on conflict do nothing;
  end loop;
  -- Wolf Smart Energy: bekannter Pilotkontext als bestätigte Eingabe des Auftraggebers
  insert into public.knowledge_items (organization_id, company_id, category, title, body, fact_status, source_kind, source_ref, confirmed_at)
  select organization_id, id, 'geschaeftsmodell', 'Geschäftsbereich',
    'Photovoltaikanlagen und intelligente Energielösungen. Vertriebsautomatisierung zunächst nur Klassifizierung und Priorisierung von Anfragen; Kundenkommunikation, Beratung und Angebote bleiben bei Mitarbeitern.',
    'confirmed', 'manual', 'Masterarbeitsauftrag v1.0 §3.1', now()
  from public.companies where slug = 'wolf-smart-energy';
  insert into public.knowledge_items (organization_id, company_id, category, title, body, fact_status, source_kind, source_ref, confirmed_at)
  select c.organization_id, c.id, 'geschaeftsmodell', 'Geschäftsbereich', b.body, 'confirmed', 'manual', 'Masterarbeitsauftrag v1.0 §3', now()
  from public.companies c join (values
    ('wolf-mietservice','Vermietung von Veranstaltungsequipment. Schwerpunkte: lokales Marketing, Google-Unternehmensprofil, Website/SEO, Kleinanzeigen, Social Media, Kooperationen mit Veranstaltern und Vereinen, Mietanfragen.'),
    ('wolf-reinigungsservice','Fahrzeug- und insbesondere Lkw-Reinigung für Geschäftskunden. Schwerpunkte: B2B-Recherche (Gerüstbauer, Flottenbetreiber), zulässige personalisierte Ansprache, wiederkehrende Aufträge.'),
    ('gw-digital','Automatisierung von Unternehmensprozessen (B2B). Schwerpunkte: Positionierung, Kundenrecherche, Automatisierungspotenziale, Leadgenerierung, SEO/GEO, Case Studies.')
  ) as b(slug, body) on b.slug = c.slug;
end $$;
