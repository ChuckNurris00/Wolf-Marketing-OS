# Architektur

## Überblick
Modularer Monolith: eine Next.js-16-Anwendung (App Router, Server Components, Server Actions) auf Vercel (fra1) und eine Supabase-Datenbank (eu-central-1). Die Datenbank ist die verbindliche Instanz für Rechte, Zustände, Budgets und Autonomie; die App ist dünn und ruft RLS-geschützte Tabellen oder SECURITY-DEFINER-RPCs mit dem Nutzer-JWT auf.

```
Browser ──► Next.js (Vercel)
             ├─ Seiten /app/*  (Server Components, Nutzer-JWT, RLS)
             ├─ Server Actions  (src/app/app/actions.ts, os-actions.ts)
             ├─ Öffentlich: /l/[slug] Landingpage, /r/[code] QR, /api/lead
             ├─ Integrationen: /webhooks/v1/[id]/events, /api/v1/events, /api/v1/jarvis/status
             └─ Worker: /api/worker/tick  ◄── pg_cron (jede Minute, nur bei Arbeit)
Supabase ── Postgres (RLS, RPCs, Vault, pg_cron, pg_net) · Auth · Storage (Bucket media, privat)
Worker ──► Claude API (claude-opus-5-5, strukturierte Ausgabe, Fallback) · Kaufmännisches OS (Push/Pull)
```

## Module (Code)
| Modul | Pfad |
|---|---|
| Oberfläche je Bereich | `src/app/app/<bereich>/page.tsx` |
| Serveraktionen | `src/app/app/actions.ts` (M1), `src/app/app/os-actions.ts` |
| KI-Gateway | `src/lib/ai/gateway.ts` (Textentwürfe), `src/lib/ai/agents.ts` (Planung, Agenten) |
| Worker | `src/lib/worker/core.ts` (Lease, Fencing, Fehlerklassen), `deterministic.ts` (Berichte) |
| Schnittstelle KOS | `src/lib/integration/events.ts` (Signatur), `sync.ts` (Push/Pull) |
| Ratenbegrenzung | `src/lib/rate-limit.ts` |

## Auftragsfluss
1. Nutzer schreibt in der Kommandozentrale → `command_send` legt Nachricht an und reserviert Budget für einen `command.plan`-Job.
2. Worker holt Job per `worker_claim_job` (Lease + Fencing-Token), lädt Kontext (`worker_job_context`: Firma, ausgewählte Gedächtniseinträge, Agentenliste), ruft Claude mit Zod-Schema.
3. `worker_complete_job` bucht Kosten und ruft `apply_command_plan`: Kampagnenentwurf, Aufträge, Abhängigkeiten; jeder Auftrag erhält Autonomiestufe.
4. Freigegebene Agentenaufträge laufen als `agent.task`; Ergebnis → Qualitätsprüfung → Freigabe → erledigt; Folgeaufträge starten, wenn Abhängigkeiten erfüllt sind.
5. Fehlt Budget, Schlüssel oder Freigabe, wird der Auftrag „blockiert“ – nie ein Scheinerfolg.

## Ereignisse
Fachereignisse entstehen in der Datenbank (`app.emit_event`) in der Outbox mit fortlaufender Sequenz und werden per Pull oder signiertem Push ausgeliefert. Eingehende Ereignisse werden in der Inbox dedupliziert, nach Aggregatversion geordnet und angewendet.

## Zeitgesteuerte Prozesse (pg_cron)
Worker-Takt, Tages-/Wochen-/Monatsberichte, monatliche Überprüfung (Tech-Scout, Organisationsentwicklung als Agentenaufträge mit Freigabe), Live-Sync alle 5 Minuten.

## SaaS-Fähigkeit
Organisation → Firmen → Mitgliedschaften mit Rollen; alle Daten firmengebunden; Funktionen per Feature-Schalter je Firma. Abrechnung ist bewusst nicht implementiert.
