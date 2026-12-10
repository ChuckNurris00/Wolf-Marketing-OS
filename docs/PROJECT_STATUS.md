# Projektstatus (Stand 10.12.2026)

Wird nach jedem Arbeitspaket aktualisiert.

## Live
- App https://wolf-marketing-os.vercel.app · Supabase `dqbdxivvzeexgpicrded` (Free Tier) · Vercel `wolf-marketing-os` (Hobby)
- Live-Migrationen: 0000–0006 (M1) und 0007–0011 (Masterauftrag; entsprechen Repo-Dateien 0006–0010, Hash-geprüft eingespielt)
- pg_cron: `mso-worker-tick` (jede Minute, nur bei Arbeit), `mso-report-daily` 05:30, `mso-report-weekly` Mo 06:00, `mso-report-monthly` 1. 06:00, `mso-reviews-monthly` (Tech-Scout, Organisationsentwicklung)

## Arbeitspakete
| Paket | Stand | Nachweis |
|---|---|---|
| M1 Pilot Daimlerstraße (Kampagne, Landingpage, QR, Flyer, Leads, Freigaben, Budgets) | fertig | E2E `pilot-flow.mjs`, 24 DB-Tests |
| Unternehmensgedächtnis, Strategie, Ziele, Kanäle, Channel Builder, Autonomie | fertig | DB-Tests, E2E |
| KI-Abteilungen (14 Agenten, 10 Skills), Aufträge mit Zustandsmaschine, Kommandozentrale | fertig, KI-Ausführung wartet auf API-Schlüssel | DB-Tests (Worker simuliert), E2E (blockiert korrekt) |
| CRM: Verkaufschancen, Aktivitäten, Wiedervorlagen, Einwilligungen, Sperrliste | fertig | DB-Tests, E2E |
| Schnittstelle Kaufmännisches OS (Outbox/Inbox, Webhook, Pull, Live-Sync, Testadapter) | fertig; Live-Verbindung wartet auf KOS-Host | Unit-, DB- und E2E-Tests (Signatur, Duplikat, Versionen) |
| Controlling mit Formeln, Attribution, Testdaten-Trennung | fertig; Umsatzkennzahlen „Daten fehlen“ bis KOS live | DB-Tests |
| Berichte (Tag/Woche/Monat) und Jarvis-Schnittstelle | fertig | DB-Tests, E2E |
| Datenschutz (Auskunft, Löschung, Firmenexport), Medienbibliothek | fertig | DB-Tests, E2E |
| Oberfläche nach §6 (13 Module) | fertig | E2E `os-modules.mjs` (15 Schritte) |
| Pflichtdokumente §26 | fertig | dieses Verzeichnis |

## Konkrete Blockaden (brauchen Joel)
1. `ANTHROPIC_API_KEY` in Vercel (plus Ausgabenlimit in der Anthropic-Konsole) – ohne ihn werden KI-Aufträge als „blockiert“ markiert.
2. `SUPABASE_SECRET_KEY` in Vercel – ohne ihn verarbeitet der Worker keine Aufträge und Webhooks antworten 503.
3. Supabase Auth: Site-URL und Redirect-URL auf https://wolf-marketing-os.vercel.app setzen.
4. KI-Budget je Firma unter Controlling anlegen (Betrag ist Joels Entscheidung).
5. Host-URL und Zugangsdaten des Kaufmännischen OS für die Live-Verbindung.
6. Plattformzugänge (Meta, Google Business/Ads, LinkedIn, TikTok) per OAuth – bis dahin manuelle Veröffentlichung.
7. Higgsfield: Produktions-API-Zugang und Klärung der Nutzungsrechte.
8. Erhöhung von Autonomiestufen über 2 ist eine Inhaberentscheidung.
9. Repository auf privat stellen; optional eigene Domain.
10. Rechtstexte/Impressum, CI, Telefonnummer WSE; PLZ-Regel, Auflage und Verteilteam für den Pilot.
