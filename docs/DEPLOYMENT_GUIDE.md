# Betriebs- und Deploymentanleitung

## Umgebungen
| Umgebung | App | Datenbank |
|---|---|---|
| Produktion | https://wolf-marketing-os.vercel.app (Vercel-Projekt `wolf-marketing-os`, Branch `main`, Auto-Deploy) | Supabase `marketing-sales-os` (ref `dqbdxivvzeexgpicrded`) |
| Vorschau | Vercel-Previews je Branch (mit Vercel-Anmeldeschutz) | Produktion (nur lesend nutzen) |
| Lokal | `npm run dev` | `npx supabase start` |

## Umgebungsvariablen (Vercel)
| Variable | Pflicht | Hinweis |
|---|---|---|
| NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, NEXT_PUBLIC_SITE_URL | ja | gesetzt |
| WORKER_SECRET | ja | gesetzt (identisch mit Vault `mso_worker_secret`) |
| SUPABASE_SECRET_KEY | ja | **fehlt** – Supabase Dashboard → Project Settings → API Keys → Secret key; als „sensitive“ |
| ANTHROPIC_API_KEY | für KI | **fehlt** – Anthropic Console; Ausgabenlimit setzen |
| ANTHROPIC_MODEL | nein | Standard `claude-opus-5-5` |
Nach dem Setzen: neues Deployment auslösen (Vercel → Deployments → Redeploy).

## Supabase-Einstellungen
- Auth → URL Configuration: Site URL `https://wolf-marketing-os.vercel.app`, Redirect `https://wolf-marketing-os.vercel.app/**`.
- Vault-Secrets: `mso_contact_key`, `mso_worker_secret`, `mso_worker_tick_url` (gesetzt); Verbindungs-Secrets entstehen automatisch.
- pg_cron-Jobs siehe PROJECT_STATUS.

## Migrationen einspielen
Lokal: `npx supabase db reset` (alle Migrationen + Tests). Produktion: Migration aus dem Repo per SHA-256 geprüft einspielen (Supabase MCP/CLI `supabase db push`). Reihenfolge strikt nach Dateinummer; Live-Namen weichen ab (siehe DATABASE_SCHEMA).

## Erstanmeldung
Owner registriert sich mit E-Mail und Passwort, bestätigt die E-Mail und löst den Einrichtungscode ein (`/setup`). Weitere Nutzer registrieren sich selbst; ein Admin gibt ihnen unter Einstellungen Zugriff auf eine Firma mit Rolle.

## Kaufmännisches OS anbinden
1. Integrationen → Neue Verbindung, Modus „Live“, Webhook-URL/Secret und Basis-URL/API-Key der Gegenseite eintragen.
2. Angezeigte Verbindungs-ID, Webhook-Secret und Pull-Token an das Kaufmännische OS übergeben (nur einmal sichtbar).
3. Sync läuft alle 5 Minuten; Fehler erscheinen an der Verbindung und im Tagesbericht.

## Störungen
- KI-Aufträge „blockiert“: Budget, Schlüssel oder Feature „KI-Unterstützung“ prüfen; danach „Fortsetzen“.
- Worker-Takt antwortet 503: `SUPABASE_SECRET_KEY` fehlt.
- Webhook 401: Uhrzeit/Secret der Gegenseite prüfen.
