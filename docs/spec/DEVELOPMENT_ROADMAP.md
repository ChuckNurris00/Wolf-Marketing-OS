# Entwicklungsroadmap

## Wirtschaftlich begründete Reihenfolge

Erst echte isolierte Datenspeicherung und sichere Ausführung, dann eine vollständig nutzbare Kampagne, anschließend skalierbare Kanäle. Die gewünschte Gesamtvision bleibt bestehen. Intelligence wird vor dem Pilot nur so weit gebaut, wie Briefing, Quellen und Firmenkontext es brauchen; ein umfangreiches automatisches Marktforschungssystem ist keine Pflicht vor dem ersten Flyer.

| Release | Ergebnis / Epics | Features / Anforderungsbezug | Gate |
| --- | --- | --- | --- |
| M0 Entwicklungsbereitschaft | Inventar, separates Repo, Baseline, reproduzierbarer Start | DEV-001/002, F-032, N-020 | Istzustand geprüft, Build/Testwerkzeuge verfügbar |
| M1 interner vertikaler Pilot | Auth/Scope, Firmen, Runtime/Policy, Briefing, Print/Website/Formular, Leads, minimale Messung/Reports | Kernteile F-001/004–011/014/017/019–022/024–025/028; N-001–020 | T-P001..010, Isolation/Budget/Crash/Restore und echter begrenzter KI-Smoke |
| M2 Marketing Intelligence und Execution | Vollständiges Onboarding, Strategie, Kanalbuilder, Creative/Video, SEO/GEO, wiederkehrende Aufgaben, Sprache | F-002/003/012–016/027 sowie restliche Teile von F-001/007/009/011/014 | Kanalspezifische Vertrags-/Rechte-/E2E-Abnahmen |
| M3 Sales und kontrollierte Autonomie | CRM-Sync, zulässige Akquise, Experimente, Reallokation, versionierte Verbesserung | F-018/021–024/026/028 vollständig | Consent-/Suppressiontest, Outcomequalität und Budget-/Regressionsevals |
| M4 Kommerzialisierung | Externe Kunden, Servicezugriffe, Entitlements, Metering, validierte Tarife, Skalierung | F-029–031; F-030 als letzter kommerzieller Schritt | Verträge/Datenschutz/Preise bestätigt; Last-/Security-/Betriebsnachweise |

Die M1-Markierung einer Anforderung bedeutet keine Vollabnahme ihrer späteren Varianten. Parentaufgabe bleibt bis zur gesamten Zielprüfung offen. Beim Start jeder Phase Split in .1/.2-User-Stories mit konkreten Ergebnissen; keine stillen Scopekürzungen.

## Abhängigkeitstopologie

```mermaid
flowchart TD
  M0["Inventar und Repository"] --> ISO["Identität und Isolation"]
  ISO --> RUN["Runtime, Freigaben, Budgets"]
  ISO --> CTX["Firmenkontext und Briefing"]
  RUN --> PILOT["Flyer bis Leadmessung"]
  CTX --> PILOT
  PILOT --> EXEC["Weitere Kanäle und Medien"]
  EXEC --> SALES["Sales und Autonomie"]
  SALES --> SAAS["Externe Kunden und Abrechnung"]
```

## Aufwandsplanung

Ein Entwicklertag meint fokussierte Implementierung mit Prüfung, nicht verstrichene Kalenderzeit oder einen Claude-Chat. KI kann beschleunigen, beseitigt aber keine Integrationsreviews, Fehler oder menschliche Verantwortung. Erste belastbare Schätzung nach DEV-001 und Runtime-Spike neu erstellen.

Planungsbandbreiten: M0 2–5 Tage, M1 35–65 Tage, M2 25–50 Tage, M3 20–45 Tage, M4 20–50 Tage. Alle Module zusammen sind ein mehrmonatiges Produktprogramm; keine Zusage, dass die Gesamtsoftware in wenigen Tagen fertig wird. Einige vorbereitete Funktionen können früher genutzt werden. Detaillierte Taskschätzungen in BACKLOG.md sind Basiswerte; Differenzen zur Releasebandbreite umfassen Integration, Review und Unsicherheit und dürfen nicht unbesehen addiert werden.

Externe Wartezeiten separat: OAuth-/Appreview, Zugangsbeschaffung, CI-/Datenschutzprüfung und echte Kampagnenergebnisse können den Kalender verlängern. Keine angenommene Anbieter-Reviewdauer als Fakt ausgeben.

## Kleinste sinnvoll nutzbare Version

Für Wolf Smart Energy: Firma sicher auswählen → Kampagne speichern → Text-/Layoutdatei erzeugen → Landingpage prüfen → Approval an Version koppeln → Mensch autorisiert und veröffentlicht → QR führt zum echten Formular → Anfrage bleibt ohne KI verfügbar → Score erklärt Priorisierung → Mensch kontaktiert Interessenten → tatsächliche Kosten/Leads auswerten. Kein automatischer Versand und keine Angebotsabwicklung für diesen Pilot.

Der Datenkern für M1 beschränkt sich auf organizations/users/roles/permissions/memberships/companies/profiles/features, Quellen/Wissen, campaigns/channels, Assets/Versionen/Rechte/Uploads, tasks/jobs/steps/runs, policies/approvals, integrations/actions/inbox/outbox, budgets/reservations/costs, contacts/leads/scores, landing_pages/tracking_links, metrics/reports/audit/service_principals. Andere Zieltabellen aus DATABASE_SCHEMA.md nicht vorsorglich leer implementieren. Technische Zusatztabellen nur mit begründetem Migrationsbedarf.

## Erfolgsreview nach Pilot

Reale Vorbereitungszeit, Kosten pro Kampagne/Lead, tatsächliche Datenqualität, Fehler-/Nacharbeit und Nutzbarkeit dokumentieren. Ohne belastbare Resultate kein „selbstlernend optimiert“-Etikett. Nächsten Kanal nach wirtschaftlichem Nutzen und vorhandenen Zugängen wählen. Die vier Unternehmen erhalten denselben Kern und passende Konfiguration, keine vier separat entwickelte Produkte.
