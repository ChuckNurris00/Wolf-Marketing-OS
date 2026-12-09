# Product Requirements Document

Version 1.0 · Baseline 09.12.2026 · Owner Joel Wolf.

## Ziel und Grenzen

Ein eigenständiges, mandantenfähiges Marketing- und optionales Vertriebsprodukt mit nachvollziehbaren Agentenaufträgen. Interne Piloten liefern wirtschaftliche Evidenz vor SaaS-Verkauf. Die Gesamtvision umfasst alle 32 Entscheidungen; eine M1-Auslieferung ist ausdrücklich keine Vollabnahme der Gesamtvision.

Geschäftsziele als **zu bestätigende Pilotziele**: eine echte Kampagne von Briefing bis Messung abwickeln; mindestens 30 % weniger dokumentierter menschlicher Vorbereitungsaufwand gegenüber einem manuell protokollierten Vergleich; jede externe Aktion und jeder variable Providerverbrauch einem Unternehmen zuordnen. Kein garantierter Umsatz oder Lead-CPL. Auflage und Erfolgsziel erst nach realem Budget und Bestandsprüfung festlegen.

Nicht Teil des Produkts: persönliche Jarvis-Aufgaben außerhalb der Firmen, bindende Angebotskalkulation, Rechnungs-/Zahlungs-/Mahnlogik, autonome juristische Freigabe, nicht autorisierte Plattformsteuerung. Angebote im CRM sind Referenzen oder unverbindliche Vorbereitungen. M1 enthält keine bezahlten Werbekonten, Social-Media-Publishing-API, automatische Akquise oder produktive Kundenabrechnung.

## Nutzer und Kernabläufe

| Rolle | Bedarf | Rechteprinzip |
| --- | --- | --- |
| Joel / Organisations-Owner | Firmenüberblick, Limits, wesentliche Entscheidungen | Keine automatische Vollmacht in rechtlich fremden Firmen; explizite Mitgliedschaften |
| Unternehmens-Admin | Stammdaten, Mitarbeiter, Integrationen | Eigenes Unternehmen; kein Plattform-Superadmin |
| Marketing-Operator | Kampagne, Content, Aufgaben | Entwurf/Antrag; Budgetänderungen nur mit Zusatzrecht |
| Reviewer | Version und Veröffentlichung prüfen | Freigaberecht getrennt von Autorenschaft bei erhöhtem Risiko |
| Sales-Mitarbeiter | Leads prüfen, Outcome nachtragen | Nur aktivierte Sales-Funktionen |
| Analyst / Viewer | Kennzahlen lesen | Keine Kontakte exportieren ohne Exportrecht |
| Mitarbeiter vor Ort | Flyerverteilung und Beleg | Zugewiesene Aufgaben, keine freie Kundendatenansicht |
| Service / Jarvis | Begrenzt Berichte lesen | Token mit Unternehmen und Scopes; kein menschlicher Login |
| Interessent | Anfrage stellen | Öffentliches Formular, niemals interner Tabellenzugriff |

UC-01 Unternehmen onboarden → Quellen prüfen → Strategie bestätigen. UC-02 Chatbriefing → persistenter Plan → Assets → Freigabe → Veröffentlichung → menschliche Verteilung. UC-03 QR → Landingpage → Anfrage → erklärbare Einstufung → zuständiger Mitarbeiter. UC-04 Rechnungssystem liefert Outcome → Kostenabgleich → Bericht. UC-05 Worker fällt aus → Lease läuft ab → gespeicherter Step wird sicher wiederaufgenommen. UC-06 neuer Claude-Chat → Repositoryzustand prüfen → nächstes Arbeitspaket.

## Funktionale Anforderungen

Alle folgenden Anforderungen sind im Zielprodukt Muss; die Releasezuordnung setzt die Reihenfolge. M1 bedeutet bei mehrstufigen Anforderungen die ausdrücklich beschriebene Teilfunktion, nicht Vollabnahme.

| ID | Entscheidung | Funktion | Beginn | Zielpriorität | Implementierbare Anforderung | Abnahme |
| --- | --- | --- | --- | --- | --- | --- |
| F-001 | D-001 | KI-Onboarding | M1 | Muss | Aus Stammdaten, verifizierter Website und freigegebenen Quellen einen versionierten Unternehmensentwurf mit Fakten, Annahmen und Quellen erzeugen. | Website-Timeout und widersprüchliche Quellen erzeugen offene Fragen; ohne Bestätigung wird keine Annahme als Fakt gespeichert. |
| F-002 | D-002 | Dynamische Strategie | M2 | Muss | Strategieversionen, Reviewtermine und Änderungsvorschläge mit Zielbezug verwalten. | Eine wesentliche Positionierungsänderung bleibt bis zur Eigentümerfreigabe ein Vorschlag; alte Version bleibt abrufbar. |
| F-003 | D-003 | Marketingsteuerung | M2 | Muss | Kanalprioritäten anhand dokumentierter Ziele, Kapazität und Messdaten empfehlen. | Bei fehlenden Abschlussdaten steht Datenlage unzureichend; keine automatische Budgeterhöhung. |
| F-004 | D-004 | Unternehmensgedächtnis | M1 | Muss | Wissen nach Unternehmen, Herkunft, Gültigkeit, Vertraulichkeit und bestätigtem Status abrufen. | Ein gesperrtes Dokument eines anderen Unternehmens erscheint weder in Suche noch im Modellkontext. |
| F-005 | D-005 | Managementdashboard | M1 | Muss | Unternehmensbezogene und berechtigte übergreifende Kennzahlen mit Zeitraum und Datenstand anzeigen. | Ein Unternehmen ohne Umsatzeingang zeigt unbekannt statt 0; Aggregation umfasst ausschließlich sichtbare Unternehmen. |
| F-006 | D-006 | Vernetzte Navigation | M1 | Muss | Kanäle, Kampagnen und Abteilungen über dieselben IDs und eine explizite Unternehmensauswahl erschließen. | Ein Wechsel zwischen drei Ansichten verändert weder Kampagnen-ID noch Berechtigungsumfang. |
| F-007 | D-007 | KI-Kommandozentrale | M1 | Muss | Chatnachricht, sichere Uploads und später Sprache in einen prüfbaren Plan und persistente Aufträge umsetzen. | M1-Textauftrag erzeugt gespeicherte Schritte; M2-Spracherfassung benötigt Bestätigung des Transkripts vor externen Aktionen. |
| F-008 | D-008 | Kontrollzentrum | M1 | Muss | Läufe, Kosten, Artefakte, Entscheidungen und Pause/Abbruch über gespeicherte Zustände bedienen. | Nach Browserneustart sind derselbe Lauf und sein Ergebnis sichtbar; abgebrochene Jobs starten keine neuen Toolaufrufe. |
| F-009 | D-009 | Kampagneninitiierung | M1 | Muss | Manuelle Briefings, Zielaufträge und spätere proaktive Kampagnenvorschläge erfassen. | Manueller Start funktioniert in M1; proaktiver Vorschlag in M2 benötigt dieselben Policy- und Budgetprüfungen. |
| F-010 | D-010 | Kampagnenorchestrierung | M1 | Muss | Versionierten Aufgaben-DAG mit Kanalzuordnung, Abhängigkeiten und menschlichen Arbeitsschritten ausführen. | Flyerverteilung ist eine Mitarbeiteraufgabe mit Beleg und wird niemals durch eine KI-Antwort als erledigt markiert. |
| F-011 | D-011 | Creative-Produktion | M1 | Muss | Assets mit Upload, Version, Herkunft, Nutzungsrechten, Prüfung und freigegebenem Export produzieren. | M1-Flyer wird als tatsächlich lesbare Datei exportiert; M2-Medienprovider speichern echte Provider-ID und Produktionskosten. |
| F-012 | D-012 | Lernende Kampagnen | M2 | Muss | Varianten, Zuteilung, primäre Kennzahl, Beobachtungszeitraum und Ergebnis als Experiment speichern. | Ohne ausreichende Daten gibt es kein Gewinneretikett; bestätigte Erkenntnis enthält Einschränkungen. |
| F-013 | D-013 | Kanalökosystem | M2 | Muss | Kanaldefinitionen über versionierte Konfigurationsschemata und freigegebene Adapter registrieren. | Neuer manueller Kanal erfordert keine Änderung an Kern-Tabellen; beliebiger JavaScript-Code kann nicht eingeschleust werden. |
| F-014 | D-014 | Kanal-Arbeitsbereiche | M1 | Muss | Strategie, Kalender, Content, Aufgaben, Kennzahlen und Verbindung pro aktiviertem Kanal darstellen. | Printbereich funktioniert ohne Social-Token; unbelegte Integrationen sind als nicht verbunden sichtbar. |
| F-015 | D-015 | Programmauswahl und Scout | M2 | Muss | Werkzeugauswahl aus zugelassener Registry begründen und zeitlich begrenzte Toolreviews planen. | Ein Rechercheergebnis kann keine Integration installieren oder neue Berechtigungen vergeben. |
| F-016 | D-016 | Operations Management | M2 | Muss | Wiederkehrende Aufgaben und Kalender mit Kapazität, Ruhezeiten und Reviewversionen verwalten. | Eine Terminserie über die Berliner Zeitumstellung erzeugt pro geplantem Zeitpunkt genau einen logischen Auftrag. |
| F-017 | D-017 | KI-Organisation | M1 | Muss | Geteilte Agentenrollen mit unternehmensbezogener Konfiguration und dynamischen Auftragszuweisungen nutzen. | Dasselbe Agentenprofil bearbeitet zwei Firmen mit getrennten Kontexten, Tokens und Werkzeugzugängen. |
| F-018 | D-018 | Organisationsentwicklung | M3 | Muss | Agenten- und Skillversionen über Evals, Staging und Rollback verbessern. | Kandidat mit schlechterem Sicherheits-Eval kann nicht zur aktiven Version werden; vorhandene Jobs bleiben gepinnt. |
| F-019 | D-019 | Qualitätsmanagement | M1 | Muss | Deterministische Prüfungen, risikobezogene unabhängige Reviews und menschliche Entscheidungen kombinieren. | Ein Creative mit unbelegtem Leistungsversprechen bleibt gesperrt; Autor kann seine eigene notwendige Freigabe nicht ersetzen. |
| F-020 | D-020 | KI-Ressourcenmanagement | M1 | Muss | Modellrouting, Kontextlimits, Reservierung, reale Nutzungsbelege und Ausgabenstopps durchsetzen. | Zwei gleichzeitige Aufträge können ein gemeinsames Restbudget nicht doppelt reservieren. |
| F-021 | D-021 | Modulares Sales OS | M1 | Muss | Vertriebsfähigkeiten je Unternehmen als explizite Feature- und Policy-Konfiguration aktivieren. | Wolf Smart Energy darf klassifizieren und priorisieren, jedoch keine Kundennachricht oder bindendes Angebot ausführen. |
| F-022 | D-022 | Leadmanagement | M1 | Muss | Erklärbares Scoring mit Version, fehlenden Eingaben und Outcomes speichern; spätere Kandidaten offline evaluieren. | Lead ohne Dachangabe verliert keine Punkte allein wegen fehlender Daten; Änderungen am Scoring brauchen einen versionierten Vergleich. |
| F-023 | D-023 | Akquisesystem | M3 | Muss | Recherche, Potenzialanalyse und rechtlich freigegebene Kontaktsequenzen mit Sperrlisten unterstützen. | Öffentliche E-Mail-Adresse allein erlaubt keinen Versand; Widerspruch blockiert auch bereits geplante Follow-ups. |
| F-024 | D-024 | CRM und kaufmännische Anbindung | M1 | Muss | Kontakte, Leads, Chancen und externe Referenzen mit festgelegter Datenhoheit synchronisieren. | Erneuter Empfang desselben order.won-Ereignisses erzeugt weder einen zweiten Auftrag noch doppelten Umsatz. |
| F-025 | D-025 | Unternehmenscontrolling | M1 | Muss | Beobachtete Metriken und dokumentierte Attribution von Kosten, Leads und echten Geschäftsergebnissen berechnen. | Auftragsvolumen, Nettoumsatz, Zahlung und Deckungsbeitrag sind getrennt; unbekannte Kosten verhindern eine Gewinnanzeige. |
| F-026 | D-026 | Investitionsmanagement | M3 | Muss | Beratenden und begrenzt autonomen Umschichtungsmodus mit Gesamtdeckel anbieten. | Umschichtung hält alle relevanten Limits ein und erhöht weder Organisations- noch Unternehmensgesamtbudget. |
| F-027 | D-027 | Strategisches Management | M2 | Muss | Ziele, Zeiträume, Szenarien und Frühwarnregeln mit Maßnahmen verknüpfen. | Veraltete Daten werden markiert; Szenariowerte sind keine Ist-Kennzahlen. |
| F-028 | D-028 | Digitaler CMSO und Jarvis | M1 | Muss | Versionierte kompakte Berichte mit Belegen, Datenstand und erlaubtem Unternehmensumfang liefern. | Jarvis-Token für Firma A kann keinen Bericht von Firma B abrufen; ohne Jarvis funktioniert der Kern weiter. |
| F-029 | D-029 | Hybrides Geschäftsmodell | M4 | Muss | Self-Service-, Managed- und Full-Service-Zugriff über getrennte Rollenzuweisungen und Leistungsrechte vorbereiten. | Ein betreuender Mitarbeiter sieht nur ihm zugewiesene Kunden; Pilotbetrieb benötigt keine externe Rechnungsstellung. |
| F-030 | D-030 | Hybride Vergütung | M4 | Muss | Planversionen, Module, Verbrauchseinheiten und überprüfbare Erfolgsbezüge modellieren. | Abrechnungsrelevante Messereignisse sind dedupliziert; keine Produktivberechnung vor bestätigten Preisen und Vertragsregeln. |
| F-031 | D-031 | Branchenübergreifende Skalierung | M4 | Muss | Gemeinsamen Kern und validierte Branchenkonfiguration mit Mandantenkontingenten verwenden. | Neue Firma wird per Konfiguration angelegt; ihr Start löst keine Kopie eines bestehenden Agententeams aus. |
| F-032 | D-032 | Modulare Entwicklung | M0 | Muss | Phasen und vertikale Lieferungen mit Anforderungen, Tests und nachgewiesenem Status führen. | Ein ungeprüftes oder rein visuelles Modul bleibt offen; jede der 32 Entscheidungen bleibt bis zur Abnahme verfolgbar. |

## Nichtfunktionale und übergreifende Anforderungen

| ID | Bereich | Anforderung | Abnahme |
| --- | --- | --- | --- |
| N-001 | Mandantenisolation | Alle Tabellen, Storagepfade, Suchabfragen, Cache-Schlüssel, Queuejobs und Berichte strikt nach Organisation und Unternehmen isolieren. | Mit fremder Org-ID, Company-ID oder Objekt-ID sind Lese- und Schreibzugriffe wirkungslos; Test umfasst dasselbe Org mit zwei Firmen. |
| N-002 | RBAC und Auth | Owner, Admin, Operator, Reviewer, Analyst, Viewer, Service und menschliche Außendienstrollen serverseitig prüfen. | Entzogene Mitgliedschaft wirkt beim nächsten Request und vor jedem Worker-Schreibvorgang; UI-Verstecken ersetzt keine Autorisierung. |
| N-003 | Persistente Runtime | Jobs, Versuche, Schritte, Leases, externe Aktionen und Ergebnisse dauerhaft speichern. | Workerabsturz nach Providerannahme wird ohne blinde Neuveröffentlichung wiederaufgenommen; verlorene Lease beendet veraltete Writer. |
| N-004 | Freigaben | Aktion, Zielkonto, Unternehmensscope, Inhaltsdigest, Limits, Ablauf und Policyversion verbindlich an Genehmigung binden. | Nach jeder Inhalts- oder Zieländerung ist die alte Freigabe unwirksam; wiederholter Klick führt maximal eine Aktion aus. |
| N-005 | Budgetkonsistenz | Budgetreservierungen atomar über alle geltenden Dimensionen führen; unbekannte Nutzung bis Klärung reserviert halten. | Paralleltest mit 20 Requests überschreitet keinen Deckel; Doppelcallback verbucht keine zweite Ausgabe. |
| N-006 | Geheimnisse | Secrets nur verschlüsselt in einem getrennten Secretstore referenzieren und nie in Modellkontext/Clientlogs ausgeben. | Build-, Browser- und Logscan enthält keinen API-Key; Rotation invalidiert alte Credentials. |
| N-007 | Nicht vertrauenswürdige Inhalte | Externe Inhalte in Datenkanäle einschließen; Tool- und Datenzugriff durch Codepolicy begrenzen. | Prompt-Injection in HTML/PDF/MCP-Antwort kann keine Rechte, Datenquellen, Domains oder Budgets ändern. |
| N-008 | Audit | Alle risikorelevanten Entscheidungen und Zustandswechsel mit Actor, Zeit, Ergebnis und Version append-only protokollieren. | Operator kann Auditdaten weder ändern noch löschen; personenbezogene Inhalte werden durch Referenzen ersetzt. |
| N-009 | Datenschutzzyklus | Export, Sperrung, Aufbewahrung, Löschung und Löschweitergabe pro Datenklasse umsetzen. | Export umfasst nur berechtigte Unternehmensdaten; gelöschter Kontakt bleibt nicht in Suche, Embedding, Berichtscache oder Anbieterdatei aktiv. |
| N-010 | Backup/Restore | Datenbank und Objektdateien getrennt sichern und in isolierter Umgebung wiederherstellen. | Pilot-RPO höchstens 24 h und RTO-Ziel 8 h werden durch Restoreübung belegt; Zielwerte sind kein Anbieter-SLA. |
| N-011 | Performance | Für Pilot API-Lesen p95 <800 ms und Mutationen bis 202 p95 <1500 ms unter 25 aktiven Sitzungen anstreben. | Messung über 15 Minuten mit produktionsnahen synthetischen Daten; Modelllaufzeit separat, Leadanlage ohne Modell verfügbar. |
| N-012 | Barrierefreiheit | Kernabläufe nach WCAG-2.2-AA-Ziel mit Tastatur, sichtbarem Fokus und textuellen Statuskennzeichen gestalten. | Anmelden, Kampagne prüfen und Lead bearbeiten funktionieren ohne Maus; Kontrastmessung und manueller Screenreader-Smoke dokumentiert. |
| N-013 | Beobachtbarkeit | Korrelations-IDs, Heartbeat, Queuealter, Dead Letters, Fehlerklassen und Kostenabweichungen messen. | Worker ohne Heartbeat >120 s und ältester bereiter Job >5 min lösen sichtbare Störung aus; Authfehler bleiben von Retries ausgenommen. |
| N-014 | Umgebungstrennung | Lokal, Staging und Produktion mit eigenen Credentials, Daten und Outboundregeln betreiben. | Staging kann keine Produktionstokens oder echten Empfänger adressieren; Preview lädt keine Produktionsdaten. |
| N-015 | APIs und Events | Versionierte Verträge, Inbox/Outbox, Idempotenz, Signaturprüfung und Reihenfolgekontrolle verwenden. | Replay, falsche Signatur und veraltete Aggregatversion ändern keinen Fachdatensatz. |
| N-016 | Supply Chain | Versionen/Lockfile pinnen, Secretscan und Abhängigkeitsprüfung mit risikobezogenen Gates pflegen. | Keine bekannte ausnutzbare kritische Schwachstelle im Releasepfad; Ausnahme enthält Verantwortlichen und Ablaufdatum. |
| N-017 | Echte Daten und Status | Testdaten, simulierte Adapter, fehlende Werte und belegte Produktionsfähigkeiten eindeutig markieren. | Kein simuliertes Ergebnis erscheint in einer echten KPI oder mit Status produktiv; Planung gilt nicht als Implementierung. |
| N-018 | Wartbarkeit | Domänenmodule mit eindeutigen Eigentümern und versionierten Schnittstellen betreiben. | Neue Kanaldefinition erfordert nur Registrierung und Adaptertests; keine direkten domänenfremden Tabellenwrites. |
| N-019 | Wirtschaftliche Portabilität | Workflowzustand und Kerndaten in eigenen Tabellen halten; austauschbare Modell- und Integrationsadapter. | Anbieterwechsel kann an einem gespeicherten Step mit demselben fachlichen Auftrag ansetzen. |
| N-020 | Sitzungskontinuität | Codezustand, Aufgaben, Entscheidungen, Tests und Übergabe im Repository nachführen. | Ein neuer Chat kann aus Bootstrapdateien genau den offenen Task und die fehlenden Nachweise bestimmen. |

## Abhängigkeiten und Freigabegrenzen

M1 benötigt Auth/Isolation, persistente Runtime, Budgetkontrolle, sichere Dateien und mindestens eine überprüfte Generierungsschnittstelle. Daten und Dateien lassen sich auch vor KI-Zugriff manuell erfassen. Fehlendes Claude-Konto blockiert echte KI-Ausführung, nicht Leadanlage, Mandantenprüfung oder Vertragsentwicklung. Externes CRM und kaufmännisches OS sind optional; vertragskonformer Testadapter darf ausschließlich gekennzeichnete Testdaten liefern.

Autonomie 1 manuell, 2 assistiert, 3 teilautonom, 4 weitgehend autonom. Standard Pilot: Stufe 2. Die effektiv ausführbaren Aktionen sind die Schnittmenge aus Mitgliedschaft, aktivem Feature, Toolcapability, Integrationsscope, Budget und allen zutreffenden Policies. Ein restriktives Verbot schlägt eine permissive Unterregel. Änderungen an dieser Vererbungsregel benötigen ADR und neue Sicherheitstests.

## Änderungsverfahren

Neue Anforderungen erhalten neue IDs; bestehende IDs bleiben stabil. Eine Veränderung einer D-Entscheidung benötigt eine explizite Entscheidung Joels mit altem/neuem Text, Auswirkung und Datum. Technische Ergänzungen verändern keine Produktentscheidung. TRACEABILITY.csv enthält Beginn, fachlichen Zieltest, Aufgabe und Nachweisstatus; „abgedeckt“ bedeutet konzipiert, niemals implementiert.
