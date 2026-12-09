-- 0004 Rollen-/Rechtekatalog und Pilotkonfiguration (4 Pilotunternehmen, eine Organisation)

insert into public.permissions (code, description) values
  ('org.admin', 'Organisation verwalten'),
  ('company.admin', 'Firma, Features und Zugriffe verwalten'),
  ('campaign.read', 'Kampagnen, Content, Freigaben und Messwerte lesen'),
  ('campaign.write', 'Kampagnen anlegen und bearbeiten'),
  ('content.write', 'Content-Versionen erstellen, Freigaben beantragen, KI-Auftraege starten'),
  ('approval.decide', 'Freigaben erteilen oder ablehnen'),
  ('publish.execute', 'Freigegebene Inhalte veroeffentlichen'),
  ('lead.read', 'Leads und Kontaktdaten lesen'),
  ('lead.write', 'Leads bearbeiten, zuweisen, bewerten'),
  ('budget.read', 'Budgets und Kosten lesen'),
  ('budget.write', 'Budgets und Kosten pflegen'),
  ('audit.read', 'Audit-Protokoll lesen')
on conflict (code) do nothing;

insert into public.roles (code, label) values
  ('owner', 'Inhaber'),
  ('admin', 'Administrator'),
  ('marketing_manager', 'Marketing'),
  ('reviewer', 'Freigabe-Pruefer'),
  ('sales_agent', 'Vertrieb'),
  ('viewer', 'Lesend')
on conflict (code) do nothing;

insert into public.role_permissions (role_id, permission_id)
select r.id, p.id from public.roles r, public.permissions p
where (r.code = 'owner')
   or (r.code = 'admin' and p.code <> 'org.admin')
   or (r.code = 'marketing_manager' and p.code in ('campaign.read','campaign.write','content.write','lead.read','budget.read'))
   or (r.code = 'reviewer' and p.code in ('campaign.read','approval.decide','publish.execute','budget.read','audit.read'))
   or (r.code = 'sales_agent' and p.code in ('campaign.read','lead.read','lead.write'))
   or (r.code = 'viewer' and p.code in ('campaign.read'))
on conflict do nothing;

-- Pilotorganisation und Firmen (keine erfundenen Rechtsdaten: Verantwortliche Stelle bleibt zu bestaetigen)
do $$
declare v_org uuid; v_c uuid; rec record;
begin
  select id into v_org from public.organizations where legal_name = 'Wolf Pilotgruppe';
  if v_org is null then
    insert into public.organizations (legal_name, controller_reference)
    values ('Wolf Pilotgruppe', 'zu bestaetigen') returning id into v_org;
  end if;

  for rec in select * from (values
      ('wolf-smart-energy', 'Wolf Smart Energy', 'energy.pv'),
      ('wolf-mietservice', 'Wolf Mietservice', 'rental'),
      ('wolf-reinigungsservice', 'Wolf Reinigungsservice', 'cleaning'),
      ('gw-digital', 'G&W Digital', 'digital.agency')) as t(slug, name, industry)
  loop
    insert into public.companies (organization_id, name, legal_controller, industry_code, slug)
    values (v_org, rec.name, 'zu bestaetigen', rec.industry, rec.slug)
    on conflict (slug) do nothing;
    select id into v_c from public.companies where slug = rec.slug;

    insert into public.company_profiles (organization_id, company_id, version, business_model)
    values (v_org, v_c, 1, 'Noch nicht bestaetigt - bitte im Unternehmensprofil ergaenzen')
    on conflict (company_id, version) do nothing;

    -- Featureschalter: alles aus ausser Basismarketing; WSE gemaess Pilotkonfiguration
    insert into public.company_features (organization_id, company_id, feature_key, enabled, config)
    select v_org, v_c, f.key,
      case
        when f.key in ('campaigns','ai.assist') then true
        when rec.slug = 'wolf-smart-energy' and f.key in ('inbound.capture','lead.classify','lead.prioritize','human.assignment') then true
        else false end,
      case when f.key = 'lead.classify' and rec.slug = 'wolf-smart-energy' then
        jsonb_build_object('version', 'wse-pilot-v1', 'confirmed', false,
          'regions', jsonb_build_array('53757'),
          'weights', jsonb_build_object('region',30,'pv_consultation',30,'flat_roof',20,'timeframe',20),
          'note', 'Zielgebiet (PLZ) und Zeithorizontregel muessen vom zustaendigen Mitarbeiter bestaetigt werden')
      when f.key = 'lead.classify' then
        jsonb_build_object('version', 'generic-v1', 'confirmed', false, 'regions', '[]'::jsonb)
      else '{}'::jsonb end
    from (values ('campaigns'),('ai.assist'),('inbound.capture'),('lead.classify'),('lead.prioritize'),
                 ('human.assignment'),('approval.four_eyes'),
                 ('outbound.send'),('auto.followup'),('quote.binding'),('order.commit')) as f(key)
    on conflict (company_id, feature_key) do nothing;
  end loop;
end $$;

-- Gesperrte Vertriebsfunktionen fuer WSE koennen nur per Migration/Release aktiviert werden
create or replace function app.guard_locked_features() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.enabled and new.feature_key in ('outbound.send','auto.followup','quote.binding','order.commit') then
    raise exception 'Funktion % ist im Pilot gesperrt (keine autonome Kundenkommunikation/Angebotsabwicklung)', new.feature_key
      using errcode = '42501';
  end if;
  return new;
end $$;
create trigger company_features_guard before update on public.company_features
  for each row execute function app.guard_locked_features();
