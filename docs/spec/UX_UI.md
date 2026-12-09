# UX/UI-Konzept

## Informationsarchitektur

Permanenter Organisations-/Unternehmenswähler zeigt aktive Firma und erlaubten Umfang. Übergreifende Ansicht ist explizit und aggregiert ausschließlich autorisierte Firmen; „alle Unternehmen“ ist keine Zugriffsberechtigung. Suche, Chat und Uploads erben den sichtbaren Scope. Bei Firmenwechsel werden noch nicht gesendete Aufträge neu zugeordnet oder zur Bestätigung vorgelegt.

| Navigation | Inhalt / Kernaktionen | Leere-/Fehlerzustände |
| --- | --- | --- |
| Command Center | Firmenlage, Chat, gespeicherte Pläne, nächste Entscheidungen | Unbekannte Kennzahl, Modell nicht verfügbar, Job blockiert |
| Unternehmen | Profil, Geschäftsmodell, Nutzer, Quellenbestätigung | Noch nicht bestätigtes Profil, fehlendes Firmenrecht |
| Strategie | Versionen, Ziele, Szenarien und Änderungsreview | Keine Datenbasis, überfälliger Review |
| Kampagnen | Liste, Briefing, Aufgaben, Kalender, Content, Freigaben, Resultate | Unvollständiges Briefing, pausierte Ausführung |
| Marketingkanäle | Aktivierte Kanäle mit eigenem Arbeitsbereich | Manuell betreut oder nicht verbunden sichtbar |
| Content Studio | Text/Creative/Layout, Varianten und Produktion | Providerbudget leer, fehlende Rechte, Renderfehler |
| Medienbibliothek | Suche, Upload, Versionen, Rechte und Verwendung | Quarantäne, Ablaufrechte, fehlende Quelldatei |
| Vertrieb / CRM | Leads, Scores, Gründe, Kontakte, Chancen, Wiedervorlagen | Fehlende Angaben; deaktivierte Salesfunktion erklärt |
| KI-Abteilungen | Rollen, aktuelle Jobs, aktive Version, Qualität | Keine laufende Aufgabe ist normal, kein künstliches Aktivitätsblinken |
| Aufgaben / Automatisierungen | Menschliche/Agentenaufträge, DAG, Fristen, Zeitpläne | Blockaden/Abhängigkeiten statt unklarer Spinner |
| Controlling | Zeitraum, Herkunft, Kosten, Attribution, Szenariovergleich | Unknown/partial/stale/test deutlich beschriften |
| Integrationen | Verbinden, Scope, Capability, letzter Beleg, Reparatur | Not verified, expired, manual only statt grüner Demos |
| Einstellungen | Rollen, Features, Autonomie, Budgets, Datenschutz, Export | Ungespeicherte Änderung / Konflikt mit neuer Version |

Globale Freigaben und Kosten sind über Command Center und jede betroffene Kampagne erreichbar; zusätzliche verstreute Datenkopien vermeiden. Kampagnenansicht hat Tabs Übersicht / Plan / Content / Ausführung / Leads / Auswertung. Im Channelkontext dieselben Objekte mit Filter statt zweites Contentobjekt.

## Designsystem als Spezifikation

- Grundfläche #F5F7FA, Panels #FFFFFF, Text #172334, Sekundärtext #526277, Linien #DCE3EB. Command Center optional #101B2D mit Text #F4F7FC und Akzent #71D6C1. Inhalt hat Vorrang vor Animationen.
- Akzent #096B58 auf hellen Flächen; Warnung #8A4B08, Fehler #B42318, Info #175CD3. Kontraste vor Umsetzung messen; Farbnamen sind keine Behauptung bestandener WCAG-Prüfung.
- Systemschrift/Inter nur mit geklärter Lizenz und Fontbereitstellung. Body 14–16 px, Labels 13–14 px, H1 28 px, Zahlen tabellarisch. 4/8/16/24/32-px-Raster, Ecken 10 px, leichte Schatten, keine übertriebene Glaseffektoberfläche.
- Komponenten: CompanySwitcher, StatCard mit Quelle/Datenstand, DataTable mit stabilem Filter/Cursor, StatusBadge mit Text/Icon, EvidenceLink, JobTimeline, ApprovalDiff, BudgetBar mit reserviert/gebucht, AssetVersionPicker, EmptyState, ErrorPanel und ConfirmAction.
- Statuswortlaut: Entwurf, Freigabe ausstehend, Warteschlange, Läuft, Prüfen, Fertig, Pausiert, Blockiert, Fehlgeschlagen, Abgebrochen. Abbruch angefordert ist sichtbar bis wirksam. Nicht verbundene Integration hat keinen Erfolgsstatus.
- Tastaturzugang, sichtbarer Fokus, Label, Fehlermeldung am Feld, reduzierte Bewegung und Screenreaderstatus. Mobile priorisiert Entscheidungen/Leads/Status; Produktion komplexer Printlayouts darf breitere Ansicht empfehlen, Kernzugriff bleibt möglich.

## Kernflüsse

Chatauftrag → Firmenkontext sichtbar → Plan mit Kostenobergrenze/fehlenden Angaben → interne Entwürfe → Review → freigabepflichtige externe Aktion → Ergebnisbeleg. Ein Chattext „erledigt“ ersetzt nie den Laufstatus. Geplante/echte/geschätzte Kosten unterscheiden.

Freigabeansicht: konkrete unveränderliche Vorschau, Diff zur letzten Version, Zielkanal/-konto, Quellen/Rechte, Budget, Ablauf und verantwortlicher Prüfer. Entscheiden mit Rechteprüfung und Versionskonfliktbehandlung. Eine nachträgliche Änderung erstellt neue Version; Button zeigt „neue Freigabe erforderlich“.

Leadeingang → Priorisierung mit Coverage/Gründen → Zuweisung → menschliche Bearbeitung. Wolf-Smart-Energy-Nutzer sehen keine automatische Versandaktion. Kritischer Fehler nennt Ursache und nächste sinnvolle Maßnahme, nicht interne Stacktraces im Produkt.

## Wireframes

[Command Center](wireframes/command-center.svg) und [Kampagnenfreigabe](wireframes/campaign-review.svg) sind präzise statische **Gestaltungsentwürfe**, keine laufende App und kein Nachweis implementierter Funktionen. Angezeigte Beispieldaten sind entsprechend markiert. Umsetzung soll echte Zustände und leere Werte übernehmen, keine Demo-KPIs in Liveansichten.
