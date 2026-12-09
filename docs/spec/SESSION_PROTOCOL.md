# Mehrtägige und chatübergreifende Entwicklung

## Eine Quelle pro Information

| Information | Kanonische Datei / Ort | Andere Dateien |
| --- | --- | --- |
| Produktentscheidung | MASTER_CONCEPT.md + dokumentierter Change Request | Nur D-ID referenzieren |
| Anforderung / Testzuordnung | PRODUCT_REQUIREMENTS.md + TRACEABILITY | Backlog referenziert IDs |
| Architekturentscheidung | DECISION_LOG.md | Architektur beschreibt aktuellen Stand |
| Aufgaben und Status | BACKLOG.md / contracts/backlog.json aus gemeinsamer Pflege | PROJECT_STATUS fasst nur zusammen |
| Aktiver Task | CURRENT_TASK.md | HANDOVER verlinkt, kopiert nicht den ganzen Task |
| Ausgeführte Tests | evidence/<task-id>/ plus SHA | TEST_PLAN enthält Prüfvorgaben, keine Erfolgsbehauptung |
| Zugang / Capability | INTEGRATION_REGISTRY, Secretstore separat | Status enthält nur Blockaden-ID |
| Kosten | Reales Ledger, in Entwicklung kostenbezogene Evidence | COST_MANAGEMENT ist Plan, kein Istkonto |
| Neue Sitzung | CLAUDE + PROJECT_STATUS + CURRENT_TASK | Fachdateien nur bei Bedarf |

## Startprotokoll

1. Arbeitsverzeichnis, Gitstatus, Branch, Remote, letzte Commits und uncommittete Änderungen prüfen. Unbekannte Änderungen als Arbeit eines anderen behandeln, nicht bereinigen.
2. Drei Bootstrapdateien lesen; letztes HANDOVER nach Bedarf. Datum und HEAD gegen letzte Evidenz abgleichen.
3. Aktiven Task und Abhängigkeiten prüfen. Nicht abgeschlossene Tests, Migrationen, Zugänge oder Freigaben erfassen. Nur tatsächlich bestehende Repo-Skripte ausführen; Paketdateien sind noch kein Appcode.
4. Wenn vorheriger Task unvollständig, zuerst sichere Fortsetzung/Fehlerbehebung statt blind nächsten Task starten. Bei bestandener Abnahme nächsten bereiten Task wählen.
5. Relevante ADR, Anforderung, API-/Datenfelder und Skills laden, keine vollständigen Archive. Aktuelle offizielle Doku nur für tatsächlich geänderte/unsichere Schnittstelle erneut prüfen.
6. CURRENT_TASK mit Ziel, Scope, erwarteten Dateien, Tests, Budget und nächstem Checkpoint aktualisieren. Dann entwickeln.

## Abschlussprotokoll

Relevante Prüfungen ausführen, Ergebnisse mit Umgebung/Datenart/Exitcode/SHA sichern. Geänderte Dateien anhand git diff erfassen. Task und Traceability nur bei erfüllter Abnahme schließen; fehlender Livebeleg bleibt offen. Status, Bugs, Blockaden und ADR aktualisieren. Thematischen Commit erstellen, wenn sinnvoll; niemals Nutzeränderungen ungeprüft bündeln. Anschließend HANDOVER mit SHA, aktuellem Task, Testevidence, fehlenden Schritten und exakt nächster Aktion aktualisieren. Ein nicht committbarer Zwischenstand erhält explizite Dateiliste und Grund, keine falsche Commitbehauptung.

Evidence-SHA: Test gegen Code-HEAD oder explizit content digest/working tree, anschließend Implementierungscommit; Resultate committen mit getesteter Quell-SHA. Ein nachträglicher reiner Dokumentationscommit ändert den getesteten Code nicht, muss jedoch als solcher bezeichnet werden. Kein unmögliches selbstreferenzielles „Commit enthält seine eigene SHA“-Versprechen.

## Kontext- und Tokenbudget

Bootstrap soll ungefähr 1.500–2.500 Tokens umfassen; dieses CLAUDE-Baselineformat beim echten Repoeinzug bei Bedarf verdichten. Nicht gesamten MASTER_CONCEPT in jeden Chat kopieren. Pro Task nur IDs/Abnahme und benötigte Module laden. rg gezielt nutzen, große Logs nur auf Fehlerausschnitte; erfolgreiche Routineprüfungen kompakt zusammenfassen. Artefakt-/Versionshash statt kompletten alten Prompt wiederholen.

Routineklassifikation kleine Modelle, Planung Standard, Premium begründet und budgetiert. Keine agentische Doppelprüfung jeder simplen Codezeile. Sicherheits- und Budgetlogik deterministisch prüfen. Promptcaching nur für stabile häufig verwendete Prefixes und real gemessene Cachehits. Kontextkompression ist Zusammenfassung, kein Ersatz für Git-/Testergebnis. Bei ca. 70 % verfügbarer Kontextkapazität Übergabe vorbereiten, vor komplexem neuem Task Checkpoint setzen.

## Wiederaufnahme nach Störung

| Zustand | Sichere Reaktion |
| --- | --- |
| Nicht committete Änderungen | Diff/Autorenschaft prüfen, erhalten; gezielte Tests, dann passende Fortsetzung |
| Letzter Commit defekt | Ursache/Tests prüfen; bevorzugt korrigierender Commit, kein destruktives Zurücksetzen |
| Migration halb angewandt | DB-Migrationsstatus und Transaktionsverhalten prüfen; kompatibler Reparaturplan mit Backup, kein blindes rerun |
| Test fehlgeschlagen | Fehler als aktuell behandeln; kein Abgeschlossen-Status aus altem Chat übernehmen |
| Zugang abgelaufen | Betroffenen Adapter/Jobs blockieren, unabhängigen Kern weiterentwickeln |
| Freigabe ausstehend | Konkretes Ergebnis und Entscheidung referenzieren; abhängige externe Aktion warten lassen |
| Anforderungen geändert | Change Request mit betroffenen IDs; Architektur/Tests/Backlog anpassen |
| Kontext verloren | Bootstrap, Gitdiff/-log und letzte Evidence rekonstruieren; Unbekanntes als unbekannt kennzeichnen |
| Parallele Agenten | Task-/Dateibesitz prüfen; isolierte Worktrees, genau ein Integrationsowner; DB-Migrationen sequenziell integrieren |

## Fortschritt und Managementreporting

Fortschritt = abgenommene gewichtete Aufgaben / versionierter Baselineumfang; Gewichte sind festgelegter Aufwand, keine Zeilenzahl. Teilabnahme nur auf expliziter Unteraufgabe; Parent bleibt offen. Scopezuwachs ändert Nenner und wird berichtet. Produktivquote separat. Ein „großes Dashboard fertig“ ohne Daten-/Fehler-/Berechtigungsabnahme zählt 0 abgeschlossene Funktionen.

Täglicher Bericht nach templates/DAILY_REPORT.md und kompakter Jarvis-Vertrag. Berichte erzeugen/exportieren ist nicht gleich automatischer Versand. Benachrichtigung nur über aktivierten autorisierten Kanal. PROJECT_STATUS knapp halten, Langhistorie im CHANGELOG und Evidenzspeicher.
