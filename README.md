# Marketing & Sales OS (Wolf Unternehmensgruppe)

KI-gestütztes Marketing- und Vertriebsbetriebssystem für vier Pilotunternehmen (Wolf Smart Energy, Wolf Mietservice, Wolf Reinigungsservice, G&W Digital) mit strikt getrennten Daten.

- **Live:** https://wolf-marketing-os.vercel.app (Vercel, Region fra1)
- **Datenbank:** Supabase `marketing-sales-os` (eu-central-1), RLS auf allen Tabellen
- **Stack:** Next.js 16 (App Router) · TypeScript · Supabase (Postgres, Auth, Storage, Vault, pg_cron) · Claude API (`claude-opus-5-5`) · Vercel

## Was das System kann
KI-Kommandozentrale (Auftrag in natürlicher Sprache → Plan → Aufträge an KI-Abteilungen), Unternehmensgedächtnis mit Herkunft und Versionen, Strategie und Ziele, Kampagnen mit Landingpage/Flyer/QR, Marketingkanäle inkl. Channel Builder, Content Studio und Medienbibliothek, Vertrieb/CRM mit Einwilligungen, Schnittstelle zum Kaufmännischen OS (Event-Vertrag v1.0), Controlling mit Formeln und Attribution, automatische Berichte und Jarvis-Schnittstelle, Autonomiestufen 1–4, Budgets mit harter Grenze, Datenschutz (Auskunft/Löschung/Export), Audit-Protokoll.

## Dokumentation (`docs/`)
| Dokument | Inhalt |
|---|---|
| [MASTER_CONCEPT](docs/MASTER_CONCEPT.md) | Zielbild und Abdeckung des Masterauftrags |
| [PRODUCT_REQUIREMENTS](docs/PRODUCT_REQUIREMENTS.md) | Anforderungen §1–29 mit Umsetzungsstand |
| [ARCHITECTURE](docs/ARCHITECTURE.md) | Modularer Monolith, Datenflüsse, Worker |
| [DATABASE_SCHEMA](docs/DATABASE_SCHEMA.md) | Tabellen, RLS, RPCs je Migration |
| [AGENT_REGISTRY](docs/AGENT_REGISTRY.md) · [SKILL_REGISTRY](docs/SKILL_REGISTRY.md) | KI-Abteilungen, Agenten, Skills |
| [INTEGRATION_REGISTRY](docs/INTEGRATION_REGISTRY.md) | Externe Systeme mit ehrlichem Status |
| [SECURITY](docs/SECURITY.md) | Mandantentrennung, Secrets, Prompt-Injection, Datenschutz |
| [COST_MANAGEMENT](docs/COST_MANAGEMENT.md) | Budgets, Reservierung, Kostenbuchung |
| [DECISION_LOG](docs/DECISION_LOG.md) | Architektur- und Produktentscheidungen |
| [DEVELOPMENT_ROADMAP](docs/DEVELOPMENT_ROADMAP.md) | Stufen und nächste Schritte |
| [PROJECT_STATUS](docs/PROJECT_STATUS.md) | Aktueller Stand, Blockaden |
| [TEST_PLAN](docs/TEST_PLAN.md) | Teststrategie und Ergebnisse |
| [DEPLOYMENT_GUIDE](docs/DEPLOYMENT_GUIDE.md) | Betrieb, Umgebungen, Migrationen |

Ursprüngliches Planungspaket (V1) liegt unverändert in `docs/spec/`; Vertrag zum Kaufmännischen OS in `docs/spec/EVENT_CATALOG.md` und `contracts/`.

## Lokal starten
```bash
npm ci
npx supabase start            # lokaler Stack (Docker)
cp .env.example .env.local    # Werte aus `npx supabase status`
npm run dev
npm test                      # Unit + DB-Integrationstests
node tests/e2e/os-modules.mjs # Browser-E2E (App muss laufen, SUPABASE_SECRET_KEY setzen)
```
