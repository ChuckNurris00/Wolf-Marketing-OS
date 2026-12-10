-- 0103 KOS – Eingehende Ereignisse nach Event-Vertrag v1.0 (signierte Webhooks, Inbox mit Dedupe)
-- POST /webhooks/v1/{connectionId}/events: X-OS-Timestamp, X-OS-Signature = hex HMAC-SHA256(secret, ts + "." + raw body)

create table public.kos_inbox (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  company_id uuid not null,
  connection_id uuid not null references public.kos_api_keys(id),
  event_id uuid not null,
  event_type text not null,
  test_data boolean not null default false,
  envelope jsonb not null,
  outcome text not null check (outcome in ('processed','ignored','failed')),
  result jsonb not null default '{}'::jsonb,
  received_at timestamptz not null default now(),
  unique (connection_id, event_id),
  foreign key (organization_id, company_id) references public.companies(organization_id, id)
);
alter table public.kos_inbox enable row level security;
revoke all on public.kos_inbox from anon, authenticated;
create policy kos_inbox_read on public.kos_inbox for select to authenticated
  using (app.has_company_permission(organization_id, company_id, 'kos.admin'));
grant select on public.kos_inbox to authenticated;
create trigger kos_inbox_immutable before update or delete on public.kos_inbox
  for each row execute function app.forbid_mutation();

create or replace function public.kos_webhook_receive(p_connection uuid, p_timestamp text, p_signature text, p_body text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare k public.kos_api_keys; v_secret text; v_expected text; v_env jsonb; v_ts bigint; v_event uuid; v_type text;
  v_test boolean; v_calc uuid; v_ref text; v_result jsonb := '{}'::jsonb; v_outcome text := 'ignored';
begin
  select * into k from public.kos_api_keys where id = p_connection and revoked_at is null;
  if k.id is null then return jsonb_build_object('status', 401, 'error', 'Unbekannte Verbindung'); end if;
  select secret into v_secret from app.kos_webhook_secrets where api_key_id = k.id;
  begin v_ts := p_timestamp::bigint; exception when others then v_ts := null; end;
  if v_ts is null or abs(extract(epoch from now())::bigint - v_ts) > 300 then
    return jsonb_build_object('status', 401, 'error', 'Zeitstempel ungültig oder außerhalb ±300 s');
  end if;
  v_expected := encode(extensions.hmac(convert_to(p_timestamp || '.' || p_body, 'UTF8'), convert_to(v_secret, 'UTF8'), 'sha256'), 'hex');
  if v_secret is null or lower(coalesce(p_signature,'')) <> v_expected then
    perform app.audit(k.organization_id, k.company_id, 'public', 'connection:' || k.id, 'kos.webhook.receive', 'connection',
      k.id::text, 'denied', '{"reason":"signature"}');
    return jsonb_build_object('status', 401, 'error', 'Signatur ungültig');
  end if;
  begin v_env := p_body::jsonb; exception when others then return jsonb_build_object('status', 400, 'error', 'Kein gültiges JSON'); end;
  if v_env->>'schemaVersion' is distinct from '1.0' or v_env->>'id' is null or v_env->>'type' is null
     or jsonb_typeof(v_env->'data') is distinct from 'object' or jsonb_typeof(v_env->'testData') is distinct from 'boolean' then
    return jsonb_build_object('status', 400, 'error', 'Envelope entspricht nicht Schema 1.0');
  end if;
  begin v_event := (v_env->>'id')::uuid; exception when others then return jsonb_build_object('status', 400, 'error', 'id ist keine UUID'); end;
  -- Firmenbindung kommt aus der Verbindung, nicht aus dem Envelope
  if v_env->>'companyId' is distinct from k.company_id::text then
    return jsonb_build_object('status', 403, 'error', 'companyId passt nicht zur Verbindung');
  end if;
  if exists (select 1 from public.kos_inbox where connection_id = k.id and event_id = v_event) then
    return jsonb_build_object('status', 200, 'duplicate', true);
  end if;
  v_type := v_env->>'type'; v_test := (v_env->>'testData')::boolean;
  if v_type = 'quote.requested' then
    v_ref := v_env->'data'->>'opportunityId';
    if v_ref is null then return jsonb_build_object('status', 400, 'error', 'data.opportunityId fehlt'); end if;
    if not v_test then
      select id into v_calc from public.kos_calculations where company_id = k.company_id and source_ref = v_ref limit 1;
      if v_calc is null then
        insert into public.kos_calculations (organization_id, company_id, title, notes, source_ref)
        values (k.organization_id, k.company_id, 'Angebotsanfrage aus Marketing & Sales OS',
          'Anfrage ' || coalesce(v_env->'data'->>'requestId','') || '. Kunde bitte zuordnen (Kontaktdaten liegen im Marketing & Sales OS).', v_ref)
        returning id into v_calc;
        perform app.kos_event(k.organization_id, k.company_id, 'request.received', 'calculation', v_calc,
          jsonb_build_object('external_ref', v_ref));
      end if;
      v_result := jsonb_build_object('calculation_id', v_calc);
    else
      v_result := jsonb_build_object('note', 'Testdaten: keine fachliche Wirkung');
    end if;
    v_outcome := 'processed';
  end if;
  insert into public.kos_inbox (organization_id, company_id, connection_id, event_id, event_type, test_data, envelope, outcome, result)
  values (k.organization_id, k.company_id, k.id, v_event, v_type, v_test, v_env, v_outcome, v_result);
  update public.kos_api_keys set last_used_at = now() where id = k.id;
  perform app.audit(k.organization_id, k.company_id, 'public', 'connection:' || k.id, 'kos.webhook.receive', 'event',
    v_event::text, 'success', jsonb_build_object('type', v_type, 'outcome', v_outcome, 'test', v_test));
  return jsonb_build_object('status', 202, 'outcome', v_outcome) || v_result;
end $$;
revoke all on function public.kos_webhook_receive(uuid,text,text,text) from public, anon, authenticated;
grant execute on function public.kos_webhook_receive(uuid,text,text,text) to anon, authenticated;
