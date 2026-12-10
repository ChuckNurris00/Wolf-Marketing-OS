# Status

Der aktuelle Stand steht in [PROJECT_STATUS.md](PROJECT_STATUS.md). Diese Datei beschreibt den Stand nach M1 (09.12.2026) und bleibt als Historie erhalten.

# Projektstatus Marketing & Sales OS (Stand 09.12.2026)

## Live
- App: https://wolf-marketing-os.vercel.app (Vercel-Projekt `wolf-marketing-os`, Region fra1, Auto-Deploy bei Push auf `main`)
- Datenbank: Supabase `marketing-sales-os` (ref dqbdxivvzeexgpicrded, eu-central-1, Free Tier)
- Migrationen 0001–0005 eingespielt; Worker-Takt per pg_cron (`mso-worker-tick`, jede Minute, nur bei anstehenden Jobs)

## M1 Pilot Wolf Smart Energy, fertig und getestet
| Baustein | Stand |
|---|---|
| Login, Einrichtungscode (erster Owner), Firmenwechsel, Rollen und Rechte (RLS) | ✅ |
| Kampagnen mit Briefing, Command Center | ✅ |
| Content-Editor mit Versionen, Platzhalter-Sperre, Wiederherstellen | ✅ |
| Freigaben, an Version und Ziel gebunden (Hash); Vier-Augen-Prinzip per Feature | ✅ |
| Landingpage veröffentlichen/zurückziehen, mobiles Leadformular, Spam-Schutz | ✅ |
| QR-Tracking-Links, Redirect, Scan-Zählung (Testscans getrennt) | ✅ |
| Flyer-PDF A5 mit Beschnitt und QR, Wasserzeichen bis Druckfreigabe | ✅ |
| Lead-Scoring deterministisch (Region/PV/Flachdach/Zeitraum), Datenabdeckung | ✅ |
| Kontaktdaten verschlüsselt (Vault-Schlüssel), Zugriff protokolliert | ✅ |
| Budgets mit harter Grenze, Kostenbuchung, Kostenübersicht | ✅ |
| KI-Textentwurf über Job-Queue (Claude), blockiert sauber ohne API-Key | ✅ Code; Key fehlt |
| Bericht je Kampagne (Umsatz bleibt „nicht verfügbar“, kein Erfinden) | ✅ |
| Audit-Log (unveränderlich) | ✅ |

Tests: 24 DB-Integrationstests und ein kompletter Browser-Durchlauf (12 Schritte), alle grün.

## Bewusst gesperrt (laut Paket)
Automatischer Versand, Auto-Follow-up, verbindliche Angebote und Aufträge: per Datenbank-Trigger gesperrt.

## Offen, braucht Joel
Siehe HANDOVER.md, Abschnitt „Von Joel benötigt“.

## Nächste Ausbaustufen (nach Pilot)
M2 laut Backlog: weitere Kanäle, Vertriebs-Pipeline, Integrationen (CRM, Mail) mit echten Konnektoren.
