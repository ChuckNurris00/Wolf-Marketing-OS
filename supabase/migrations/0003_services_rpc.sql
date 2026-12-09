-- 0003 Fachservices als RPCs. Rechte/Budget/Freigabe liegen im Code (DB), nicht im Modell.
-- Alle Funktionen: SECURITY DEFINER, leerer search_path, qualifizierte Namen, explizite Grants.

-- ---------------------------------------------------------------- Schluessel (Vault)
do $$
begin
  if not exists (select 1 from vault.secrets where name = 'mso_contact_key') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'mso_contact_key',
      'Symmetrischer Schluessel fuer Kontaktdaten (Marketing Sales OS)');
  end if;
end $$;

create or replace function app.contact_key() returns text
language sql stable security definer set search_path = '' as $$
  select decrypted_secret from vault.decrypted_secrets where name = 'mso_contact_key' limit 1
$$;

create or replace function app.encrypt_pii(p text) returns text
language sql stable security definer set search_path = '' as $$
  select case when p is null or p = '' then null
    else encode(extensions.pgp_sym_encrypt(p, app.contact_key()), 'base64') end
$$;

create or replace function app.decrypt_pii(p text) returns text
language sql stable security definer set search_path = '' as $$
  select case when p is null then null
    else extensions.pgp_sym_decrypt(decode(p, 'base64'), app.contact_key()) end
$$;

-- HMAC je Unternehmen (kein ungesalzener Hash)
create or replace function app.email_digest(p_company uuid, p_email text) returns text
language sql stable security definer set search_path = '' as $$
  select encode(extensions.hmac(lower(trim(p_email)), app.contact_key() || p_company::text, 'sha256'), 'hex')
$$;

create or replace function app.require(p_ok boolean, p_msg text) returns void
language plpgsql set search_path = '' as $$
begin
  if not coalesce(p_ok, false) then
    raise exception '%', p_msg using errcode = '42501';
  end if;
end $$;

create or replace function app.feature_enabled(p_company uuid, p_key text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select enabled from public.company_features where company_id = p_company and feature_key = p_key), false)
$$;

-- ---------------------------------------------------------------- Neue Auth-Nutzer
create or replace function app.handle_new_auth_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.users (auth_user_id, display_name)
  values (new.id, coalesce(nullif(new.raw_user_meta_data->>'display_name',''), split_part(new.email, '@', 1)))
  on conflict (auth_user_id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function app.handle_new_auth_user();

-- ---------------------------------------------------------------- Bootstrap
-- Erster Owner loest einen einmaligen Code ein (nur Hash gespeichert).
create or replace function public.bootstrap_claim(p_token text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := app.current_user_id();
  v_tok app.bootstrap_tokens;
  v_owner uuid;
begin
  perform app.require(v_user is not null, 'Nicht angemeldet');
  select * into v_tok from app.bootstrap_tokens
   where token_sha256 = encode(extensions.digest(p_token, 'sha256'), 'hex')
   for update;
  perform app.require(found, 'Code ungueltig');
  perform app.require(v_tok.consumed_at is null, 'Code bereits verwendet');
  perform app.require(v_tok.expires_at > now(), 'Code abgelaufen');
  select id into v_owner from public.roles where code = 'owner';

  insert into public.organization_memberships (organization_id, user_id, role_id, status)
  values (v_tok.organization_id, v_user, v_owner, 'active')
  on conflict (organization_id, user_id) do update set role_id = excluded.role_id, status = 'active';

  insert into public.company_memberships (organization_id, company_id, user_id, role_id, status)
  select c.organization_id, c.id, v_user, v_owner, 'active'
  from public.companies c where c.organization_id = v_tok.organization_id
  on conflict (organization_id, company_id, user_id) do update set role_id = excluded.role_id, status = 'active';

  update app.bootstrap_tokens set consumed_at = now(), consumed_by = v_user where id = v_tok.id;
  perform app.audit(v_tok.organization_id, null, 'user', v_user::text, 'bootstrap.claim', 'organization',
    v_tok.organization_id::text, 'success');
  return v_tok.organization_id;
end $$;

-- ---------------------------------------------------------------- Zugriffsverwaltung
create or replace function public.grant_company_access(p_company uuid, p_email text, p_role_code text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := app.current_user_id();
  v_org uuid;
  v_target uuid;
  v_role uuid;
  v_viewer uuid;
  v_id uuid;
begin
  select organization_id into v_org from public.companies where id = p_company;
  perform app.require(v_org is not null and app.has_company_permission(v_org, p_company, 'company.admin'),
    'Keine Berechtigung zur Zugriffsverwaltung dieser Firma');
  perform app.require(p_role_code <> 'owner', 'Owner-Rolle kann nicht vergeben werden');
  select id into v_role from public.roles where code = p_role_code;
  perform app.require(v_role is not null, 'Unbekannte Rolle');
  select u.id into v_target from public.users u join auth.users au on au.id = u.auth_user_id
   where lower(au.email) = lower(trim(p_email));
  perform app.require(v_target is not null, 'Nutzer muss sich zuerst registrieren');
  perform app.require(v_target <> v_actor, 'Eigene Rechte koennen nicht geaendert werden');
  select id into v_viewer from public.roles where code = 'viewer';
  insert into public.organization_memberships (organization_id, user_id, role_id, status, invited_by)
  values (v_org, v_target, v_viewer, 'active', v_actor)
  on conflict (organization_id, user_id) do update set status = 'active';
  insert into public.company_memberships (organization_id, company_id, user_id, role_id, status)
  values (v_org, p_company, v_target, v_role, 'active')
  on conflict (organization_id, company_id, user_id) do update set role_id = excluded.role_id, status = 'active'
  returning id into v_id;
  perform app.audit(v_org, p_company, 'user', v_actor::text, 'access.grant', 'user', v_target::text, 'success',
    jsonb_build_object('role', p_role_code));
  return v_id;
end $$;

create or replace function public.revoke_company_access(p_company uuid, p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := app.current_user_id(); v_org uuid;
begin
  select organization_id into v_org from public.companies where id = p_company;
  perform app.require(v_org is not null and app.has_company_permission(v_org, p_company, 'company.admin'),
    'Keine Berechtigung');
  perform app.require(p_user <> v_actor, 'Eigene Rechte koennen nicht entzogen werden');
  update public.company_memberships set status = 'revoked'
   where organization_id = v_org and company_id = p_company and user_id = p_user;
  perform app.audit(v_org, p_company, 'user', v_actor::text, 'access.revoke', 'user', p_user::text, 'success');
end $$;

-- ---------------------------------------------------------------- Content
create or replace function app.validate_content(p_kind text, p_body jsonb) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare r jsonb := '[]'::jsonb;
begin
  if p_kind = 'landingpage' then
    if coalesce(p_body->>'headline','') = '' then r := r || '["Ueberschrift fehlt"]'::jsonb; end if;
    if coalesce(p_body->>'cta','') = '' then r := r || '["Handlungsaufforderung (CTA) fehlt"]'::jsonb; end if;
    if coalesce(p_body#>>'{legal,imprint_url}','') = '' and coalesce(p_body#>>'{legal,imprint_text}','') = '' then
      r := r || '["Impressum fehlt"]'::jsonb; end if;
    if coalesce(p_body#>>'{legal,privacy_url}','') = '' and coalesce(p_body#>>'{legal,privacy_text}','') = '' then
      r := r || '["Datenschutzhinweis fehlt"]'::jsonb; end if;
    if coalesce(p_body#>>'{legal,responsible}','') = '' then
      r := r || '["Verantwortliche Stelle fehlt"]'::jsonb; end if;
  elsif p_kind = 'print' then
    if coalesce(p_body->>'headline','') = '' then r := r || '["Ueberschrift fehlt"]'::jsonb; end if;
    if coalesce(p_body->>'cta','') = '' then r := r || '["CTA fehlt"]'::jsonb; end if;
    if coalesce(p_body#>>'{contact,phone}','') = '' and coalesce(p_body#>>'{contact,email}','') = '' then
      r := r || '["Kontaktangabe fehlt"]'::jsonb; end if;
    if coalesce(p_body->>'tracking_code','') = '' then r := r || '["QR-Trackingcode nicht zugeordnet"]'::jsonb; end if;
    if coalesce(p_body#>>'{legal,responsible}','') = '' then
      r := r || '["Verantwortliche Stelle (V.i.S.d.P.) fehlt"]'::jsonb; end if;
  end if;
  -- Offene Platzhalter aus Vorlagen
  if p_body::text ~* '\[[^]]*(ergänzen|bestätigen|ergaenzen|bestaetigen)\]' then
    r := r || '["Offene Platzhalter [..] muessen ersetzt werden"]'::jsonb;
  end if;
  -- Verbotene, ungepruefte Versprechen (Pilot: keine Ertrags-/Preisgarantie)
  if p_body::text ~* '(garantiert|garantie|100 ?% ?(ertrag|rendite)|kostenlos[e]? ?anlage)' then
    r := r || '["Ungepruefte Garantie-/Preisaussage gefunden"]'::jsonb;
  end if;
  return r;
end $$;

create or replace function app.insert_content_version(p_org uuid, p_company uuid, p_asset uuid,
  p_body jsonb, p_origin text, p_user uuid, p_run uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_kind text; v_next int; v_id uuid; v_report jsonb;
begin
  select kind into v_kind from public.content_assets
   where organization_id = p_org and company_id = p_company and id = p_asset for update;
  perform app.require(v_kind is not null, 'Asset nicht gefunden');
  select coalesce(max(version), 0) + 1 into v_next from public.content_versions where asset_id = p_asset;
  v_report := app.validate_content(v_kind, p_body);
  insert into public.content_versions (organization_id, company_id, asset_id, version, body, sha256, origin,
     model_run_id, validation_state, validation_report, created_by)
  values (p_org, p_company, p_asset, v_next, p_body,
     encode(extensions.digest(p_body::text, 'sha256'), 'hex'), p_origin, p_run,
     case when jsonb_array_length(v_report) = 0 then 'passed' else 'failed' end, v_report, p_user)
  returning id into v_id;
  update public.content_assets set active_version_id = v_id, status = 'draft' where id = p_asset;
  return v_id;
end $$;

create or replace function public.create_asset(p_campaign uuid, p_kind text, p_name text, p_body jsonb,
  p_slug text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_user uuid := app.current_user_id(); c public.campaigns; v_asset uuid;
begin
  select * into c from public.campaigns where id = p_campaign;
  perform app.require(c.id is not null and app.has_company_permission(c.organization_id, c.company_id, 'content.write'),
    'Keine Berechtigung fuer Content dieser Kampagne');
  insert into public.content_assets (organization_id, company_id, campaign_id, kind, name)
  values (c.organization_id, c.company_id, c.id, p_kind, p_name) returning id into v_asset;
  perform app.insert_content_version(c.organization_id, c.company_id, v_asset, p_body, 'human', v_user, null);
  if p_kind = 'landingpage' then
    perform app.require(p_slug ~ '^[a-z0-9-]{3,80}$', 'Ungueltiger Slug (a-z, 0-9, -)');
    insert into public.landing_pages (organization_id, company_id, campaign_id, asset_id, slug)
    values (c.organization_id, c.company_id, c.id, v_asset, p_slug);
  end if;
  perform app.audit(c.organization_id, c.company_id, 'user', v_user::text, 'asset.create', 'content_asset',
    v_asset::text, 'success', jsonb_build_object('kind', p_kind));
  return v_asset;
end $$;

create or replace function public.create_content_version(p_asset uuid, p_body jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_user uuid := app.current_user_id(); a public.content_assets; v_id uuid;
begin
  select * into a from public.content_assets where id = p_asset;
  perform app.require(a.id is not null and app.has_company_permission(a.organization_id, a.company_id, 'content.write'),
    'Keine Berechtigung');
  v_id := app.insert_content_version(a.organization_id, a.company_id, a.id, p_body, 'human', v_user, null);
  perform app.audit(a.organization_id, a.company_id, 'user', v_user::text, 'content.version', 'content_version',
    v_id::text, 'success');
  return v_id;
end $$;

-- Aeltere Version wieder aktiv setzen (neue Version mit gleichem Inhalt -> neue Freigabe noetig)
create or replace function public.restore_content_version(p_version uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v public.content_versions;
begin
  select * into v from public.content_versions where id = p_version;
  perform app.require(v.id is not null, 'Version nicht gefunden');
  return public.create_content_version(v.asset_id, v.body);
end $$;

-- ---------------------------------------------------------------- Freigaben
create or replace function public.request_approval(p_version uuid, p_action_type text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_user uuid := app.current_user_id(); v public.content_versions; a public.content_assets;
  v_target text; v_id uuid;
begin
  select * into v from public.content_versions where id = p_version;
  perform app.require(v.id is not null and app.has_company_permission(v.organization_id, v.company_id, 'content.write'),
    'Keine Berechtigung');
  select * into a from public.content_assets where id = v.asset_id;
  perform app.require(a.active_version_id = v.id, 'Nur die aktuelle Version kann zur Freigabe');
  perform app.require(v.validation_state = 'passed', 'Version hat offene Pruefpunkte');
  if p_action_type = 'landingpage.publish' then
    perform app.require(a.kind = 'landingpage', 'Aktion passt nicht zum Asset');
    select 'landingpage:' || lp.domain || '/' || lp.slug into v_target from public.landing_pages lp where lp.asset_id = a.id;
  elsif p_action_type = 'print.release' then
    perform app.require(a.kind = 'print', 'Aktion passt nicht zum Asset');
    v_target := 'print:' || a.id::text;
  else
    perform app.require(false, 'Aktion nicht unterstuetzt');
  end if;
  -- alte offene Antraege fuer dasselbe Asset werden ersetzt
  update public.approvals ap set state = 'revoked'
   from public.content_versions cv
   where ap.content_version_id = cv.id and cv.asset_id = a.id and ap.state = 'pending';
  insert into public.approvals (organization_id, company_id, content_version_id, action_type, target_account,
     payload_digest, expires_at, requester_id)
  values (v.organization_id, v.company_id, v.id, p_action_type, v_target, v.sha256, now() + interval '14 days', v_user)
  returning id into v_id;
  update public.content_assets set status = 'review' where id = a.id;
  perform app.audit(v.organization_id, v.company_id, 'user', v_user::text, 'approval.request', 'approval',
    v_id::text, 'success', jsonb_build_object('digest', v.sha256, 'target', v_target));
  return v_id;
end $$;

create or replace function public.decide_approval(p_approval uuid, p_decision text, p_comment text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_user uuid := app.current_user_id(); ap public.approvals; v_self boolean; v public.content_versions;
begin
  select * into ap from public.approvals where id = p_approval for update;
  perform app.require(ap.id is not null and app.has_company_permission(ap.organization_id, ap.company_id, 'approval.decide'),
    'Keine Freigabeberechtigung');
  perform app.require(ap.state = 'pending', 'Freigabe ist nicht offen');
  perform app.require(p_decision in ('approved','rejected'), 'Ungueltige Entscheidung');
  if ap.expires_at <= now() then
    update public.approvals set state = 'expired' where id = ap.id;
    perform app.require(false, 'Freigabe abgelaufen');
  end if;
  v_self := ap.requester_id = v_user;
  if v_self and app.feature_enabled(ap.company_id, 'approval.four_eyes') then
    perform app.audit(ap.organization_id, ap.company_id, 'user', v_user::text, 'approval.decide', 'approval',
      ap.id::text, 'denied', '{"reason":"four_eyes"}');
    perform app.require(false, 'Vier-Augen-Prinzip aktiv: Antragsteller darf nicht selbst freigeben');
  end if;
  select * into v from public.content_versions where id = ap.content_version_id;
  perform app.require(v.sha256 = ap.payload_digest, 'Inhalt hat sich geaendert');
  update public.approvals set state = p_decision, decision_by = v_user, decided_at = now(),
    decision_comment = p_comment, self_approved = v_self where id = ap.id;
  update public.content_assets set status = case when p_decision = 'approved' then 'approved' else 'draft' end
   where id = v.asset_id and active_version_id = v.id;
  perform app.audit(ap.organization_id, ap.company_id, 'user', v_user::text, 'approval.' || p_decision, 'approval',
    ap.id::text, 'success', jsonb_build_object('self_approved', v_self, 'digest', ap.payload_digest));
end $$;

-- ---------------------------------------------------------------- Veroeffentlichung
create or replace function public.publish_landing_page(p_landing_page uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_user uuid := app.current_user_id(); lp public.landing_pages; a public.content_assets;
  v public.content_versions; ap public.approvals;
begin
  select * into lp from public.landing_pages where id = p_landing_page for update;
  perform app.require(lp.id is not null and app.has_company_permission(lp.organization_id, lp.company_id, 'publish.execute'),
    'Keine Veroeffentlichungsberechtigung');
  select * into a from public.content_assets where id = lp.asset_id;
  select * into v from public.content_versions where id = a.active_version_id;
  select * into ap from public.approvals
   where content_version_id = v.id and action_type = 'landingpage.publish' and state = 'approved'
     and payload_digest = v.sha256 and target_account = 'landingpage:' || lp.domain || '/' || lp.slug
     and expires_at > now()
   order by decided_at desc limit 1 for update;
  perform app.require(ap.id is not null, 'Keine gueltige Freigabe fuer genau diese Version und dieses Ziel');
  -- Freigabe bleibt an Version gebunden; Re-Publish derselben Version nutzt dieselbe Freigabe
  update public.approvals set state = 'consumed', consumed_at = now() where id = ap.id;
  update public.landing_pages set status = 'published', published_version_id = v.id,
    published_approval_id = ap.id, published_at = now() where id = lp.id;
  update public.content_assets set status = 'published' where id = a.id;
  perform app.audit(lp.organization_id, lp.company_id, 'user', v_user::text, 'landingpage.publish', 'landing_page',
    lp.id::text, 'success', jsonb_build_object('version', v.version, 'digest', v.sha256, 'approval', ap.id));
end $$;

create or replace function public.unpublish_landing_page(p_landing_page uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_user uuid := app.current_user_id(); lp public.landing_pages;
begin
  select * into lp from public.landing_pages where id = p_landing_page for update;
  perform app.require(lp.id is not null and app.has_company_permission(lp.organization_id, lp.company_id, 'publish.execute'),
    'Keine Berechtigung');
  update public.landing_pages set status = 'unpublished' where id = lp.id;
  perform app.audit(lp.organization_id, lp.company_id, 'user', v_user::text, 'landingpage.unpublish', 'landing_page',
    lp.id::text, 'success');
end $$;

-- ---------------------------------------------------------------- Tracking
create or replace function public.create_tracking_link(p_landing_page uuid, p_channel text default 'print',
  p_variant text default null)
returns text language plpgsql security definer set search_path = '' as $$
declare v_user uuid := app.current_user_id(); lp public.landing_pages; v_code text;
begin
  select * into lp from public.landing_pages where id = p_landing_page;
  perform app.require(lp.id is not null and app.has_company_permission(lp.organization_id, lp.company_id, 'campaign.write'),
    'Keine Berechtigung');
  loop
    v_code := substr(translate(encode(extensions.gen_random_bytes(12), 'base64'), '+/=', 'xyz'), 1, 8);
    exit when not exists (select 1 from public.tracking_links where public_code = v_code);
  end loop;
  insert into public.tracking_links (organization_id, company_id, campaign_id, landing_page_id, channel,
    public_code, variant_key)
  values (lp.organization_id, lp.company_id, lp.campaign_id, lp.id, p_channel, v_code, p_variant);
  perform app.audit(lp.organization_id, lp.company_id, 'user', v_user::text, 'tracking.create', 'tracking_link',
    v_code, 'success');
  return v_code;
end $$;

create or replace function public.set_tracking_link_status(p_code text, p_status text)
returns void language plpgsql security definer set search_path = '' as $$
declare t public.tracking_links;
begin
  select * into t from public.tracking_links where public_code = p_code;
  perform app.require(t.id is not null and app.has_company_permission(t.organization_id, t.company_id, 'campaign.write'),
    'Keine Berechtigung');
  update public.tracking_links set status = p_status where id = t.id;
end $$;

-- Oeffentlich: QR-Code aufloesen. Kein Open Redirect: Ziel ist immer eine eigene Landingpage.
create or replace function public.resolve_tracking_code(p_code text, p_is_test boolean default false)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare t public.tracking_links; lp public.landing_pages;
begin
  select * into t from public.tracking_links where public_code = p_code;
  if t.id is null or t.status <> 'active' then return jsonb_build_object('ok', false); end if;
  select * into lp from public.landing_pages where id = t.landing_page_id;
  if lp.status <> 'published' then return jsonb_build_object('ok', false); end if;
  insert into public.tracking_events (organization_id, company_id, campaign_id, landing_page_id, tracking_link_id, kind, is_test)
  values (t.organization_id, t.company_id, t.campaign_id, lp.id, t.id, 'qr_scan', coalesce(p_is_test, false));
  return jsonb_build_object('ok', true, 'slug', lp.slug);
end $$;

-- Oeffentlich: veroeffentlichte Landingpage lesen (nur freigegebene Version)
create or replace function public.public_landing_page(p_slug text, p_track boolean default true)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare lp public.landing_pages; v public.content_versions; c public.companies;
begin
  select * into lp from public.landing_pages where slug = p_slug and domain = 'default' and status = 'published';
  if lp.id is null then return null; end if;
  select * into v from public.content_versions where id = lp.published_version_id;
  select * into c from public.companies where id = lp.company_id;
  if p_track then
    insert into public.tracking_events (organization_id, company_id, campaign_id, landing_page_id, kind)
    values (lp.organization_id, lp.company_id, lp.campaign_id, lp.id, 'page_view');
  end if;
  return jsonb_build_object('slug', lp.slug, 'company', c.name, 'version', v.version, 'body', v.body);
end $$;

-- ---------------------------------------------------------------- Lead-Scoring (deterministisch)
-- Pilotregel: Region 30, PV-Beratung 30, Flachdach 20, Zeithorizont 20.
-- Score = Punkte bekannter Kriterien / bekannte Max-Punkte * 100; Coverage = bekannte Max / 100.
-- Coverage < 0.6 -> "daten_ergaenzen". Fehlende Angaben werden nicht als negativ gewertet.
create or replace function app.score_lead(p_config jsonb, p_req jsonb) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare
  w_region int := coalesce((p_config#>>'{weights,region}')::int, 30);
  w_pv int := coalesce((p_config#>>'{weights,pv_consultation}')::int, 30);
  w_roof int := coalesce((p_config#>>'{weights,flat_roof}')::int, 20);
  w_time int := coalesce((p_config#>>'{weights,timeframe}')::int, 20);
  known int := 0; pts numeric := 0; total int;
  reasons jsonb := '[]'::jsonb; missing jsonb := '[]'::jsonb;
  plz text := nullif(trim(coalesce(p_req->>'postal_code','')), '');
  pv text := nullif(p_req->>'pv_consultation', '');
  roof text := nullif(p_req->>'flat_roof', '');
  tf text := nullif(p_req->>'timeframe', '');
  v_score numeric; v_cov numeric; v_prio text;
begin
  total := w_region + w_pv + w_roof + w_time;
  if plz is not null and plz ~ '^[0-9]{5}$' then
    known := known + w_region;
    if p_config->'regions' ? plz then
      pts := pts + w_region; reasons := reasons || jsonb_build_object('criterion','region','points',w_region,'text','PLZ ' || plz || ' im Zielgebiet');
    else
      reasons := reasons || jsonb_build_object('criterion','region','points',0,'text','PLZ ' || plz || ' ausserhalb des Zielgebiets');
    end if;
  else missing := missing || '"postal_code"'::jsonb; end if;

  if pv in ('ja','nein','nur_info') then
    known := known + w_pv;
    if pv = 'ja' then pts := pts + w_pv; reasons := reasons || jsonb_build_object('criterion','pv_consultation','points',w_pv,'text','PV-Beratung ausdruecklich gewuenscht');
    elsif pv = 'nur_info' then pts := pts + w_pv / 2.0; reasons := reasons || jsonb_build_object('criterion','pv_consultation','points',w_pv/2.0,'text','Zunaechst nur Information gewuenscht');
    else reasons := reasons || jsonb_build_object('criterion','pv_consultation','points',0,'text','Keine Beratung gewuenscht'); end if;
  else missing := missing || '"pv_consultation"'::jsonb; end if;

  if roof in ('ja','nein') then
    known := known + w_roof;
    if roof = 'ja' then pts := pts + w_roof; reasons := reasons || jsonb_build_object('criterion','flat_roof','points',w_roof,'text','Flachdach laut Selbstauskunft (keine technische Pruefung)');
    else reasons := reasons || jsonb_build_object('criterion','flat_roof','points',0,'text','Kein Flachdach laut Selbstauskunft'); end if;
  else missing := missing || '"flat_roof"'::jsonb; end if;

  if tf in ('0-6','6-12','12+') then
    known := known + w_time;
    if tf = '0-6' then pts := pts + w_time; reasons := reasons || jsonb_build_object('criterion','timeframe','points',w_time,'text','Umsetzung innerhalb von 6 Monaten');
    elsif tf = '6-12' then pts := pts + w_time / 2.0; reasons := reasons || jsonb_build_object('criterion','timeframe','points',w_time/2.0,'text','Umsetzung in 6-12 Monaten');
    else reasons := reasons || jsonb_build_object('criterion','timeframe','points',0,'text','Umsetzung spaeter als 12 Monate'); end if;
  else missing := missing || '"timeframe"'::jsonb; end if;

  v_cov := round(known::numeric / total, 4);
  if known = 0 then v_score := null; else v_score := round(pts / known * 100); end if;
  if v_cov < 0.6 then v_prio := 'daten_ergaenzen';
  elsif v_score >= 70 then v_prio := 'hoch';
  elsif v_score >= 40 then v_prio := 'mittel';
  else v_prio := 'niedrig'; end if;
  return jsonb_build_object('version', coalesce(p_config->>'version','wse-pilot-v1'), 'score', v_score,
    'coverage', v_cov, 'priority', v_prio, 'reasons', reasons, 'missing', missing);
end $$;

-- ---------------------------------------------------------------- Oeffentliche Lead-Annahme
create or replace function public.submit_lead(p_slug text, p_payload jsonb, p_tracking_code text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  lp public.landing_pages; t public.tracking_links; v_contact uuid; v_lead uuid; v_digest text;
  v_email text := lower(trim(coalesce(p_payload->>'email','')));
  v_name text := trim(coalesce(p_payload->>'name',''));
  v_req jsonb; v_cfg jsonb; v_score jsonb; v_dedupe text; v_test boolean; v_recent int;
begin
  if octet_length(p_payload::text) > 8000 then return jsonb_build_object('ok', false, 'error', 'too_large'); end if;
  if coalesce(p_payload->>'website','') <> '' then return jsonb_build_object('ok', true); end if; -- Honeypot: still verwerfen
  select * into lp from public.landing_pages where slug = p_slug and domain = 'default' and status = 'published';
  if lp.id is null then return jsonb_build_object('ok', false, 'error', 'not_found'); end if;
  if not app.feature_enabled(lp.company_id, 'inbound.capture') then
    return jsonb_build_object('ok', false, 'error', 'disabled'); end if;
  if length(v_name) < 2 or length(v_name) > 120 then return jsonb_build_object('ok', false, 'error', 'name'); end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(v_email) > 200 then
    return jsonb_build_object('ok', false, 'error', 'email'); end if;
  if coalesce((p_payload->>'privacy_ack')::boolean, false) is not true then
    return jsonb_build_object('ok', false, 'error', 'privacy'); end if;
  -- Schutz gegen Flut: max. 40 Anfragen je Landingpage in 10 Minuten
  select count(*) into v_recent from public.leads where landing_page_id = lp.id and created_at > now() - interval '10 minutes';
  if v_recent >= 40 then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;

  v_test := v_email ~ '@example\.(com|org|net)$';
  if p_tracking_code is not null then
    select * into t from public.tracking_links where public_code = p_tracking_code and landing_page_id = lp.id;
  end if;
  v_req := jsonb_strip_nulls(jsonb_build_object(
    'postal_code', nullif(trim(p_payload->>'postal_code'),''),
    'pv_consultation', nullif(p_payload->>'pv_consultation',''),
    'flat_roof', nullif(p_payload->>'flat_roof',''),
    'owner', nullif(p_payload->>'owner',''),
    'timeframe', nullif(p_payload->>'timeframe',''),
    'message', left(nullif(trim(p_payload->>'message'),''), 2000),
    'landing_version', (select version from public.content_versions where id = lp.published_version_id)));
  v_digest := app.email_digest(lp.company_id, v_email);
  v_dedupe := encode(extensions.digest(v_digest || ':' || lp.campaign_id::text || ':' || to_char(now() at time zone 'UTC','YYYY-MM-DD'), 'sha256'), 'hex');
  if exists (select 1 from public.leads where company_id = lp.company_id and dedupe_key = v_dedupe) then
    return jsonb_build_object('ok', true, 'duplicate', true);
  end if;

  select id into v_contact from public.contacts
   where company_id = lp.company_id and email_lookup_digest = v_digest and lifecycle_state = 'active' limit 1;
  if v_contact is null then
    insert into public.contacts (organization_id, company_id, display_name, email_ciphertext, email_lookup_digest,
      phone_ciphertext, postal_code, processing_basis, marketing_opt_in, is_test)
    values (lp.organization_id, lp.company_id, v_name, app.encrypt_pii(v_email), v_digest,
      app.encrypt_pii(nullif(trim(p_payload->>'phone'),'')), v_req->>'postal_code', 'inquiry',
      coalesce((p_payload->>'marketing_opt_in')::boolean, false), v_test)
    returning id into v_contact;
  else
    update public.contacts set marketing_opt_in = marketing_opt_in or coalesce((p_payload->>'marketing_opt_in')::boolean, false)
     where id = v_contact;
  end if;

  insert into public.leads (organization_id, company_id, contact_id, campaign_id, landing_page_id, tracking_link_id,
    request, source_kind, dedupe_key, is_test)
  values (lp.organization_id, lp.company_id, v_contact, lp.campaign_id, lp.id, t.id, v_req, 'landingpage', v_dedupe, v_test)
  returning id into v_lead;

  insert into public.tracking_events (organization_id, company_id, campaign_id, landing_page_id, tracking_link_id, kind, is_test)
  values (lp.organization_id, lp.company_id, lp.campaign_id, lp.id, t.id, 'form_submit', v_test);

  if app.feature_enabled(lp.company_id, 'lead.classify') then
    select config into v_cfg from public.company_features where company_id = lp.company_id and feature_key = 'lead.classify';
    v_score := app.score_lead(v_cfg, v_req);
    insert into public.lead_scores (organization_id, company_id, lead_id, scoring_version, score, coverage, priority,
      reasons, missing_fields)
    values (lp.organization_id, lp.company_id, v_lead, v_score->>'version', (v_score->>'score')::smallint,
      (v_score->>'coverage')::numeric, v_score->>'priority', v_score->'reasons', v_score->'missing');
    if app.feature_enabled(lp.company_id, 'lead.prioritize') then
      update public.leads set priority = v_score->>'priority' where id = v_lead;
    end if;
  end if;
  perform app.audit(lp.organization_id, lp.company_id, 'public', 'landingpage:' || lp.slug, 'lead.create', 'lead',
    v_lead::text, 'success', jsonb_build_object('test', v_test));
  return jsonb_build_object('ok', true);
end $$;

-- Mitarbeiter: Kontaktdaten entschluesselt anzeigen (auditiert)
create or replace function public.lead_contact(p_lead uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_user uuid := app.current_user_id(); l public.leads; c public.contacts;
begin
  select * into l from public.leads where id = p_lead;
  perform app.require(l.id is not null and app.has_company_permission(l.organization_id, l.company_id, 'lead.read'),
    'Keine Berechtigung');
  select * into c from public.contacts where id = l.contact_id;
  perform app.audit(l.organization_id, l.company_id, 'user', v_user::text, 'contact.reveal', 'contact', c.id::text, 'success');
  return jsonb_build_object('name', c.display_name, 'email', app.decrypt_pii(c.email_ciphertext),
    'phone', app.decrypt_pii(c.phone_ciphertext), 'postal_code', c.postal_code,
    'marketing_opt_in', c.marketing_opt_in, 'is_test', c.is_test);
end $$;

-- Manuelle Neubewertung (z.B. nach ergaenzten Daten); neuer unveraenderlicher Snapshot
create or replace function public.rescore_lead(p_lead uuid, p_updates jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_user uuid := app.current_user_id(); l public.leads; v_cfg jsonb; v_req jsonb; v_score jsonb;
begin
  select * into l from public.leads where id = p_lead for update;
  perform app.require(l.id is not null and app.has_company_permission(l.organization_id, l.company_id, 'lead.write'),
    'Keine Berechtigung');
  perform app.require(app.feature_enabled(l.company_id, 'lead.classify'), 'Leadklassifizierung ist fuer diese Firma deaktiviert');
  v_req := l.request || jsonb_strip_nulls(jsonb_build_object(
    'postal_code', nullif(p_updates->>'postal_code',''), 'pv_consultation', nullif(p_updates->>'pv_consultation',''),
    'flat_roof', nullif(p_updates->>'flat_roof',''), 'timeframe', nullif(p_updates->>'timeframe','')));
  select config into v_cfg from public.company_features where company_id = l.company_id and feature_key = 'lead.classify';
  v_score := app.score_lead(v_cfg, v_req);
  update public.leads set request = v_req,
    priority = case when app.feature_enabled(l.company_id, 'lead.prioritize') then v_score->>'priority' else priority end
   where id = l.id;
  insert into public.lead_scores (organization_id, company_id, lead_id, scoring_version, score, coverage, priority,
    reasons, missing_fields, reviewed_by)
  values (l.organization_id, l.company_id, l.id, v_score->>'version', (v_score->>'score')::smallint,
    (v_score->>'coverage')::numeric, v_score->>'priority', v_score->'reasons', v_score->'missing', v_user);
  perform app.audit(l.organization_id, l.company_id, 'user', v_user::text, 'lead.rescore', 'lead', l.id::text, 'success');
  return v_score;
end $$;

-- ---------------------------------------------------------------- Kosten
create or replace function public.record_cost(p_company uuid, p_campaign uuid, p_provider text, p_usage_key text,
  p_category text, p_amount_micros bigint, p_state text, p_description text, p_evidence_url text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_user uuid := app.current_user_id(); v_org uuid; v_id uuid;
begin
  select organization_id into v_org from public.companies where id = p_company;
  perform app.require(v_org is not null and app.has_company_permission(v_org, p_company, 'budget.write'),
    'Keine Berechtigung fuer Kosten');
  perform app.require(p_state in ('estimated','accrued','confirmed','reversed'), 'Ungueltiger Kostenstatus');
  insert into public.cost_events (organization_id, company_id, campaign_id, provider, provider_usage_key, category,
    amount_micros, state, description, evidence_url, recorded_by)
  values (v_org, p_company, p_campaign, p_provider, p_usage_key, p_category, p_amount_micros, p_state,
    p_description, p_evidence_url, v_user)
  returning id into v_id;
  perform app.audit(v_org, p_company, 'user', v_user::text, 'cost.record', 'cost_event', v_id::text, 'success',
    jsonb_build_object('amount_micros', p_amount_micros, 'state', p_state));
  return v_id;
end $$;

-- Verbrauch eines Budgets: gebuchte Kosten + offene Reservierungen
create or replace function app.budget_usage(p_budget uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'spent', coalesce((select sum(ce.amount_micros) from public.cost_events ce
       where ce.company_id = b.company_id and ce.observed_at >= b.period_start and ce.observed_at < b.period_end
         and ce.state in ('accrued','confirmed','reversed')
         and (b.campaign_id is null or ce.campaign_id = b.campaign_id)
         and (b.category = 'total' or ce.category = b.category)), 0),
    'reserved', coalesce((select sum(r.amount_micros) from public.budget_reservations r
       where r.budget_id = b.id and r.state in ('reserved','unknown')), 0),
    'limit', b.limit_micros)
  from public.budgets b where b.id = p_budget
$$;

create or replace function public.budget_overview(p_company uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_org uuid;
begin
  select organization_id into v_org from public.companies where id = p_company;
  perform app.require(v_org is not null and app.has_company_permission(v_org, p_company, 'budget.read'), 'Keine Berechtigung');
  return coalesce((select jsonb_agg(jsonb_build_object('id', b.id, 'campaign_id', b.campaign_id, 'category', b.category,
      'mode', b.mode, 'currency', b.currency, 'period_start', b.period_start, 'period_end', b.period_end)
      || app.budget_usage(b.id) order by b.created_at)
    from public.budgets b where b.company_id = p_company), '[]'::jsonb);
end $$;

-- ---------------------------------------------------------------- Jobs (Runtime)
create or replace function public.enqueue_job(p_campaign uuid, p_kind text, p_input jsonb,
  p_estimated_micros bigint, p_logical_key text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_user uuid := app.current_user_id(); c public.campaigns; v_job uuid; v_budget public.budgets;
  v_use jsonb; v_key text;
begin
  select * into c from public.campaigns where id = p_campaign;
  perform app.require(c.id is not null and app.has_company_permission(c.organization_id, c.company_id, 'content.write'),
    'Keine Berechtigung');
  perform app.require(app.feature_enabled(c.company_id, 'ai.assist'), 'KI-Unterstuetzung ist fuer diese Firma deaktiviert');
  perform app.require(p_estimated_micros > 0, 'Kostenschaetzung fehlt');
  -- Passendes hartes KI-Budget (Kampagne vor Firma)
  select * into v_budget from public.budgets b
   where b.company_id = c.company_id and b.category in ('ai','total') and now() >= b.period_start and now() < b.period_end
     and (b.campaign_id = c.id or b.campaign_id is null)
   order by (b.campaign_id is not null) desc, (b.category = 'ai') desc limit 1 for update;
  perform app.require(v_budget.id is not null, 'Kein aktives KI-Budget hinterlegt');
  v_use := app.budget_usage(v_budget.id);
  if v_budget.mode = 'hard' then
    perform app.require((v_use->>'spent')::bigint + (v_use->>'reserved')::bigint + p_estimated_micros <= v_budget.limit_micros,
      'Budgetgrenze wuerde ueberschritten');
  end if;
  v_key := coalesce(p_logical_key, p_kind || ':' || gen_random_uuid()::text);
  insert into app.jobs (organization_id, company_id, campaign_id, requester_id, kind, goal, input, policy_snapshot, logical_key)
  values (c.organization_id, c.company_id, c.id, v_user, p_kind, p_kind, p_input,
    jsonb_build_object('budget_id', v_budget.id, 'estimate_micros', p_estimated_micros), v_key)
  on conflict (company_id, logical_key) do nothing
  returning id into v_job;
  if v_job is null then
    select id into v_job from app.jobs where company_id = c.company_id and logical_key = v_key;
    return v_job;
  end if;
  insert into public.budget_reservations (organization_id, company_id, budget_id, job_id, logical_operation_id,
    amount_micros, currency)
  values (c.organization_id, c.company_id, v_budget.id, v_job, 'job:' || v_job::text, p_estimated_micros, v_budget.currency);
  perform app.audit(c.organization_id, c.company_id, 'user', v_user::text, 'job.enqueue', 'job', v_job::text, 'success',
    jsonb_build_object('kind', p_kind, 'estimate_micros', p_estimated_micros));
  return v_job;
end $$;

create or replace function public.list_jobs(p_company uuid, p_campaign uuid default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_org uuid;
begin
  select organization_id into v_org from public.companies where id = p_company;
  perform app.require(v_org is not null and app.has_company_permission(v_org, p_company, 'campaign.read'), 'Keine Berechtigung');
  return coalesce((select jsonb_agg(jsonb_build_object('id', j.id, 'kind', j.kind, 'state', j.state, 'campaign_id', j.campaign_id,
      'attempts', j.attempts, 'error', j.error, 'output_summary', j.output->'summary', 'created_at', j.created_at,
      'updated_at', j.updated_at, 'cancel_requested', j.cancel_requested_at is not null) order by j.created_at desc)
    from (select * from app.jobs where company_id = p_company and (p_campaign is null or campaign_id = p_campaign)
          order by created_at desc limit 50) j), '[]'::jsonb);
end $$;

create or replace function public.cancel_job(p_job uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare j app.jobs; v_user uuid := app.current_user_id();
begin
  select * into j from app.jobs where id = p_job for update;
  perform app.require(j.id is not null and app.has_company_permission(j.organization_id, j.company_id, 'content.write'), 'Keine Berechtigung');
  if j.state in ('queued','retry_wait','blocked') then
    update app.jobs set state = 'cancelled', cancel_requested_at = now() where id = j.id;
    update public.budget_reservations set state = 'released' where job_id = j.id and state = 'reserved';
  elsif j.state = 'running' then
    update app.jobs set cancel_requested_at = now() where id = j.id;
  end if;
  perform app.audit(j.organization_id, j.company_id, 'user', v_user::text, 'job.cancel', 'job', j.id::text, 'success');
end $$;

-- Worker-RPCs (nur service_role). Lease mit Fencing-Token; abgelaufene Leases werden neu vergeben.
create or replace function public.worker_claim_job(p_worker text, p_lease_seconds int default 120)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare j app.jobs; v_ctx jsonb;
begin
  -- Abgelaufene Leases: Versuch zaehlt, danach Dead Letter
  update app.jobs set state = case when attempts >= max_attempts then 'dead_letter' else 'retry_wait' end,
    lease_owner = null, lease_token = null, run_after = now()
   where state = 'running' and lease_expires_at < now();
  update public.budget_reservations r set state = 'unknown'
   from app.jobs jj where r.job_id = jj.id and jj.state = 'dead_letter' and r.state = 'reserved';

  select * into j from app.jobs
   where state in ('queued','retry_wait') and run_after <= now() and cancel_requested_at is null
   order by priority, created_at for update skip locked limit 1;
  if j.id is null then return null; end if;
  update app.jobs set state = 'running', attempts = attempts + 1, lease_owner = p_worker,
    lease_token = gen_random_uuid(), lease_expires_at = now() + make_interval(secs => p_lease_seconds)
   where id = j.id returning * into j;
  select jsonb_build_object(
    'company', (select jsonb_build_object('name', c.name, 'legal_controller', c.legal_controller) from public.companies c where c.id = j.company_id),
    'profile', (select jsonb_build_object('business_model', p.business_model, 'website_url', p.website_url, 'brand', p.brand)
                from public.company_profiles p where p.company_id = j.company_id order by version desc limit 1),
    'campaign', (select jsonb_build_object('name', ca.name, 'objective', ca.objective, 'audience', ca.audience, 'briefing', ca.briefing)
                from public.campaigns ca where ca.id = j.campaign_id),
    'features', (select jsonb_object_agg(f.feature_key, f.enabled) from public.company_features f where f.company_id = j.company_id),
    'current_body', (select cv.body from public.content_assets a join public.content_versions cv on cv.id = a.active_version_id
                     where a.organization_id = j.organization_id and a.company_id = j.company_id
                       and a.id = (case when j.input ? 'asset_id' then (j.input->>'asset_id')::uuid end))
  ) into v_ctx;
  return jsonb_build_object('id', j.id, 'kind', j.kind, 'input', j.input, 'attempt', j.attempts,
    'lease_token', j.lease_token, 'company_id', j.company_id, 'organization_id', j.organization_id,
    'campaign_id', j.campaign_id, 'policy', j.policy_snapshot, 'context', v_ctx);
end $$;

create or replace function public.worker_complete_job(p_job uuid, p_lease_token uuid, p_worker text, p_output jsonb,
  p_usage jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare j app.jobs; v_run uuid; v_version uuid; v_cost bigint := coalesce((p_usage->>'cost_micros')::bigint, 0);
  v_res public.budget_reservations;
begin
  select * into j from app.jobs where id = p_job for update;
  if j.id is null or j.state <> 'running' or j.lease_token is distinct from p_lease_token then
    return jsonb_build_object('ok', false, 'error', 'lease_lost');
  end if;
  insert into app.job_runs (organization_id, company_id, job_id, attempt, worker_id, provider, model, input_tokens,
    output_tokens, outcome, started_at)
  values (j.organization_id, j.company_id, j.id, j.attempts, p_worker, p_usage->>'provider', p_usage->>'model',
    (p_usage->>'input_tokens')::int, (p_usage->>'output_tokens')::int, 'succeeded', j.updated_at)
  returning id into v_run;
  if j.kind = 'content.draft_copy' and p_output ? 'body' and j.input ? 'asset_id' then
    v_version := app.insert_content_version(j.organization_id, j.company_id, (j.input->>'asset_id')::uuid,
      p_output->'body', 'ai', j.requester_id, v_run);
  end if;
  select * into v_res from public.budget_reservations where job_id = j.id for update;
  if v_cost > 0 then
    insert into public.cost_events (organization_id, company_id, campaign_id, reservation_id, job_id, provider,
      provider_usage_key, category, amount_micros, state, description, original_amount, original_currency, fx_rate, fx_source)
    values (j.organization_id, j.company_id, j.campaign_id, v_res.id, j.id, coalesce(p_usage->>'provider','unknown'),
      coalesce(p_usage->>'request_id', 'job:' || j.id::text || ':' || j.attempts), 'ai', v_cost, 'accrued',
      'KI-Auftrag ' || j.kind || ' (' || coalesce(p_usage->>'model','?') || ', geschaetzt aus Tokenverbrauch)',
      (p_usage->>'original_amount')::numeric, p_usage->>'original_currency', (p_usage->>'fx_rate')::numeric, p_usage->>'fx_source')
    on conflict (company_id, provider, provider_usage_key) do nothing;
  end if;
  update public.budget_reservations set state = 'settled', reconciled_at = now(), provider_reference = p_usage->>'request_id'
   where id = v_res.id;
  update app.jobs set state = 'succeeded', output = p_output || jsonb_build_object('content_version_id', v_version),
    lease_token = null, lease_owner = null where id = j.id;
  perform app.audit(j.organization_id, j.company_id, 'worker', p_worker, 'job.succeeded', 'job', j.id::text, 'success',
    jsonb_build_object('cost_micros', v_cost));
  return jsonb_build_object('ok', true, 'content_version_id', v_version);
end $$;

create or replace function public.worker_fail_job(p_job uuid, p_lease_token uuid, p_worker text, p_error jsonb,
  p_retryable boolean, p_blocked boolean default false)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare j app.jobs; v_state text;
begin
  select * into j from app.jobs where id = p_job for update;
  if j.id is null or j.state <> 'running' or j.lease_token is distinct from p_lease_token then
    return jsonb_build_object('ok', false, 'error', 'lease_lost');
  end if;
  v_state := case when p_blocked then 'blocked'
                  when p_retryable and j.attempts < j.max_attempts then 'retry_wait'
                  when p_retryable then 'dead_letter'
                  else 'failed' end;
  insert into app.job_runs (organization_id, company_id, job_id, attempt, worker_id, outcome, error, started_at)
  values (j.organization_id, j.company_id, j.id, j.attempts, p_worker, case when p_blocked then 'blocked' else 'failed' end,
    p_error, j.updated_at);
  update app.jobs set state = v_state, error = p_error, lease_token = null, lease_owner = null,
    run_after = now() + make_interval(secs => 30 * power(2, j.attempts)::int) where id = j.id;
  if v_state in ('failed','blocked') then
    update public.budget_reservations set state = 'released' where job_id = j.id and state = 'reserved';
  elsif v_state = 'dead_letter' then
    update public.budget_reservations set state = 'unknown' where job_id = j.id and state = 'reserved';
  end if;
  perform app.audit(j.organization_id, j.company_id, 'worker', p_worker, 'job.' || v_state, 'job', j.id::text, 'failed', p_error);
  return jsonb_build_object('ok', true, 'state', v_state);
end $$;

-- Blockierte Jobs (z.B. fehlender API-Key) wieder einreihen
create or replace function public.retry_job(p_job uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare j app.jobs; v_user uuid := app.current_user_id(); v_b uuid;
begin
  select * into j from app.jobs where id = p_job for update;
  perform app.require(j.id is not null and app.has_company_permission(j.organization_id, j.company_id, 'content.write'), 'Keine Berechtigung');
  perform app.require(j.state in ('blocked','failed','dead_letter'), 'Job ist nicht wiederholbar');
  update app.jobs set state = 'queued', attempts = 0, error = null, run_after = now() where id = j.id;
  update public.budget_reservations set state = 'reserved' where job_id = j.id and state in ('released','unknown');
  perform app.audit(j.organization_id, j.company_id, 'user', v_user::text, 'job.retry', 'job', j.id::text, 'success');
end $$;

-- ---------------------------------------------------------------- Bericht
create or replace function public.campaign_report(p_campaign uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare c public.campaigns; v_leads int; v_cost bigint; v_est bigint; r jsonb;
begin
  select * into c from public.campaigns where id = p_campaign;
  perform app.require(c.id is not null and app.has_company_permission(c.organization_id, c.company_id, 'campaign.read'), 'Keine Berechtigung');
  select count(*) into v_leads from public.leads where campaign_id = c.id and not is_test;
  select coalesce(sum(amount_micros),0) into v_cost from public.cost_events
   where campaign_id = c.id and state in ('accrued','confirmed','reversed');
  select coalesce(sum(amount_micros),0) into v_est from public.cost_events where campaign_id = c.id and state = 'estimated';
  r := jsonb_build_object(
    'generated_at', now(),
    'qr_scans', (select count(*) from public.tracking_events where campaign_id = c.id and kind = 'qr_scan' and not is_test),
    'page_views', (select count(*) from public.tracking_events where campaign_id = c.id and kind = 'page_view' and not is_test),
    'submissions', (select count(*) from public.tracking_events where campaign_id = c.id and kind = 'form_submit' and not is_test),
    'test_events', (select count(*) from public.tracking_events where campaign_id = c.id and is_test),
    'leads', v_leads,
    'test_leads', (select count(*) from public.leads where campaign_id = c.id and is_test),
    'leads_by_priority', coalesce((select jsonb_object_agg(priority, n) from (select priority, count(*) n from public.leads
        where campaign_id = c.id and not is_test group by priority) x), '{}'::jsonb),
    'leads_by_status', coalesce((select jsonb_object_agg(status, n) from (select status, count(*) n from public.leads
        where campaign_id = c.id and not is_test group by status) x), '{}'::jsonb),
    'outcomes', coalesce((select jsonb_object_agg(outcome, n) from (select outcome, count(*) n from public.leads
        where campaign_id = c.id and not is_test and outcome is not null group by outcome) x), '{}'::jsonb),
    'cost_booked_micros', v_cost,
    'cost_estimated_micros', v_est,
    'cost_per_lead_micros', case when v_leads > 0 and v_cost > 0 then v_cost / v_leads else null end,
    'revenue', null,
    'revenue_note', 'Umsatz noch nicht verfuegbar: kaufmaennisches OS nicht angebunden');
  return r;
end $$;

-- ---------------------------------------------------------------- Grants
revoke all on all functions in schema public from public, anon, authenticated;
revoke all on all functions in schema app from public, anon, authenticated;
grant execute on function app.current_user_id(), app.has_company_permission(uuid,uuid,text),
  app.is_company_member(uuid,uuid), app.has_org_permission(uuid,text) to authenticated;

grant execute on function public.bootstrap_claim(text), public.grant_company_access(uuid,text,text),
  public.revoke_company_access(uuid,uuid), public.create_asset(uuid,text,text,jsonb,text),
  public.create_content_version(uuid,jsonb), public.restore_content_version(uuid),
  public.request_approval(uuid,text), public.decide_approval(uuid,text,text),
  public.publish_landing_page(uuid), public.unpublish_landing_page(uuid),
  public.create_tracking_link(uuid,text,text), public.set_tracking_link_status(text,text),
  public.lead_contact(uuid), public.rescore_lead(uuid,jsonb),
  public.record_cost(uuid,uuid,text,text,text,bigint,text,text,text), public.budget_overview(uuid),
  public.enqueue_job(uuid,text,jsonb,bigint,text), public.list_jobs(uuid,uuid), public.cancel_job(uuid),
  public.retry_job(uuid), public.campaign_report(uuid)
  to authenticated;

grant execute on function public.resolve_tracking_code(text,boolean), public.public_landing_page(text,boolean),
  public.submit_lead(text,jsonb,text) to anon, authenticated;

grant execute on function public.worker_claim_job(text,int), public.worker_complete_job(uuid,uuid,text,jsonb,jsonb),
  public.worker_fail_job(uuid,uuid,text,jsonb,boolean,boolean) to service_role;
