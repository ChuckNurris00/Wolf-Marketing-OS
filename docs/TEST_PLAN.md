# Testplan und Ergebnisse

## Ebenen
| Ebene | Dateien | Befehl | Ergebnis 10.12.2026 |
|---|---|---|---|
| Unit | `tests/unit/integration.test.ts` (Signatur, Zeitfenster, Fehlerzuordnung, Ratenbegrenzung, Live-Sync mit Fake-Gegenseite) | `npx vitest run tests/unit` | 6/6 grün |
| Datenbank-Integration | `tests/db/m1-flow.test.ts` (24), `tests/db/os-flow.test.ts` (21) gegen echte Migrationen | `npm run test:db` (lokaler Stack) | 45/45 grün |
| Browser-E2E M1 | `tests/e2e/pilot-flow.mjs` (12 Schritte) | `node tests/e2e/pilot-flow.mjs` | grün |
| Browser-E2E OS-Module | `tests/e2e/os-modules.mjs` (15 Schritte, alle 13 Navigationsbereiche) | `node tests/e2e/os-modules.mjs` | grün, zweimal hintereinander |
| Typprüfung/Build | | `npm run build` | grün |
| Live-Smoke | Vercel-Deployment, öffentliche Seiten, Auth-Weiterleitung, Endpunkte ohne Token | `web_fetch` gegen Produktion | siehe PROJECT_STATUS |

## Abgedeckte Abnahmekriterien (§27)
- **Tatsächlich implementiert:** jede Oberflächenaktion schreibt über RLS/RPC in die Datenbank; E2E prüft die Wirkung.
- **Echte oder gekennzeichnete Testdaten:** Testvorgänge/-events tragen `test_data`; Kennzahlen schließen sie standardmäßig aus.
- **Rechte geprüft:** Tests für Rollen ohne Recht (Marketing-Manager, Fremdorganisation) auf allen neuen Tabellen und RPCs.
- **Fehler behandelt:** fehlendes Budget/Schlüssel → „blockiert“; falsche Signatur → 401; Duplikat → 200; veraltete Version → „stale“; Firmenkonflikt → 403.
- **Kosten transparent:** Kostenbuchung je Auftrag geprüft.
- **Oberfläche funktioniert:** alle Module laden ohne Seitenfehler (Hydration geprüft).

## Wichtige Testfälle (Auszug os-flow)
Versionierung und Bestätigung von Wissen; KI-Annahmen nicht von Nutzern eintragbar; Autonomie-Obergrenzen; Zustandsmaschine inkl. unzulässiger Übergänge; Qualitätsprüfung mit genau einer Nachbesserung; Abhängigkeiten; Kommandoplan → Kampagne + Aufträge; Outbox ohne personenbezogene Daten; Pull-Token nur als Hash; Testadapter wirkt nicht auf echte Vorgänge; Controlling ohne erfundene Werte; Bericht + Jarvis-Token; Datenschutz-Export/-Löschung; Firmenexport; Live-Verbindung mit eigenem Secret der Gegenseite; Storage-Isolation.

## Noch nicht automatisiert testbar
Echte Claude-Aufrufe (API-Schlüssel fehlt; Worker-Logik mit simulierten Ergebnissen getestet), Live-Kopplung mit dem Kaufmännischen OS (Gegenseite mit Fake getestet), Plattform-APIs.
