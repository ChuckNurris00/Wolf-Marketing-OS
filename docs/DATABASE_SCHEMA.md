# Datenbankschema

Supabase Postgres. Alle Fachtabellen tragen `organization_id` und `company_id` mit zusammengesetzten Fremdschlüsseln (organization_id, company_id, id), sodass Daten verschiedener Firmen nicht verknüpft werden können. RLS ist auf allen Tabellen aktiv; Schreibrechte zusätzlich per Spaltengrants. Geschäftslogik liegt in SECURITY-DEFINER-Funktionen mit `search_path=''`, die Rechte selbst prüfen (`app.has_company_permission`). Interne Funktionen liegen im nicht exponierten Schema `app`.

## Migrationen
| Datei | Inhalt |
|---|---|
| 0001_identity_scope | Organisationen, Firmen, Nutzer, Rollen/Rechte, Mitgliedschaften, Feature-Schalter, Audit-Log (unveränderlich), Bootstrap-Token |
| 0002_campaign_content_leads | Kampagnen, Inhalte mit Versionen, Freigaben (Hash-gebunden), Landingpages, Tracking-Links, Kontakte (verschlüsselt), Leads, Scoring, Budgets, Kosten, Jobs |
| 0003_services_rpc | Öffentliche und Nutzer-RPCs des Pilots, Worker-RPCs mit Lease/Fencing |
| 0004_catalog_pilot | Seeds: Rollen, Rechte, vier Firmen, Pilotkonfiguration |
| 0005_worker_cron | pg_cron-Takt für den Cloud-Worker (Secrets im Vault) |
| 0006_memory_strategy_channels | Unternehmensgedächtnis (versioniert, Herkunft), Strategien, Ziele, Kanalkatalog, Firmenkanäle, Autonomieregeln, Kontextauswahl |
| 0007_agents_tasks_command | Agenten, Versionen, Skills, Aufträge mit Zustandsmaschine, Abhängigkeiten, Auftragsereignisse, Kommandozentrale |
| 0008_crm_commercial_interface | Verkaufschancen, Aktivitäten, Einwilligungen, Sperrliste, kaufmännische Referenzen, Event-Verbindungen, Outbox, Inbox, Testadapter |
| 0009_controlling_reports_privacy_media | Kostenkategorien, Messwerte, Attribution, Controlling-Kennzahlen, Berichte, API-Tokens/Jarvis, Datenschutzanfragen, Medien (Storage), Integrationskatalog, Zeitpläne |
| 0010_sync_export | Sync-Takt für Live-Verbindungen, Firmenexport, Autonomieregeln per RPC mit Version und Audit |

Live-Datenbank: M1 als 0000–0006, Masterauftrag als 0007–0011 (gleicher Inhalt, per SHA-256 gegen das Repo geprüft).

## Tabellen (Schema public)
| Tabelle | Spalten |
|---|---|
|agent_definitions|id, code, department, name, purpose, active_version_id, status, created_at, updated_at, row_version|
|agent_skill_bindings|agent_id, skill_id|
|agent_versions|id, agent_id, version, instructions, prompt_digest, tool_allowlist, context_categories, output_kind, model_policy, cost_limit_micros, requires_human_review, quality_rules, escalation, status, created_at|
|approvals|id, organization_id, company_id, content_version_id, action_type, target_account, payload_digest, policy_version, max_amount_micros, currency, expires_at, state, requester_id, decision_by, decided_at, decision_comment, self_approved, consumed_at, created_at, updated_at, row_version|
|attribution_events|id, organization_id, company_id, campaign_id, channel, event_kind, lead_id, opportunity_id, amount_micros, utm, attribution, evidence, external_key, test_data, occurred_at, created_at|
|audit_logs|id, organization_id, company_id, actor_kind, actor_id, action, subject_type, subject_id, outcome, correlation_id, metadata, occurred_at, created_at, updated_at, row_version|
|budget_reservations|id, organization_id, company_id, budget_id, job_id, logical_operation_id, amount_micros, currency, state, provider_reference, reconciled_at, created_at, updated_at, row_version|
|budgets|id, organization_id, company_id, campaign_id, category, currency, limit_micros, period_start, period_end, mode, created_at, updated_at, row_version|
|campaign_channels|id, organization_id, company_id, campaign_id, company_channel_id, planned_budget_micros, status, created_at, updated_at, row_version|
|campaigns|id, organization_id, company_id, name, objective, audience, briefing, status, starts_at, ends_at, brief_version, owner_user_id, created_by, created_at, updated_at, row_version|
|channel_definitions|id, key, label, category, capabilities, integration_provider, integration_state, sort_order, created_at, updated_at, row_version|
|command_messages|id, organization_id, company_id, session_id, role, content, plan, job_id, state, created_at|
|command_sessions|id, organization_id, company_id, user_id, title, created_at, updated_at, row_version|
|commercial_references|id, organization_id, company_id, system_key, object_type, external_id, opportunity_id, object_version, amount_micros, currency, status, values_snapshot, source_event_id, test_data, occurred_at, created_at, updated_at, row_version|
|companies|id, organization_id, name, legal_controller, timezone, base_currency, status, industry_code, slug, created_at, updated_at, row_version|
|company_channels|id, organization_id, company_id, definition_id, label, status, strategy, config, custom_capabilities, monthly_budget_micros, owner_user_id, created_at, updated_at, row_version|
|company_features|id, organization_id, company_id, feature_key, enabled, config, schema_version, created_at, updated_at, row_version|
|company_memberships|id, organization_id, company_id, user_id, role_id, status, valid_until, created_at, updated_at, row_version|
|company_profiles|id, organization_id, company_id, version, business_model, website_url, brand, legal_notice, confirmed_by, confirmed_at, created_at, updated_at, row_version|
|contact_activities|id, organization_id, company_id, contact_id, lead_id, opportunity_id, kind, direction, summary, occurred_at, due_at, done_at, user_id, created_at, updated_at, row_version|
|contact_permissions|id, organization_id, company_id, contact_id, channel, basis, granted, evidence, recorded_by, recorded_at, revoked_at, created_at|
|contacts|id, organization_id, company_id, kind, display_name, email_ciphertext, email_lookup_digest, phone_ciphertext, postal_code, processing_basis, marketing_opt_in, lifecycle_state, is_test, created_at, updated_at, row_version|
|content_assets|id, organization_id, company_id, campaign_id, kind, name, active_version_id, status, created_at, updated_at, row_version|
|content_versions|id, organization_id, company_id, asset_id, version, storage_key, body, sha256, origin, model_run_id, validation_state, validation_report, created_by, created_at, updated_at, row_version|
|cost_events|id, organization_id, company_id, campaign_id, reservation_id, job_id, provider, provider_usage_key, category, amount_micros, currency, observed_at, state, description, evidence_url, original_amount, original_currency, fx_rate, fx_source, recorded_by, created_at, updated_at, row_version|
|data_lifecycle_requests|id, organization_id, company_id, request_type, contact_id, subject_reference, requested_by, verified_at, due_at, state, execution_evidence, created_at, updated_at, row_version|
|event_connections|id, organization_id, company_id, system_key, label, mode, inbound_secret_name, outbound_url, outbound_secret_name, remote_base_url, remote_token_name, remote_cursor, pull_token_sha256, outbox_cursor, status, last_success_at, last_error, created_by, created_at, updated_at, row_version|
|goals|id, organization_id, company_id, strategy_id, title, metric_key, target, unit, horizon, period_start, period_end, status, created_by, created_at, updated_at, row_version|
|inbox_events|id, organization_id, company_id, connection_id, event_id, event_type, aggregate_id, aggregate_version, envelope, test_data, received_via, received_at, processed_at, outcome, error|
|integration_catalog|provider, label, functions, auth_method, permissions, cost_model, limits, runtime_status, status_note, last_verified_at, updated_at|
|knowledge_items|id, organization_id, company_id, lineage_id, version, category, title, body, fact_status, source_kind, source_ref, valid_from, valid_until, is_current, confirmed_by, confirmed_at, created_by, created_by_task, test_data, tsv, created_at, updated_at, row_version|
|landing_pages|id, organization_id, company_id, campaign_id, asset_id, published_version_id, slug, domain, status, published_approval_id, published_at, created_at, updated_at, row_version|
|lead_scores|id, organization_id, company_id, lead_id, scoring_version, score, coverage, priority, reasons, missing_fields, reviewed_by, created_at, updated_at, row_version|
|leads|id, organization_id, company_id, contact_id, campaign_id, landing_page_id, tracking_link_id, status, priority, request, assigned_user_id, source_kind, dedupe_key, is_test, outcome, outcome_source, notes, created_at, updated_at, row_version|
|media_files|id, organization_id, company_id, campaign_id, storage_path, file_name, mime_type, size_bytes, sha256, origin, provider, version, lineage_id, rights, approval_state, tags, uploaded_by, created_at, updated_at, row_version|
|metric_observations|id, organization_id, company_id, campaign_id, company_channel_id, metric_key, value, unit, period_start, period_end, source_key, source_record_id, freshness, test_data, recorded_by, created_at|
|opportunities|id, organization_id, company_id, lead_id, contact_id, campaign_id, title, stage, expected_value_micros, currency, owner_user_id, outcome_reason, next_step, next_step_due, test_data, created_by, created_at, updated_at, row_version|
|organization_memberships|id, organization_id, user_id, role_id, status, invited_by, created_at, updated_at, row_version|
|organizations|id, legal_name, status, billing_currency, controller_reference, created_at, updated_at, row_version|
|outbox_events|seq, event_id, organization_id, company_id, event_type, schema_version, aggregate_id, aggregate_version, envelope, test_data, available_at, delivered_at, attempts, last_error, created_at|
|permissions|id, code, description, created_at, updated_at, row_version|
|policy_rules|id, organization_id, company_id, scope_kind, scope_ref, autonomy, budget_mode, limits, note, enabled, version, created_by, created_at, updated_at, row_version|
|reports|id, organization_id, company_id, kind, period_start, period_end, schema_version, content, summary, critical_count, generated_at, test_data, created_at|
|role_permissions|id, role_id, permission_id, created_at, updated_at, row_version|
|roles|id, code, label, system_role, created_at, updated_at, row_version|
|skills|id, code, name, description, owner, source_reference, runtime_availability, created_at, updated_at, row_version|
|strategies|id, organization_id, company_id, version, title, objective, plan, status, origin, created_by, created_by_task, approved_by, approved_at, review_at, created_at, updated_at, row_version|
|suppression_entries|id, organization_id, company_id, email_lookup_digest, phone_digest, reason, created_by, created_at|
|task_dependencies|organization_id, company_id, task_id, depends_on_id|
|task_events|id, organization_id, company_id, task_id, from_status, to_status, actor_kind, actor_id, note, error, occurred_at|
|tasks|id, organization_id, company_id, campaign_id, parent_task_id, command_message_id, requester_kind, requester_user_id, title, goal, kind, department, agent_code, agent_version_id, process_key, priority, risk_class, external_effect, tools, input, output, cost_limit_micros, actual_cost_micros, autonomy_level, approval_state, status, rework_count, quality_report, assignee_user_id, due_at, job_id, evidence, idempotency_key, test_data, created_at, updated_at, row_version|
|tracking_events|id, organization_id, company_id, campaign_id, landing_page_id, tracking_link_id, kind, is_test, occurred_at, created_at, updated_at, row_version|
|tracking_links|id, organization_id, company_id, campaign_id, landing_page_id, channel, public_code, variant_key, status, created_at, updated_at, row_version|
|users|id, auth_user_id, display_name, locale, disabled_at, created_at, updated_at, row_version|

## Interne Tabellen (Schema app, nicht über die API erreichbar)
- api_tokens
- bootstrap_tokens
- job_runs
- jobs

## Öffentliche RPCs
| Funktion | Aufrufbar durch |
|---|---|
|public_landing_page(p_slug text, p_track boolean)|anon, authenticated|
|resolve_tracking_code(p_code text, p_is_test boolean)|anon, authenticated|
|submit_lead(p_slug text, p_payload jsonb, p_tracking_code text)|anon, authenticated|
|approve_strategy(p_strategy uuid)|authenticated|
|bootstrap_claim(p_token text)|authenticated|
|budget_overview(p_company uuid)|authenticated|
|campaign_report(p_campaign uuid)|authenticated|
|cancel_job(p_job uuid)|authenticated|
|command_send(p_company uuid, p_session uuid, p_text text)|authenticated|
|confirm_knowledge(p_item uuid)|authenticated|
|controlling_overview(p_company uuid, p_from date, p_to date, p_include_test boolean)|authenticated|
|create_api_token(p_org uuid, p_label text)|authenticated|
|create_asset(p_campaign uuid, p_kind text, p_name text, p_body jsonb, p_slug text)|authenticated|
|create_content_version(p_asset uuid, p_body jsonb)|authenticated|
|create_event_connection(p_company uuid, p_label text, p_mode text, p_outbound_url text, p_remote_base_url text, p_remote_token text, p_outbound_secret text)|authenticated|
|create_task(p_company uuid, p_campaign uuid, p_spec jsonb)|authenticated|
|create_test_opportunity(p_company uuid, p_title text)|authenticated|
|create_tracking_link(p_landing_page uuid, p_channel text, p_variant text)|authenticated|
|decide_approval(p_approval uuid, p_decision text, p_comment text)|authenticated|
|enqueue_job(p_campaign uuid, p_kind text, p_input jsonb, p_estimated_micros bigint, p_logical_key text)|authenticated|
|export_company_data(p_company uuid)|authenticated|
|generate_report(p_company uuid, p_kind text)|authenticated|
|grant_company_access(p_company uuid, p_email text, p_role_code text)|authenticated|
|lead_contact(p_lead uuid)|authenticated|
|list_api_tokens(p_org uuid)|authenticated|
|list_jobs(p_company uuid, p_campaign uuid)|authenticated|
|privacy_erase_contact(p_contact uuid, p_reason text)|authenticated|
|privacy_export_contact(p_contact uuid)|authenticated|
|publish_landing_page(p_landing_page uuid)|authenticated|
|record_cost(p_company uuid, p_campaign uuid, p_provider text, p_usage_key text, p_category text, p_amount_micros bigint, p_state text, p_description text, p_evidence_url text)|authenticated|
|request_approval(p_version uuid, p_action_type text)|authenticated|
|request_quote(p_opportunity uuid, p_note text)|authenticated|
|rescore_lead(p_lead uuid, p_updates jsonb)|authenticated|
|restore_content_version(p_version uuid)|authenticated|
|retry_job(p_job uuid)|authenticated|
|revise_knowledge(p_item uuid, p_title text, p_body text, p_confirm boolean)|authenticated|
|revoke_api_token(p_token uuid)|authenticated|
|revoke_company_access(p_company uuid, p_user uuid)|authenticated|
|set_event_connection_status(p_connection uuid, p_status text)|authenticated|
|set_policy_rule(p_company uuid, p_scope_kind text, p_scope_ref text, p_autonomy integer, p_budget_mode text, p_note text, p_enabled boolean)|authenticated|
|set_tracking_link_status(p_code text, p_status text)|authenticated|
|simulate_commercial_event(p_opportunity uuid, p_type text, p_amount_eur numeric)|authenticated|
|task_control(p_task uuid, p_action text, p_note text)|authenticated|
|unpublish_landing_page(p_landing_page uuid)|authenticated|
|integration_ack(p_connection uuid, p_seq bigint, p_remote_cursor text, p_error text)|service_role|
|integration_connection(p_connection uuid)|service_role|
|integration_ingest(p_connection uuid, p_envelope jsonb, p_via text)|service_role|
|integration_live_connections()|service_role|
|integration_pending(p_connection uuid, p_limit integer)|service_role|
|integration_pull(p_token_sha256 text, p_after bigint, p_limit integer)|service_role|
|jarvis_status(p_token_sha256 text, p_company_slug text)|service_role|
|worker_claim_job(p_worker text, p_lease_seconds integer)|service_role|
|worker_complete_job(p_job uuid, p_lease_token uuid, p_worker text, p_output jsonb, p_usage jsonb)|service_role|
|worker_fail_job(p_job uuid, p_lease_token uuid, p_worker text, p_error jsonb, p_retryable boolean, p_blocked boolean)|service_role|
|worker_generate_report(p_company uuid, p_kind text)|service_role|
|worker_job_context(p_job uuid)|service_role|

## Unveränderliche Tabellen
audit_logs, task_events, contact_permissions, attribution_events, inbox/outbox-Ereignisse (nur Statusspalten), aktive Agentenversionen, Inhaltsversionen. Gedächtniseinträge werden nie überschrieben, sondern als neue Version angelegt; Löschung nur im Rahmen einer protokollierten Datenschutzlöschung.
