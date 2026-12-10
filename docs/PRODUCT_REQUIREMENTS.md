# Produktanforderungen und Umsetzungsstand

Abgleich mit dem Masterarbeitsauftrag v1.0 (§1–29). Detailanforderungen V1: `docs/spec/PRODUCT_REQUIREMENTS.md`.
Legende: ✅ umgesetzt und getestet · 🟡 umgesetzt, wartet auf Zugang/Entscheidung · ⛔ bewusst nicht umgesetzt (Vorgabe)

| § | Anforderung | Stand | Wo |
|---|---|---|---|
| 3 | Vier Firmen getrennt, Firmenwechsel | ✅ | `companies`, RLS, Isolationstests |
| 4/5 | Modularer Monolith, Next.js/Supabase/Claude/Vercel | ✅ | ARCHITECTURE.md |
| 6 | Navigation mit allen Bereichen | ✅ | `src/components/nav.tsx` |
| 6 | Command Center mit echten Kennzahlen, Fehlendes markiert | ✅ | `/app`, `controlling_overview` |
| 6 | KI-Kommandozentrale (Chat → Plan → Aufträge) | 🟡 API-Schlüssel | `/app/command`, `command_send`, Worker `command.plan` |
| 7.1–7.8 | KI-Abteilungen mit 14 Agenten | 🟡 API-Schlüssel | AGENT_REGISTRY.md |
| 8 | Zustandsmaschine (Entwurf … Nachbesserung) | ✅ | `app.task_transition`, `/app/tasks` |
| 9 | Autonomiestufen je Firma/Abteilung/Kanal/Kampagne/Prozess/Risiko | ✅ | `policy_rules`, `app.effective_autonomy`, `/app/settings/autonomy` |
| 10 | Unternehmensgedächtnis mit Herkunft, Versionen, Kontextauswahl | ✅ | `knowledge_items`, `/app/company` |
| 11 | Strategie und Ziele mit Freigabe | ✅ | `/app/strategy` |
| 12 | Kampagnenlebenszyklus | ✅ | `/app/campaigns` (M1) |
| 13 | Kanalmodule und Channel Builder | ✅ manuell · 🟡 Plattform-APIs | `/app/channels` |
| 14 | Content Studio, Higgsfield hinter Schnittstelle | ✅ Text · 🟡 Higgsfield | `/app/content`, `/app/media` |
| 15 | SEO/GEO | ✅ als Agent (Analyse/Vorschläge) · 🟡 Search-Console-Zugang | Agent `seo_geo` |
| 16 | CRM mit Einwilligungen, kein Massenversand | ✅ | `/app/sales`, `contact_permissions`, `suppression_entries` |
| 16 | Schnittstelle Kaufmännisches OS mit versionierten Events | ✅ Testadapter · 🟡 Live-Host | INTEGRATION_REGISTRY.md |
| 17 | Controlling-KPIs mit Formeln, Attribution, keine geschätzten Gewinne | ✅ | `/app/costs` |
| 18 | Budgetkategorien, beratender/autonomer Modus, keine automatische Erhöhung | ✅ | `budgets`, `policy_rules.budget_mode` |
| 19 | Jarvis-Schnittstelle, Tages-/Wochen-/Monatsberichte | ✅ | `/api/v1/jarvis/status`, `/app/reports`, pg_cron |
| 20 | Datenmodell mit RLS und Isolationstests | ✅ | DATABASE_SCHEMA.md, `tests/db` |
| 21 | Integrationsregister | ✅ | `/app/integrations` |
| 22 | Export, Löschung, Backup, Ratenbegrenzung, Prompt-Injection-Schutz | ✅ (Backup: Supabase täglich) | SECURITY.md |
| 23 | Tech-Scout und Organisationsentwicklung periodisch | ✅ Zeitplan · 🟡 API-Schlüssel | `mso-reviews-monthly` |
| 24 | SaaS-fähige Architektur, keine Abrechnung | ✅ / ⛔ Abrechnung | Organisationsmodell |
| 25 | Keine Veröffentlichung/Kundennachricht ohne Berechtigung | ✅ | DB-Sperren, Freigaben |
| 26 | Pflichtdokumente | ✅ | `docs/` |
| 27 | Abnahmekriterien | ✅ | TEST_PLAN.md |
