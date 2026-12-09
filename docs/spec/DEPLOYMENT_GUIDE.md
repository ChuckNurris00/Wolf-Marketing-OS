# Deployment- und Betriebsrunbook für die spätere Implementierung

**In diesem Auftrag wurde nichts deployed und keine Cloudressource angelegt.** Die Schritte sind ein späterer Arbeitsvertrag. Freigabe wird erst nach vorliegenden reviewfähigen Artefakten konkret eingeholt; unabhängige lokale Arbeit davor durchführen.

## Lokale Entwicklungsumgebung

Separates Repo anlegen oder leeres Zielrepo klonen, vorhandene Dateien schützen. Node-/Paketmanager-/DB-CLI-Versionen festhalten, Lockfile installieren, lokale Supabase-Instanz und migrationsbasierte DB starten, rein synthetische Seeds. Secrets in lokaler nicht versionierter Konfiguration, Beispiel enthält nur Namen. Externe Sender im Teststub/Sandboxmodus. Build, Typecheck, betroffene Unit-/DB-/E2E-Prüfungen durchführen.

Konfigurationsnamen als geplante Schnittstelle: NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, DATABASE_WORKER_URL, ANTHROPIC_API_KEY_REF, SECRETSTORE_KEY_REF, APP_ENV, PUBLIC_BASE_URL, JOB_MAX_LLM_CALLS, GLOBAL_AI_BUDGET_CURRENCY. Öffentliche Schlüssel sind keine Serversecrets; RLS bleibt Pflicht. Workerrolle nie in NEXT_PUBLIC_* speichern. Keine produktiven Werte in dieses Paket eintragen.

## Freigabepaket für Staging

Repo und Commit, konkrete Anbieter/Tarife/Regionen, Kostenprognose/Limit, erforderliche Secrets, geprüfter Migrationsplan, Lösch-/Kündigungsweg und Testdatenstatus vorlegen. Dann nur genehmigte Ressourcen anlegen. Preview/Callback-URLs getrennt, Mails nur an Testempfänger. Datenbankregion und Worker nahe beieinander; Netzwerk/TLS/Pooling testen. Authcallback und Cookie-Scope getrennt von Produktion.

## Release-Gates

| Gate | Erforderliche Evidence |
| --- | --- |
| G0 Reproduzierbar | Clean-Checkout-Build, Lockfile, Typprüfung, kein Secret |
| G1 Daten | Migration fresh/upgrade, RLS/FKs, Fremdfirmentests, Lösch-/Exportpfad |
| G2 Runtime | Lease/Crash/Reconciliation/Idempotenz/Budgetparallelität |
| G3 Pilot | T-P001..010, lesbare Exporte, echte Formularpersistenz, keine unbedienbaren Buttons |
| G4 Livebereitschaft | Genügende begrenzte echte Integrationsbelege, Betreiber-/Datenschutzentscheidungen, DB-/Objekt-Restore, Kostenlimits |
| G5 Veröffentlichung | Menschliche Freigabe konkreter Artefaktversion, Ziel und Budget; Deployment-/Providerbeleg hinterher |

## Produktion und Rollback

Releasequelle ist ein geprüfter SHA; Migration zuerst additiv, dann kompatible Web-/Workerartefakte, dann Smoke mit richtiger Umgebung. Produktionsänderung erfordert entsprechende Autorisierung. Ein aktueller genehmigter Rahmen kann wiederkehrende reversible Deployments abdecken; nicht für jeden bereits autorisierten technischen Schritt erneut fragen. Kampagnenfreigabe und Appdeployment sind getrennte Entscheidungen.

Rollback auf vorherigen kompatiblen Web-/Worker-SHA, aktive Agenten-/Skillpointer zurücksetzen, neue Jobs pausieren. Additive Datenmigrationen nicht blind rückwärts ausführen. Fehlerhafte Daten separat mit überprüfter Korrekturmigration beheben. Bereits versandte Mails/Posts oder ausgegebene Kosten werden durch Coderollback nicht rückgängig.

## Backup und Wiederherstellung

Pilotziel RPO <=24 h, RTO-Ziel 8 h; kein Anbieter-SLA. Datenbankbackups enthalten laut S09 keine Storagebytes. Deshalb täglich DB-Export/Providerbackup plus eigene verschlüsselte versionierte Objektkopie mit Manifest (key, version, sha256, size). Secretkonfiguration getrennt verwalten; Schlüsselzugriff mit Notfallweg testen. Keine gleichen Löschrechte für Produktionsjob und unabhängige Backupkopie.

Restore in neues isoliertes Ziel: Datum und Manifest wählen, DB/Authkonfiguration konsistent wiederherstellen, Rollenpasswörter/Secrets sicher neu setzen, Objekte kopieren/Hashes prüfen, Lösch-/Sperrjournal seit Backup erneut anwenden, Verknüpfungen/Constraints/Scopetests prüfen, Form-/Job-/Report-Smoke. Gemessene Dauer und fehlende Dateien dokumentieren. Erst nach fachlicher Entscheidung umschalten; externe Versandjobs bleiben während Restore pausiert.

Vor echtem Pilot ersten Restore nachweisen; dann monatliche Übung im Pilot oder nach wesentlicher Datenänderung. Bei externen Kunden strengere RPO/RTO nach Vertrag/Technik neu festlegen und PITR/Objektversionierung entsprechend finanzieren.

## Betrieb und Reparatur

Queuealter >5 min, Workerheartbeat >120 s, wiederholte fehlende Kostenbelege oder Dead Letter im Kontrollzentrum anzeigen. Täglicher Verbrauchsabgleich, wöchentlich Fehler-/Rechteablaufreview, monatlich Restore/Scout/Skillreview nach freigegebenem Budget. Alerts per Mail/Chat erst nach eingerichtetem autorisiertem Kanal; bis dahin kein behaupteter Nachrichtendienst.
