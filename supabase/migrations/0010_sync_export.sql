-- 0010 Takt für Live-Verbindungen zum Kaufmännischen OS und Unternehmensdatenexport.

-- Worker-Tick feuert zusätzlich alle 5 Minuten, wenn aktive Live-Verbindungen existieren (Pull/Push-Sync).
create or replace function app.worker_tick() returns bigint
language plpgsql security definer set search_path = '' as $$
declare v_url text; v_secret text; v_need boolean;
begin
  v_need := exists (select 1 from app.jobs where state in ('queued','retry_wait','running'))
    or (extract(minute from now())::int % 5 = 0 and exists (
          select 1 from public.event_connections where status = 'active' and mode = 'live'
             and (outbound_url is not null or remote_base_url is not null)));
  if not v_need then return null; end if;
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'mso_worker_tick_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'mso_worker_secret';
  if v_url is null or v_secret is null then return null; end if;
  return net.http_post(url := v_url, headers := jsonb_build_object('Authorization', 'Bearer ' || v_secret, 'Content-Type', 'application/json'),
                       body := '{}'::jsonb, timeout_milliseconds := 55000);
end $$;
revoke all on function app.worker_tick() from public, anon, authenticated;

-- Vollständiger Datenexport einer Firma (Datenportabilität, §22). Nur Firmen-Admins; personenbezogene
-- Kontaktdaten bleiben verschlüsselt und werden je Person über privacy_export_contact ausgegeben.
create or replace function public.export_company_data(p_company uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_org uuid; v_out jsonb;
begin
  select organization_id into v_org from public.companies where id = p_company;
  perform app.require(v_org is not null and app.has_company_permission(v_org, p_company, 'company.admin'), 'Keine Berechtigung');
  v_out := jsonb_build_object(
    'exported_at', now(),
    'format', 'mso-export-1',
    'company', (select to_jsonb(c) from public.companies c where c.id = p_company),
    'profile', (select to_jsonb(p) from public.company_profiles p where p.company_id = p_company),
    'knowledge_items', (select coalesce(jsonb_agg(to_jsonb(k) - 'search_vector' order by k.created_at), '[]') from public.knowledge_items k where k.company_id = p_company),
    'strategies', (select coalesce(jsonb_agg(to_jsonb(s)), '[]') from public.strategies s where s.company_id = p_company),
    'goals', (select coalesce(jsonb_agg(to_jsonb(g)), '[]') from public.goals g where g.company_id = p_company),
    'campaigns', (select coalesce(jsonb_agg(to_jsonb(c)), '[]') from public.campaigns c where c.company_id = p_company),
    'company_channels', (select coalesce(jsonb_agg(to_jsonb(c)), '[]') from public.company_channels c where c.company_id = p_company),
    'content_assets', (select coalesce(jsonb_agg(to_jsonb(a)), '[]') from public.content_assets a where a.company_id = p_company),
    'content_versions', (select coalesce(jsonb_agg(to_jsonb(v)), '[]') from public.content_versions v where v.company_id = p_company),
    'leads', (select coalesce(jsonb_agg(to_jsonb(l)), '[]') from public.leads l where l.company_id = p_company),
    'contacts', (select coalesce(jsonb_agg(jsonb_build_object('id', k.id, 'display_name', k.display_name, 'processing_basis', k.processing_basis,
        'lifecycle_state', k.lifecycle_state, 'created_at', k.created_at)), '[]') from public.contacts k where k.company_id = p_company),
    'opportunities', (select coalesce(jsonb_agg(to_jsonb(o)), '[]') from public.opportunities o where o.company_id = p_company),
    'commercial_references', (select coalesce(jsonb_agg(to_jsonb(c)), '[]') from public.commercial_references c where c.company_id = p_company),
    'tasks', (select coalesce(jsonb_agg(to_jsonb(t)), '[]') from public.tasks t where t.company_id = p_company),
    'budgets', (select coalesce(jsonb_agg(to_jsonb(b)), '[]') from public.budgets b where b.company_id = p_company),
    'cost_events', (select coalesce(jsonb_agg(to_jsonb(c)), '[]') from public.cost_events c where c.company_id = p_company),
    'reports', (select coalesce(jsonb_agg(to_jsonb(r)), '[]') from public.reports r where r.company_id = p_company),
    'media_files', (select coalesce(jsonb_agg(to_jsonb(m)), '[]') from public.media_files m where m.company_id = p_company),
    'audit_logs', (select coalesce(jsonb_agg(to_jsonb(a) order by a.occurred_at), '[]') from public.audit_logs a where a.company_id = p_company)
  );
  perform app.audit(v_org, p_company, 'user', app.current_user_id()::text, 'company.export', 'company', p_company::text, 'success', '{}'::jsonb);
  return v_out;
end $$;
revoke all on function public.export_company_data(uuid) from public, anon;
grant execute on function public.export_company_data(uuid) to authenticated;
