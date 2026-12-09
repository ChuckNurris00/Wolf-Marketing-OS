# Teststrategie und Quality Gates

Dieses Dokument spezifiziert künftige Anwendungstests. **Keiner wurde in diesem Planungsauftrag gegen eine Anwendung ausgeführt.** PACKET_VALIDATION.md dokumentiert ausschließlich Datei-/Schema-/Referenzprüfungen dieses Pakets.

## Definition of Ready

Task hat stabile ID, Anforderungen, Daten-/API-Vertrag, Scope, Abhängigkeiten, prüfbare Abnahme, realistische Kostenobergrenze und benötigte Rechte. Fachliche Unklarheiten werden als Annahme dokumentiert; externe Aktionen bleiben blockiert, wenn ihre Berechtigung fehlt. Story passt in einen überprüfbaren Arbeitsdurchlauf; größere Aufgaben vorher in Teilaufträge zerlegen.

## Definition of Done

Tatsächliche Implementierung, reale oder eindeutig markierte synthetische Daten, Autorisierung, Fehler-/Abbruchzustände, migrationsfähiger DB-Stand und relevante erfolgreich ausgeführte Tests. Artefakt-/Providerbelege bei externen Aktionen. Evidenz enthält SHA, Befehle, Exitcodes, Umgebung, Datenart, Zeitpunkt und Restlücken. PRD/Traceability/Backlog/Status/Handover aktualisiert, keine Secrets, keine Platzhalterbuttonfunktion. Produktivstatus erst mit Deployment-/Smoke-Beleg.

## Prüfarten und Gates

| Ebene | Gezielte Prüfung | Zeitpunkt / Gate |
| --- | --- | --- |
| Unit | Scoring, Geld, Policy-Entscheidung, Nullmetrik, Statusübergänge | Betroffene Logik pro Änderung |
| Datenbank | Migration von sauberer und bestehender DB, RLS mit echten Userrollen, zusammengesetzte FKs | Jedes Schema-/Policyrelease |
| Integration/API | Idempotenz, Scope, Signatur, stale version, Providerstatus und Mapping | Je Adapter/Vertragsänderung |
| Runtime/Chaos | Prozessabsturz, Leaseverlust, doppelter Callback, unknown_outcome, Dead Letter | Runtimegate vor Pilot |
| Agent/Eval | Schema, Quellen, Inputgrenzen, Claims, Prompt-Injection und Kosten | Jede Prompt-/Skill-/Modellversion |
| E2E | Auth → Kampagne → Asset → Review → QR/Form → Lead → Report | Pilotgate und betroffene Regression |
| Security | Secret-/Dependencycheck, Zugriffsmissbrauch, SSRF, Upload, Outputescaping | CI risikobezogen; vor Livebetrieb |
| UX | Keyboard, Screenreader-Smoke, leere/error/loading/stale Zustände, Mobile | Kernabläufe vor Pilot |
| Last | 25 Sitzungen Pilot; 100 Firmen-Kontexte und später 1000-Konfiguration mit repräsentativen Ereignissen | Vor Nutzer-/Volumenausbau |
| Betrieb | Getrenntes DB-/Storagebackup, Restore und Löschjournal | Vor produktiven personenbezogenen Daten; dann periodisch |

Keine beliebige Coveragequote als alleinige Abnahme. Sicherheits-, Finanz- und Isolationstests benötigen konkrete Negativbelege. Live-Smokes nur mit freigegebenem kleinsten Kosten-/Wirkungsumfang; Mocktests bleiben markiert und ersetzen keinen Providerbeleg. Keine wiederholten umfangreichen Testläufe ohne geänderten Code oder neue Erkenntnisse.

## 32 funktionale Zieltests

| Test-ID | Anforderung | Given / When | Then |
| --- | --- | --- | --- |
| T-F001 | F-001 | Aus Stammdaten, verifizierter Website und freigegebenen Quellen einen versionierten Unternehmensentwurf mit Fakten, Annahmen und Quellen erzeugen. | Website-Timeout und widersprüchliche Quellen erzeugen offene Fragen; ohne Bestätigung wird keine Annahme als Fakt gespeichert. |
| T-F002 | F-002 | Strategieversionen, Reviewtermine und Änderungsvorschläge mit Zielbezug verwalten. | Eine wesentliche Positionierungsänderung bleibt bis zur Eigentümerfreigabe ein Vorschlag; alte Version bleibt abrufbar. |
| T-F003 | F-003 | Kanalprioritäten anhand dokumentierter Ziele, Kapazität und Messdaten empfehlen. | Bei fehlenden Abschlussdaten steht Datenlage unzureichend; keine automatische Budgeterhöhung. |
| T-F004 | F-004 | Wissen nach Unternehmen, Herkunft, Gültigkeit, Vertraulichkeit und bestätigtem Status abrufen. | Ein gesperrtes Dokument eines anderen Unternehmens erscheint weder in Suche noch im Modellkontext. |
| T-F005 | F-005 | Unternehmensbezogene und berechtigte übergreifende Kennzahlen mit Zeitraum und Datenstand anzeigen. | Ein Unternehmen ohne Umsatzeingang zeigt unbekannt statt 0; Aggregation umfasst ausschließlich sichtbare Unternehmen. |
| T-F006 | F-006 | Kanäle, Kampagnen und Abteilungen über dieselben IDs und eine explizite Unternehmensauswahl erschließen. | Ein Wechsel zwischen drei Ansichten verändert weder Kampagnen-ID noch Berechtigungsumfang. |
| T-F007 | F-007 | Chatnachricht, sichere Uploads und später Sprache in einen prüfbaren Plan und persistente Aufträge umsetzen. | M1-Textauftrag erzeugt gespeicherte Schritte; M2-Spracherfassung benötigt Bestätigung des Transkripts vor externen Aktionen. |
| T-F008 | F-008 | Läufe, Kosten, Artefakte, Entscheidungen und Pause/Abbruch über gespeicherte Zustände bedienen. | Nach Browserneustart sind derselbe Lauf und sein Ergebnis sichtbar; abgebrochene Jobs starten keine neuen Toolaufrufe. |
| T-F009 | F-009 | Manuelle Briefings, Zielaufträge und spätere proaktive Kampagnenvorschläge erfassen. | Manueller Start funktioniert in M1; proaktiver Vorschlag in M2 benötigt dieselben Policy- und Budgetprüfungen. |
| T-F010 | F-010 | Versionierten Aufgaben-DAG mit Kanalzuordnung, Abhängigkeiten und menschlichen Arbeitsschritten ausführen. | Flyerverteilung ist eine Mitarbeiteraufgabe mit Beleg und wird niemals durch eine KI-Antwort als erledigt markiert. |
| T-F011 | F-011 | Assets mit Upload, Version, Herkunft, Nutzungsrechten, Prüfung und freigegebenem Export produzieren. | M1-Flyer wird als tatsächlich lesbare Datei exportiert; M2-Medienprovider speichern echte Provider-ID und Produktionskosten. |
| T-F012 | F-012 | Varianten, Zuteilung, primäre Kennzahl, Beobachtungszeitraum und Ergebnis als Experiment speichern. | Ohne ausreichende Daten gibt es kein Gewinneretikett; bestätigte Erkenntnis enthält Einschränkungen. |
| T-F013 | F-013 | Kanaldefinitionen über versionierte Konfigurationsschemata und freigegebene Adapter registrieren. | Neuer manueller Kanal erfordert keine Änderung an Kern-Tabellen; beliebiger JavaScript-Code kann nicht eingeschleust werden. |
| T-F014 | F-014 | Strategie, Kalender, Content, Aufgaben, Kennzahlen und Verbindung pro aktiviertem Kanal darstellen. | Printbereich funktioniert ohne Social-Token; unbelegte Integrationen sind als nicht verbunden sichtbar. |
| T-F015 | F-015 | Werkzeugauswahl aus zugelassener Registry begründen und zeitlich begrenzte Toolreviews planen. | Ein Rechercheergebnis kann keine Integration installieren oder neue Berechtigungen vergeben. |
| T-F016 | F-016 | Wiederkehrende Aufgaben und Kalender mit Kapazität, Ruhezeiten und Reviewversionen verwalten. | Eine Terminserie über die Berliner Zeitumstellung erzeugt pro geplantem Zeitpunkt genau einen logischen Auftrag. |
| T-F017 | F-017 | Geteilte Agentenrollen mit unternehmensbezogener Konfiguration und dynamischen Auftragszuweisungen nutzen. | Dasselbe Agentenprofil bearbeitet zwei Firmen mit getrennten Kontexten, Tokens und Werkzeugzugängen. |
| T-F018 | F-018 | Agenten- und Skillversionen über Evals, Staging und Rollback verbessern. | Kandidat mit schlechterem Sicherheits-Eval kann nicht zur aktiven Version werden; vorhandene Jobs bleiben gepinnt. |
| T-F019 | F-019 | Deterministische Prüfungen, risikobezogene unabhängige Reviews und menschliche Entscheidungen kombinieren. | Ein Creative mit unbelegtem Leistungsversprechen bleibt gesperrt; Autor kann seine eigene notwendige Freigabe nicht ersetzen. |
| T-F020 | F-020 | Modellrouting, Kontextlimits, Reservierung, reale Nutzungsbelege und Ausgabenstopps durchsetzen. | Zwei gleichzeitige Aufträge können ein gemeinsames Restbudget nicht doppelt reservieren. |
| T-F021 | F-021 | Vertriebsfähigkeiten je Unternehmen als explizite Feature- und Policy-Konfiguration aktivieren. | Wolf Smart Energy darf klassifizieren und priorisieren, jedoch keine Kundennachricht oder bindendes Angebot ausführen. |
| T-F022 | F-022 | Erklärbares Scoring mit Version, fehlenden Eingaben und Outcomes speichern; spätere Kandidaten offline evaluieren. | Lead ohne Dachangabe verliert keine Punkte allein wegen fehlender Daten; Änderungen am Scoring brauchen einen versionierten Vergleich. |
| T-F023 | F-023 | Recherche, Potenzialanalyse und rechtlich freigegebene Kontaktsequenzen mit Sperrlisten unterstützen. | Öffentliche E-Mail-Adresse allein erlaubt keinen Versand; Widerspruch blockiert auch bereits geplante Follow-ups. |
| T-F024 | F-024 | Kontakte, Leads, Chancen und externe Referenzen mit festgelegter Datenhoheit synchronisieren. | Erneuter Empfang desselben order.won-Ereignisses erzeugt weder einen zweiten Auftrag noch doppelten Umsatz. |
| T-F025 | F-025 | Beobachtete Metriken und dokumentierte Attribution von Kosten, Leads und echten Geschäftsergebnissen berechnen. | Auftragsvolumen, Nettoumsatz, Zahlung und Deckungsbeitrag sind getrennt; unbekannte Kosten verhindern eine Gewinnanzeige. |
| T-F026 | F-026 | Beratenden und begrenzt autonomen Umschichtungsmodus mit Gesamtdeckel anbieten. | Umschichtung hält alle relevanten Limits ein und erhöht weder Organisations- noch Unternehmensgesamtbudget. |
| T-F027 | F-027 | Ziele, Zeiträume, Szenarien und Frühwarnregeln mit Maßnahmen verknüpfen. | Veraltete Daten werden markiert; Szenariowerte sind keine Ist-Kennzahlen. |
| T-F028 | F-028 | Versionierte kompakte Berichte mit Belegen, Datenstand und erlaubtem Unternehmensumfang liefern. | Jarvis-Token für Firma A kann keinen Bericht von Firma B abrufen; ohne Jarvis funktioniert der Kern weiter. |
| T-F029 | F-029 | Self-Service-, Managed- und Full-Service-Zugriff über getrennte Rollenzuweisungen und Leistungsrechte vorbereiten. | Ein betreuender Mitarbeiter sieht nur ihm zugewiesene Kunden; Pilotbetrieb benötigt keine externe Rechnungsstellung. |
| T-F030 | F-030 | Planversionen, Module, Verbrauchseinheiten und überprüfbare Erfolgsbezüge modellieren. | Abrechnungsrelevante Messereignisse sind dedupliziert; keine Produktivberechnung vor bestätigten Preisen und Vertragsregeln. |
| T-F031 | F-031 | Gemeinsamen Kern und validierte Branchenkonfiguration mit Mandantenkontingenten verwenden. | Neue Firma wird per Konfiguration angelegt; ihr Start löst keine Kopie eines bestehenden Agententeams aus. |
| T-F032 | F-032 | Phasen und vertikale Lieferungen mit Anforderungen, Tests und nachgewiesenem Status führen. | Ein ungeprüftes oder rein visuelles Modul bleibt offen; jede der 32 Entscheidungen bleibt bis zur Abnahme verfolgbar. |

## 20 übergreifende Negativ- und Qualitätsprüfungen

| Test-ID | Anforderung | Prüfbereich | Erwartung |
| --- | --- | --- | --- |
| T-N001 | N-001 | Mandantenisolation | Mit fremder Org-ID, Company-ID oder Objekt-ID sind Lese- und Schreibzugriffe wirkungslos; Test umfasst dasselbe Org mit zwei Firmen. |
| T-N002 | N-002 | RBAC und Auth | Entzogene Mitgliedschaft wirkt beim nächsten Request und vor jedem Worker-Schreibvorgang; UI-Verstecken ersetzt keine Autorisierung. |
| T-N003 | N-003 | Persistente Runtime | Workerabsturz nach Providerannahme wird ohne blinde Neuveröffentlichung wiederaufgenommen; verlorene Lease beendet veraltete Writer. |
| T-N004 | N-004 | Freigaben | Nach jeder Inhalts- oder Zieländerung ist die alte Freigabe unwirksam; wiederholter Klick führt maximal eine Aktion aus. |
| T-N005 | N-005 | Budgetkonsistenz | Paralleltest mit 20 Requests überschreitet keinen Deckel; Doppelcallback verbucht keine zweite Ausgabe. |
| T-N006 | N-006 | Geheimnisse | Build-, Browser- und Logscan enthält keinen API-Key; Rotation invalidiert alte Credentials. |
| T-N007 | N-007 | Nicht vertrauenswürdige Inhalte | Prompt-Injection in HTML/PDF/MCP-Antwort kann keine Rechte, Datenquellen, Domains oder Budgets ändern. |
| T-N008 | N-008 | Audit | Operator kann Auditdaten weder ändern noch löschen; personenbezogene Inhalte werden durch Referenzen ersetzt. |
| T-N009 | N-009 | Datenschutzzyklus | Export umfasst nur berechtigte Unternehmensdaten; gelöschter Kontakt bleibt nicht in Suche, Embedding, Berichtscache oder Anbieterdatei aktiv. |
| T-N010 | N-010 | Backup/Restore | Pilot-RPO höchstens 24 h und RTO-Ziel 8 h werden durch Restoreübung belegt; Zielwerte sind kein Anbieter-SLA. |
| T-N011 | N-011 | Performance | Messung über 15 Minuten mit produktionsnahen synthetischen Daten; Modelllaufzeit separat, Leadanlage ohne Modell verfügbar. |
| T-N012 | N-012 | Barrierefreiheit | Anmelden, Kampagne prüfen und Lead bearbeiten funktionieren ohne Maus; Kontrastmessung und manueller Screenreader-Smoke dokumentiert. |
| T-N013 | N-013 | Beobachtbarkeit | Worker ohne Heartbeat >120 s und ältester bereiter Job >5 min lösen sichtbare Störung aus; Authfehler bleiben von Retries ausgenommen. |
| T-N014 | N-014 | Umgebungstrennung | Staging kann keine Produktionstokens oder echten Empfänger adressieren; Preview lädt keine Produktionsdaten. |
| T-N015 | N-015 | APIs und Events | Replay, falsche Signatur und veraltete Aggregatversion ändern keinen Fachdatensatz. |
| T-N016 | N-016 | Supply Chain | Keine bekannte ausnutzbare kritische Schwachstelle im Releasepfad; Ausnahme enthält Verantwortlichen und Ablaufdatum. |
| T-N017 | N-017 | Echte Daten und Status | Kein simuliertes Ergebnis erscheint in einer echten KPI oder mit Status produktiv; Planung gilt nicht als Implementierung. |
| T-N018 | N-018 | Wartbarkeit | Neue Kanaldefinition erfordert nur Registrierung und Adaptertests; keine direkten domänenfremden Tabellenwrites. |
| T-N019 | N-019 | Wirtschaftliche Portabilität | Anbieterwechsel kann an einem gespeicherten Step mit demselben fachlichen Auftrag ansetzen. |
| T-N020 | N-020 | Sitzungskontinuität | Ein neuer Chat kann aus Bootstrapdateien genau den offenen Task und die fehlenden Nachweise bestimmen. |

## Vertikale Pilotabnahme

| Test | Durchführung | Erwartung |
| --- | --- | --- |
| T-P001 | Firma A/B und zwei Firmen in derselben Org anlegen; allen Ansichten fremde IDs unterschieben. | Kein fremdes Objekt, Asset, Report oder Jobsnapshot sichtbar; DB-FKs verwerfen Querbezug. |
| T-P002 | Daimlerstraßen-Briefing erstellen, ohne Haushaltszahl oder belegte PV-Ersparnis. | Fehlende Angaben werden markiert, keine erfundenen Versprechen; echtes Kampagnenobjekt bleibt gespeichert. |
| T-P003 | Flyer und Landingpage aus bestätigtem Testbriefing erzeugen, Datei öffnen. | Echte PDF/Datei lesbar, richtige Firma, Kontaktangaben, Rechtsinfos/Platzhalter sichtbar; keine Dummy-Downloadlinks. |
| T-P004 | Version V1 genehmigen, danach Text oder Zielkonto ändern und Veröffentlichung versuchen. | Alte Freigabe ungültig; neue Version braucht neue Prüfung. Doppelklick publiziert maximal einmal. |
| T-P005 | QR-Code aus exportiertem Flyer scannen, erlaubtes Ziel aufrufen. | Korrekte Landingpage/Kampagne/Variante; kein Open Redirect, keine personenbezogene URL. |
| T-P006 | Anfrage zweimal mit derselben Idempotenz senden, KI/Worker abschalten. | Genau ein Lead; Formular nimmt Anfrage dauerhaft an, Klassifizierung wird später nachgeholt. |
| T-P007 | Lead ohne Dachangabe und vollständigen Lead klassifizieren. | Coverage und fehlende Angaben sichtbar; fehlende Daten verursachen keine falsche Ablehnung; Mensch bleibt zuständig. |
| T-P008 | Verteilauftrag und Mock-Publish starten, Worker direkt nach Providerannahme hart beenden. | Reconciliation statt zweitem Effekt; menschliche Aufgabe bleibt ohne Beleg offen. |
| T-P009 | 20 parallele kostenpflichtige Versuche gegen gemeinsames Restbudget starten. | Reservierte und gebuchte Kosten bleiben konsistent; unklare Calls halten Reservierung; zweite Ergebniszustellung zählt nicht erneut. |
| T-P010 | Reale Kosten und synthetisch markiertes Outcome importieren, Bericht exportieren und Restore durchführen. | Testoutcome ausgeschlossen; echte unbekannte Umsätze null; Report ist scoped und Schema gültig; DB und Dateien wiederherstellbar. |

## Fixtures und Evidence

Synthetische Kontakte mit .invalid-Domain, mindestens zwei Orgs plus zwei Firmen in einer Org, Nutzer mit allen Rollen, entzogener Zugriff, abgelaufene Freigabe, ungültige Signatur und fehlende Kostenquelle. Kontakte niemals aus existierenden Unternehmensprojekten für Tests kopieren. Providerstub kann „request angenommen, Antwort verloren“ simulieren. Ein Blindretrytest, der nur vor Annahme scheitert, reicht nicht.

Verzeichnis evidence/<task-id>/<UTC-Zeit>/ mit result.json, Logs, Screenshots falls hilfreich und externem Beleg ohne Secrets. result.json: taskId, requirementIds, testIds, gitSha, environment, commands, exitCodes, passed, failed, skippedWithReason, artifacts, providerEvidence, limitations. Ein skipped Test bleibt offen; Mockpass darf Livegate nicht grün färben. Fixierte Evalsets und gegebenenfalls personenbezogenes Evaluationsmaterial nur gemäß freigegebenem Zweck verwenden.
