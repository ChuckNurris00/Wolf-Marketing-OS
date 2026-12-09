# Erster Produktpilot: Daimlerstraße, Sankt Augustin

## Nutzen und Grenzen

Wolf Smart Energy möchte Eigentümer geeigneter Flachdachhäuser erreichen. Die Siedlung ist Joels vorgegebene Kampagnenidee. Dachbestand, Haushaltszahl, Eigentümerstatus, technische Eignung, Anlagenerträge und Wirtschaftlichkeit wurden nicht recherchiert/verifiziert. Keine individuelle Adresse oder Person aus der Straßenlage ableiten. Kein Anspruch auf exklusive Gebietsnutzung.

Die M1-Funktion soll eine reale Kampagne **vorbereiten und nach Freigabe messbar betreiben** können. In dieser Planungsphase wird keine Kampagne veröffentlicht, kein Flyer gedruckt und kein Kontakt angeschrieben.

## Erforderliches Briefing

Company, verantwortliche rechtliche Einheit, Ansprechpartner, Zielgebiet, verifiziertes Angebot, erlaubte Claims und Quellen, CI-Assets, Zielhandlung, Zeitraum, Druckauflage/Verteilmenge, Kostendeckel, Verteilteam, Freigabeowner und Datenschutztexte. Unbekannte Felder als offen führen. Mindestzielhandlung: „Beratung zur möglichen PV-Nutzung eines Flachdachs anfragen“, ohne Ertrags-/Preisgarantie.

## Ablauf und Abnahme

| Schritt | Ergebnis | Ausführung | Pflichtbeleg |
| --- | --- | --- | --- |
| 1 Gebiet/Briefing prüfen | Quellen und offene Fragen, keine erfundenen Haushalte | Mensch + A-STR | Bestätigtes Briefing |
| 2 Kampagne anlegen | UUID, Ziele, Printkanal, Budget, Verantwortliche | Anwendung | DB-Objekt und Audit |
| 3 Inhalte planen | Texte, CTA und Varianten, überprüfbare Claims | A-CRV | ContentSpec + Quellen |
| 4 Flyer rendern | Druckfähiger Entwurf und digitale Vorschau | A-DES + Renderer | Tatsächliche Datei, Maße, Prüfliste |
| 5 Landingpage erstellen | Responsive Vorschau mit echtem Leadformular | A-WEB | Preview-URL in Staging und Code/Versionsbeleg |
| 6 QR erzeugen | Kurzcode zu festem freigegebenem Ziel | Deterministisch | Im exportierten Flyer gescannter QR |
| 7 Qualität/Freigabe | Versionsgebundener Prüfbericht und Entscheidung | QA + menschlicher Reviewer | Digest von Flyer/Seite, Budget und Ziel |
| 8 Veröffentlichung/Druck | Autorisierte Seite live; Druckbestellung nur gesondert berechtigt | Adapter / Mensch | Provider-/Deploymentbeleg, echte Rechnung/Kosten |
| 9 Verteilung | Mengen, Zeitraum, grobes Gebiet, Restmenge | Mitarbeiter | Bestätigter Verteilbeleg ohne Personendaten |
| 10 Anfrage | Ein Lead pro gültiger Submission | Öffentliches Formular | Persistierter Eingang trotz KI-Ausfall |
| 11 Einstufung | Kriterien, Datenlücken und Zuständigkeit | Regeln + A-SAL optional | Versionierter Score, menschliche Prüfung |
| 12 Messung/Review | Kosten, Aufrufe, gültige Leads, Outcomes/Unbekannt | Analytics + A-CTL | Report mit Quelle und Datenstand |

## Konkrete Inhalts-/Formanforderungen

Flyerformat als initialer Vorschlag DIN A5, druckereispezifischer Beschnitt erst nach Auswahl. Freie QR-Ruhezone, realer Scan aus gedruckter Testseite, ausreichend große Kontaktangaben. Farben/Schriften aus bestätigter CI, keine erfundenen Kundenlogos oder Referenzen. Druckfreigabe prüft die tatsächliche exportierte Datei, nicht nur den Editor.

Landingpage: klares Angebot, Eignung nur als Prüfgegenstand, Verantwortlicher/Impressum/Datenschutz erreichbar, Kontaktformular mit Name, E-Mail, optional Telefon, Postleitzahl und Nachricht. Dach-/Eigentümerangaben freiwillig und als Selbstauskunft; keine unnötigen Sensitivdaten. Absendebutton, echte Fehler-/Erfolgszustände, Spamabwehr. Anfragebeantwortung getrennt von optionalem, nicht vorausgewähltem Marketing-Opt-in. Ohne optionales Tracking/Marketingopt-in bleibt Anfrage möglich.

Initiales Scoring als überprüfbarer Vorschlag: Region passend 30, ausdrücklich gewünschte PV-Beratung 30, Flachdach-Selbstauskunft 20, angegebener Zeithorizont 20. Fehlende Kriterien werden **nicht als falsch** gewertet. Score = gewichtete Summe nur bekannter Kriterien / bekannte Maximalpunkte ×100; Coverage = bekannte Maximalpunkte/100. Bei Coverage <0,6 keine automatische Priorisierung, sondern „Daten ergänzen“. Positive Selbstauskunft ist keine technische Eignungsprüfung. Region und Zeithorizontregeln vor Freischaltung von zuständigem Mitarbeiter bestätigen.

## M1-Konfiguration Wolf Smart Energy

Salesfeatures: inbound.capture, lead.classify, lead.prioritize und human.assignment. Ausgeschaltet: outbound.send, auto.followup, quote.binding, order.commit. Ein globaler CMSO-Plan kann diese Sperren nicht umgehen. Interessenten werden von zuständigen Mitarbeitern beraten; die kaufmännische Abwicklung bleibt außerhalb dieses Piloten.

## Datenabnahme

Eine künstliche Anfrage liefert Formular-/Worker-/Scoringbeleg ohne echte Personendaten. Für Pilotbetrieb erst danach Daten-/Anbieterfreigabe. Outcome zunächst manuell bestätigt mit Herkunft oder aus kaufmännischem OS. Nicht angebundenes Revenuefeld zeigt „noch nicht verfügbar“. Physische Verteilung wird nicht aus QR-Clicks als erledigt abgeleitet.
