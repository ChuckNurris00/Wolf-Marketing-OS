# Priorisierter Entwicklungsbacklog

58 Arbeitspakete (6 Integrations-/Startpakete, 32 Produktanforderungen, 20 übergreifende Anforderungen). Die gemeinsamen Sicherheitsarbeiten werden einmal umgesetzt und von Features genutzt. Featureaufwände beziehen sich auf Featurelogik zusätzlich zum Fundament; Integrationspakete auf das Zusammenführen, nicht ein zweites Implementieren derselben Funktion.

Alle Aufgaben zunächst **Backlog**. Statusfolge: Backlog → Bereit → In Bearbeitung → In Prüfung → Abgeschlossen → Produktiv; Blockiert hält Abhängigkeit/Owner/Nächsten Schritt fest. Reopening bei fehlender Evidenz. „Abgeschlossen“ heißt nicht deployed. Aufgaben mit mehreren Releases in atomare .1/.2-Unteraufgaben aufteilen; Parent erst nach vollständiger Zielabnahme schließen.

Für jeden Task gilt: Design anhand referenzierter Anforderungen, Implementierung im eigenen Fachmodul, konkrete Negativ-/Normaltests, Evidence und Dokumentationsupdate. Vertrags-/Migrationsergebnis ist Teil der Lieferung. Kostenpflichtige Zugänge erst nach konkreter Freigabe; fehlender Zugang blockiert den dazugehörigen Livebeleg.

| ID | Phase | Ziel / User Story | Anforderungen | Abhängigkeiten | Tage | Priorität | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| DEV-001 | M0 | Als berechtigter Nutzer möchte ich bestand und rechte inventarisieren | N-020 |  | 1 | P0 | backlog |
| DEV-002 | M0 | Als berechtigter Nutzer möchte ich eigenständiges repository und reproduzierbares gerüst | F-032, N-014, N-016 | DEV-001 | 2 | P0 | backlog |
| DEV-003 | M1 | Als berechtigter Nutzer möchte ich isoliertes datenfundament als erste lieferung integrieren | N-001, N-002, N-006 | DEV-201, DEV-202, DEV-206 | 1 | P0 | backlog |
| DEV-004 | M1 | Als berechtigter Nutzer möchte ich runtime-spike unter absturz und parallelität | N-003, N-004, N-005 | DEV-203, DEV-204, DEV-205 | 1 | P0 | backlog |
| DEV-005 | M1 | Als berechtigter Nutzer möchte ich daimlerstraßen-vertikalschnitt integrieren | F-009, F-010, F-011, F-022, F-025 | DEV-003, DEV-004, DEV-109, DEV-110, DEV-111, DEV-122, DEV-125 | 3 | P0 | backlog |
| DEV-006 | M1 | Als berechtigter Nutzer möchte ich pilotabnahme und prüfbares freigabepaket | N-009, N-010, N-014, N-017 | DEV-005, DEV-209, DEV-210, DEV-214 | 2 | P0 | backlog |
| DEV-101 | M1 | Als berechtigter Nutzer möchte ich ki-onboarding | F-001 | DEV-002, DEV-104, DEV-201, DEV-202 | 3 | P0 | backlog |
| DEV-102 | M2 | Als berechtigter Nutzer möchte ich dynamische strategie | F-002 | DEV-002, DEV-101, DEV-201, DEV-202 | 2 | P1 | backlog |
| DEV-103 | M2 | Als berechtigter Nutzer möchte ich marketingsteuerung | F-003 | DEV-002, DEV-125, DEV-201, DEV-202 | 2 | P1 | backlog |
| DEV-104 | M1 | Als berechtigter Nutzer möchte ich unternehmensgedächtnis | F-004 | DEV-002, DEV-201, DEV-202 | 3 | P0 | backlog |
| DEV-105 | M1 | Als berechtigter Nutzer möchte ich managementdashboard | F-005 | DEV-002, DEV-125, DEV-201, DEV-202 | 2 | P0 | backlog |
| DEV-106 | M1 | Als berechtigter Nutzer möchte ich vernetzte navigation | F-006 | DEV-002, DEV-105, DEV-201, DEV-202 | 1 | P0 | backlog |
| DEV-107 | M1 | Als berechtigter Nutzer möchte ich ki-kommandozentrale | F-007 | DEV-002, DEV-117, DEV-120, DEV-201, DEV-202, DEV-203, DEV-204, DEV-205 | 3 | P0 | backlog |
| DEV-108 | M1 | Als berechtigter Nutzer möchte ich kontrollzentrum | F-008 | DEV-002, DEV-201, DEV-202, DEV-203, DEV-204, DEV-205 | 2 | P0 | backlog |
| DEV-109 | M1 | Als berechtigter Nutzer möchte ich kampagneninitiierung | F-009 | DEV-002, DEV-104, DEV-201, DEV-202 | 2 | P0 | backlog |
| DEV-110 | M1 | Als berechtigter Nutzer möchte ich kampagnenorchestrierung | F-010 | DEV-002, DEV-109, DEV-201, DEV-202, DEV-203, DEV-204, DEV-205 | 3 | P0 | backlog |
| DEV-111 | M1 | Als berechtigter Nutzer möchte ich creative-produktion | F-011 | DEV-002, DEV-110, DEV-201, DEV-202, DEV-203, DEV-204, DEV-205 | 4 | P0 | backlog |
| DEV-112 | M2 | Als berechtigter Nutzer möchte ich lernende kampagnen | F-012 | DEV-002, DEV-125, DEV-201, DEV-202 | 3 | P1 | backlog |
| DEV-113 | M2 | Als berechtigter Nutzer möchte ich kanalökosystem | F-013 | DEV-002, DEV-114, DEV-201, DEV-202 | 2 | P1 | backlog |
| DEV-114 | M1 | Als berechtigter Nutzer möchte ich kanal-arbeitsbereiche | F-014 | DEV-002, DEV-109, DEV-201, DEV-202 | 2 | P0 | backlog |
| DEV-115 | M2 | Als berechtigter Nutzer möchte ich programmauswahl und scout | F-015 | DEV-002, DEV-201, DEV-202, DEV-203, DEV-204, DEV-205 | 2 | P1 | backlog |
| DEV-116 | M2 | Als berechtigter Nutzer möchte ich operations management | F-016 | DEV-002, DEV-110, DEV-201, DEV-202 | 2 | P1 | backlog |
| DEV-117 | M1 | Als berechtigter Nutzer möchte ich ki-organisation | F-017 | DEV-002, DEV-201, DEV-202, DEV-203, DEV-204, DEV-205 | 2 | P0 | backlog |
| DEV-118 | M3 | Als berechtigter Nutzer möchte ich organisationsentwicklung | F-018 | DEV-002, DEV-117, DEV-119, DEV-201, DEV-202, DEV-203, DEV-204, DEV-205 | 3 | P1 | backlog |
| DEV-119 | M1 | Als berechtigter Nutzer möchte ich qualitätsmanagement | F-019 | DEV-002, DEV-111, DEV-201, DEV-202, DEV-203, DEV-204, DEV-205 | 3 | P0 | backlog |
| DEV-120 | M1 | Als berechtigter Nutzer möchte ich ki-ressourcenmanagement | F-020 | DEV-002, DEV-201, DEV-202, DEV-203, DEV-204, DEV-205 | 3 | P0 | backlog |
| DEV-121 | M1 | Als berechtigter Nutzer möchte ich modulares sales os | F-021 | DEV-002, DEV-201, DEV-202 | 2 | P0 | backlog |
| DEV-122 | M1 | Als berechtigter Nutzer möchte ich leadmanagement | F-022 | DEV-002, DEV-121, DEV-201, DEV-202 | 3 | P0 | backlog |
| DEV-123 | M3 | Als berechtigter Nutzer möchte ich akquisesystem | F-023 | DEV-002, DEV-122, DEV-124, DEV-201, DEV-202, DEV-203, DEV-204, DEV-205 | 4 | P1 | backlog |
| DEV-124 | M1 | Als berechtigter Nutzer möchte ich crm und kaufmännische anbindung | F-024 | DEV-002, DEV-201, DEV-202 | 3 | P0 | backlog |
| DEV-125 | M1 | Als berechtigter Nutzer möchte ich unternehmenscontrolling | F-025 | DEV-002, DEV-124, DEV-201, DEV-202 | 3 | P0 | backlog |
| DEV-126 | M3 | Als berechtigter Nutzer möchte ich investitionsmanagement | F-026 | DEV-002, DEV-125, DEV-120, DEV-201, DEV-202, DEV-203, DEV-204, DEV-205 | 3 | P1 | backlog |
| DEV-127 | M2 | Als berechtigter Nutzer möchte ich strategisches management | F-027 | DEV-002, DEV-102, DEV-125, DEV-201, DEV-202 | 2 | P1 | backlog |
| DEV-128 | M1 | Als berechtigter Nutzer möchte ich digitaler cmso und jarvis | F-028 | DEV-002, DEV-125, DEV-201, DEV-202 | 2 | P0 | backlog |
| DEV-129 | M4 | Als berechtigter Nutzer möchte ich hybrides geschäftsmodell | F-029 | DEV-002, DEV-131, DEV-201, DEV-202 | 3 | P1 | backlog |
| DEV-130 | M4 | Als berechtigter Nutzer möchte ich hybride vergütung | F-030 | DEV-002, DEV-129, DEV-120, DEV-201, DEV-202 | 3 | P1 | backlog |
| DEV-131 | M4 | Als berechtigter Nutzer möchte ich branchenübergreifende skalierung | F-031 | DEV-002, DEV-113, DEV-201, DEV-202 | 3 | P1 | backlog |
| DEV-132 | M0 | Als berechtigter Nutzer möchte ich modulare entwicklung | F-032 | DEV-002 | 1 | P0 | backlog |
| DEV-201 | M1 | Als berechtigter Nutzer möchte ich mandantenisolation | N-001 | DEV-002 | 2 | P0 | backlog |
| DEV-202 | M1 | Als berechtigter Nutzer möchte ich rbac und auth | N-002 | DEV-002 | 2 | P0 | backlog |
| DEV-203 | M1 | Als berechtigter Nutzer möchte ich persistente runtime | N-003 | DEV-002, DEV-201, DEV-202 | 2 | P0 | backlog |
| DEV-204 | M1 | Als berechtigter Nutzer möchte ich freigaben | N-004 | DEV-002, DEV-201, DEV-202 | 2 | P0 | backlog |
| DEV-205 | M1 | Als berechtigter Nutzer möchte ich budgetkonsistenz | N-005 | DEV-002, DEV-201, DEV-202 | 2 | P0 | backlog |
| DEV-206 | M1 | Als berechtigter Nutzer möchte ich geheimnisse | N-006 | DEV-002 | 1 | P0 | backlog |
| DEV-207 | M1 | Als berechtigter Nutzer möchte ich nicht vertrauenswürdige inhalte | N-007 | DEV-002, DEV-201, DEV-202 | 2 | P0 | backlog |
| DEV-208 | M1 | Als berechtigter Nutzer möchte ich audit | N-008 | DEV-002 | 1 | P0 | backlog |
| DEV-209 | M1 | Als berechtigter Nutzer möchte ich datenschutzzyklus | N-009 | DEV-002, DEV-201, DEV-202 | 2 | P0 | backlog |
| DEV-210 | M1 | Als berechtigter Nutzer möchte ich backup/restore | N-010 | DEV-002 | 2 | P0 | backlog |
| DEV-211 | M1 | Als berechtigter Nutzer möchte ich performance | N-011 | DEV-002 | 1 | P0 | backlog |
| DEV-212 | M1 | Als berechtigter Nutzer möchte ich barrierefreiheit | N-012 | DEV-002 | 1 | P0 | backlog |
| DEV-213 | M1 | Als berechtigter Nutzer möchte ich beobachtbarkeit | N-013 | DEV-002 | 1 | P0 | backlog |
| DEV-214 | M1 | Als berechtigter Nutzer möchte ich umgebungstrennung | N-014 | DEV-002 | 1 | P0 | backlog |
| DEV-215 | M1 | Als berechtigter Nutzer möchte ich apis und events | N-015 | DEV-002, DEV-201, DEV-202 | 2 | P0 | backlog |
| DEV-216 | M1 | Als berechtigter Nutzer möchte ich supply chain | N-016 | DEV-002 | 1 | P0 | backlog |
| DEV-217 | M1 | Als berechtigter Nutzer möchte ich echte daten und status | N-017 | DEV-002 | 1 | P0 | backlog |
| DEV-218 | M1 | Als berechtigter Nutzer möchte ich wartbarkeit | N-018 | DEV-002 | 1 | P0 | backlog |
| DEV-219 | M1 | Als berechtigter Nutzer möchte ich wirtschaftliche portabilität | N-019 | DEV-002 | 1 | P0 | backlog |
| DEV-220 | M0 | Als berechtigter Nutzer möchte ich sitzungskontinuität | N-020 | DEV-001 | 1 | P0 | backlog |

## Konkrete Auftragskarten

### DEV-001 – Bestand und Rechte inventarisieren

**Ziel/Umsetzung:** Git-Workspace, vorhandene Skills und freigegebene Tools rein lesend prüfen; vorhandene Dateien nicht überschreiben.

**Komponenten / Ergebnis:** PROJECT_STATUS.md, SKILL_REGISTRY.md, INTEGRATION_REGISTRY.md. Code-/Schemaänderung mit nachvollziehbarem Ergebnis, kein leerer UI-Schalter.

**Anforderungen / Abhängigkeiten:** N-020; keine.

**Abnahme:** Bestandsbericht mit echten Pfaden/Hashes und offenem Zugriff statt Vermutung

**Tests:** Relevante N-/F-Tests gemäß Anforderungen; passende Evidence unter evidence/<task-id>/ mit SHA.

**Schätzung / Priorität:** 1 fokussierte Entwicklertage, P0.

**Risiken:** Echte Zugänge und Cloudkosten nur nach konkreter Freigabe; lokale Arbeit bleibt möglich.

### DEV-002 – Eigenständiges Repository und reproduzierbares Gerüst

**Ziel/Umsetzung:** Separates Projekt, Node/Packageversionen pinnen, Lockfile, Build-/Typprüfung und Vertragsvalidator vorbereiten. Keine Cloudressource kaufen.

**Komponenten / Ergebnis:** apps/web, apps/worker, packages/contracts, CI. Code-/Schemaänderung mit nachvollziehbarem Ergebnis, kein leerer UI-Schalter.

**Anforderungen / Abhängigkeiten:** F-032, N-014, N-016; DEV-001.

**Abnahme:** Lokaler Build aus sauberem Checkout; keine echten Schlüssel; keine bestehenden Firmenprojekte geändert

**Tests:** Relevante N-/F-Tests gemäß Anforderungen; passende Evidence unter evidence/<task-id>/ mit SHA.

**Schätzung / Priorität:** 2 fokussierte Entwicklertage, P0.

**Risiken:** Echte Zugänge und Cloudkosten nur nach konkreter Freigabe; lokale Arbeit bleibt möglich.

### DEV-003 – Isoliertes Datenfundament als erste Lieferung integrieren

**Ziel/Umsetzung:** Nach N-001/N-002 den kleinen M1-Schemakern migrieren, synthetische Firmen anlegen und serverseitig getrennt lesen.

**Komponenten / Ergebnis:** DB-Migrationen, Auth, Memberships. Code-/Schemaänderung mit nachvollziehbarem Ergebnis, kein leerer UI-Schalter.

**Anforderungen / Abhängigkeiten:** N-001, N-002, N-006; DEV-201, DEV-202, DEV-206.

**Abnahme:** Positiver/fremder Firmenzugriff und zusammengesetzte FKs belegt

**Tests:** Relevante N-/F-Tests gemäß Anforderungen; passende Evidence unter evidence/<task-id>/ mit SHA.

**Schätzung / Priorität:** 1 fokussierte Entwicklertage, P0.

**Risiken:** Echte Zugänge und Cloudkosten nur nach konkreter Freigabe; lokale Arbeit bleibt möglich.

### DEV-004 – Runtime-Spike unter Absturz und Parallelität

**Ziel/Umsetzung:** Lease, Idempotenz, unknown_outcome und Reservierung mit kontrolliertem Stubprovider tatsächlich ausführen.

**Komponenten / Ergebnis:** Worker, Queue, Policy. Code-/Schemaänderung mit nachvollziehbarem Ergebnis, kein leerer UI-Schalter.

**Anforderungen / Abhängigkeiten:** N-003, N-004, N-005; DEV-203, DEV-204, DEV-205.

**Abnahme:** Crash nach angenommenem Seiteneffekt; kein zweiter Effekt; 20 Reservierungen halten Deckel

**Tests:** Relevante N-/F-Tests gemäß Anforderungen; passende Evidence unter evidence/<task-id>/ mit SHA.

**Schätzung / Priorität:** 1 fokussierte Entwicklertage, P0.

**Risiken:** Echte Zugänge und Cloudkosten nur nach konkreter Freigabe; lokale Arbeit bleibt möglich.

### DEV-005 – Daimlerstraßen-Vertikalschnitt integrieren

**Ziel/Umsetzung:** Briefing, Flyerexport, Landingpagevorschau, QR/Formular, menschliche Aufgabe, Score und Messansicht zusammenführen.

**Komponenten / Ergebnis:** Web, Content, Forms, Analytics. Code-/Schemaänderung mit nachvollziehbarem Ergebnis, kein leerer UI-Schalter.

**Anforderungen / Abhängigkeiten:** F-009, F-010, F-011, F-022, F-025; DEV-003, DEV-004, DEV-109, DEV-110, DEV-111, DEV-122, DEV-125.

**Abnahme:** T-P001 bis T-P010 an einem realen Ablauf mit synthetischen Kontakten durchlaufen

**Tests:** T-P001..010; passende Evidence unter evidence/<task-id>/ mit SHA.

**Schätzung / Priorität:** 3 fokussierte Entwicklertage, P0.

**Risiken:** Echte Zugänge und Cloudkosten nur nach konkreter Freigabe; lokale Arbeit bleibt möglich.

### DEV-006 – Pilotabnahme und prüfbares Freigabepaket

**Ziel/Umsetzung:** Staging-Evidence, Restoreübung, echte begrenzte Provider-Smokes, Kampagnenversionen und konkrete Liveentscheidung vorbereiten.

**Komponenten / Ergebnis:** Releasebelege, Freigaben, Betriebsrunbook. Code-/Schemaänderung mit nachvollziehbarem Ergebnis, kein leerer UI-Schalter.

**Anforderungen / Abhängigkeiten:** N-009, N-010, N-014, N-017; DEV-005, DEV-209, DEV-210, DEV-214.

**Abnahme:** Keine Livefreigabe ohne passende Evidenz; noch fehlende Credentials nur als konkrete Blockade

**Tests:** Relevante N-/F-Tests gemäß Anforderungen; passende Evidence unter evidence/<task-id>/ mit SHA.

**Schätzung / Priorität:** 2 fokussierte Entwicklertage, P0.

**Risiken:** Echte Zugänge und Cloudkosten nur nach konkreter Freigabe; lokale Arbeit bleibt möglich.

### DEV-101 – KI-Onboarding

**Ziel/Umsetzung:** Aus Stammdaten, verifizierter Website und freigegebenen Quellen einen versionierten Unternehmensentwurf mit Fakten, Annahmen und Quellen erzeugen.

**Komponenten / Ergebnis:** Domänenservice, zugehörige UI, Vertrag und Evidenz. Code-/Schemaänderung mit nachvollziehbarem Ergebnis, kein leerer UI-Schalter.

**Anforderungen / Abhängigkeiten:** F-001; DEV-002, DEV-104, DEV-201, DEV-202.

**Abnahme:** Website-Timeout und widersprüchliche Quellen erzeugen offene Fragen; ohne Bestätigung wird keine Annahme als Fakt gespeichert.

**Tests:** T-F001; passende Evidence unter evidence/<task-id>/ mit SHA.

**Schätzung / Priorität:** 3 fokussierte Entwicklertage, P0.

**Risiken:** M1-Teilfunktion und spätere Zielabnahme separat ausweisen; relevante Integrations-/Rechts-/Datenabhängigkeit vor externen Aktionen prüfen.

### DEV-102 – Dynamische Strategie

**Ziel/Umsetzung:** Strategieversionen, Reviewtermine und Änderungsvorschläge mit Zielbezug verwalten.

**Komponenten / Ergebnis:** Domänenservice, zugehörige UI, Vertrag und Evidenz. Code-/Schemaänderung mit nachvollziehbarem Ergebnis, kein leerer UI-Schalter.

**Anforderungen / Abhängigkeiten:** F-002; DEV-002, DEV-101, DEV-201, DEV-202.

**Abnahme:** Eine wesentliche Positionierungsänderung bleibt bis zur Eigentümerfreigabe ein Vorschlag; alte Version bleibt abrufbar.

**Tests:** T-F002; passende Evidence unter evidence/<task-id>/ mit SHA.

**Schätzung / Priorität:** 2 fokussierte Entwicklertage, P1.

**Risiken:** M1-Teilfunktion und spätere Zielabnahme separat ausweisen; relevante Integrations-/Rechts-/Datenabhängigkeit vor externen Aktionen prüfen.

### DEV-103 – Marketingsteuerung

**Ziel/Umsetzung:** Kanalprioritäten anhand dokumentierter Ziele, Kapazität und Messdaten empfehlen.

**Komponenten / Ergebnis:** Domänenservice, zugehörige UI, Vertrag und Evidenz. Code-/Schemaänderung mit nachvollziehbarem Ergebnis, kein leerer UI-Schalter.

**Anforderungen / Abhängigkeiten:** F-003; DEV-002, DEV-125, DEV-201, DEV-202.

**Abnahme:** Bei fehlenden Abschlussdaten steht Datenlage unzureichend; keine automatische Budgeterhöhung.

**Tests:** T-F003; passende Evidence unter evidence/<task-id>/ mit SHA.

**Schätzung / Priorität:** 2 fokussierte Entwicklertage, P1.

**Risiken:** M1-Teilfunktion und spätere Zielabnahme separat ausweisen; relevante Integrations-/Rechts-/Datenabhängigkeit vor externen Aktionen prüfen.

### DEV-104 – Unternehmensgedächtnis

**Ziel/Umsetzung:** Wissen nach Unternehmen, Herkunft, Gültigkeit, Vertraulichkeit und bestätigtem Status abrufen.

**Komponenten / Ergebnis:** Domänenservice, zugehörige UI, Vertrag und Evidenz. Code-/Schemaänderung mit nachvollziehbarem Ergebnis, kein leerer UI-Schalter.

**Anforderungen / Abhängigkeiten:** F-004; DEV-002, DEV-201, DEV-202.

**Abnahme:** Ein gesperrtes Dokument eines anderen Unternehmens erscheint weder in Suche noch im Modellkontext.

**Tests:** T-F004; passende Evidence unter evidence/<task-id>/ mit SHA.

**Schätzung / Priorität:** 3 fokussierte Entwicklertage, P0.

**Risiken:** M1-Teilfunktion und spätere Zielabnahme separat ausweisen; relevante Integrations-/Rechts-/Datenabhängigkeit vor externen Aktionen prüfen.

### DEV-105 – Managementdashboard

**Ziel/Umsetzung:** Unternehmensbezogene und berechtigte übergreifende Kennzahlen mit Zeitraum und Datenstand anzeigen.

**Komponenten / Ergebnis:** Domänenservice, zugehörige UI, Vertrag und Evidenz. Code-/Schemaänderung mit nachvollziehbarem Ergebnis, kein leerer UI-Schalter.

**Anforderungen / Abhängigkeiten:** F-005; DEV-002, DEV-125, DEV-201, DEV-202.

**Abnahme:** Ein Unternehmen ohne Umsatzeingang zeigt unbekannt statt 0; Aggregation umfasst ausschließlich sichtbare Unternehmen.

**Tests:** T-F005; passende Evidence unter evidence/<task-id>/ mit SHA.

**Schätzung / Priorität:** 2 fokussierte Entwicklertage, P0.

**Risiken:** M1-Teilfunktion und spätere Zielabnahme separat ausweisen; relevante Integrations-/Rechts-/Datenabhängigkeit vor externen Aktionen prüfen.

### DEV-106 – Vernetzte Navigation

**Ziel/Umsetzung:** Kanäle, Kampagnen und Abteilungen über dieselben IDs und eine explizite Unternehmensauswahl erschließen.

**Komponenten / Ergebnis:** Domänenservice, zugehörige UI, Vertrag und Evidenz. Code-/Schemaänderung mit nachvollziehbarem Ergebnis, kein leerer UI-Schalter.

**Anforderungen / Abhängigkeiten:** F-006; DEV-002, DEV-105, DEV-201, DEV-202.

**Abnahme:** Ein Wechsel zwischen drei Ansichten verändert weder Kampagnen-ID noch Berechtigungsumfang.

**Tests:** T-F006; passende Evidence unter evidence/<task-id>/ mit SHA.

**Schätzung / Priorität:** 1 fokussierte Entwicklertage, P0.

**Risiken:** M1-Teilfunktion und spätere Zielabnahme separat ausweisen; relevante Integrations-/Rechts-/Datenabhängigkeit vor externen Aktionen prüfen.

### DEV-107 – KI-Kommandozentrale

**Ziel/Umsetzung:** Chatnachricht, sichere Uploads und später Sprache in einen prüfbaren Plan und persistente Aufträge umsetzen.

**Komponenten / Ergebnis:** Domänenservice, zugehörige UI, Vertrag und Evidenz. Code-/Schemaänderung mit nachvollziehbarem Ergebnis, kein leerer UI-Schalter.

**Anforderungen / Abhängigkeiten:** F-007; DEV-002, DEV-117, DEV-120, DEV-201, DEV-202, DEV-203, DEV-204, DEV-205.

**Abnahme:** M1-Textauftrag erzeugt gespeicherte Schritte; M2-Spracherfassung benötigt Bestätigung des Transkripts vor externen Aktionen.

**Tests:** T-F007; passende Evidence unter evidence/<task-id>/ mit SHA.

**Schätzung / Priorität:** 3 fokussierte Entwicklertage, P0.

**Risiken:** M1-Teilfunktion und spätere Zielabnahme separat ausweisen; relevante Integrations-/Rechts-/Datenabhängigkeit vor externen Aktionen prüfen.

### DEV-108 – Kontrollzentrum

**Ziel/Umsetzung:** Läufe, Kosten, Artefakte, Entscheidungen und Pause/Abbruch über gespeicherte Zustände bedienen.

**Komponenten / Ergebnis:** Domänenservice, zugehörige UI, Vertrag und Evidenz. Code-/Schemaänderung mit nachvollziehbarem Ergebnis, kein leerer UI-Schalter.

**Anforderungen / Abhängigkeiten:** F-008; DEV-002, DEV-201, DEV-202, DEV-203, DEV-204, DEV-205.

**Abnahme:** Nach Browserneustart sind derselbe Lauf und sein Ergebnis sichtbar; abgebrochene Jobs starten keine neuen Toolaufrufe.

**Tests:** T-F008; passende Evidence unter evidence/<task-id>/ mit SHA.

**Schätzung / Priorität:** 2 fokussierte Entwicklertage, P0.

**Risiken:** M1-Teilfunktion und spätere Zielabnahme separat ausweisen; relevante Integrations-/Rechts-/Datenabhängigkeit vor externen Aktionen prüfen.

### DEV-109 – Kampagneninitiierung

**Ziel/Umsetzung:** Manuelle Briefings, Zielaufträge und spätere proaktive Kampagnenvorschläge erfassen.

**Komponenten / Ergebnis:** Domänenservice, zugehörige UI, Vertrag und Evidenz. Code-/Schemaänderung mit nachvollziehbarem Ergebnis, kein leerer UI-Schalter.

**Anforderungen / Abhängigkeiten:** F-009; DEV-002, DEV-104, DEV-201, DEV-202.

**Abnahme:** Manueller Start funktioniert in M1; proaktiver Vorschlag in M2 benötigt dieselben Policy- und Budgetprüfungen.

**Tests:** T-F009; passende Evidence unter evidence/<task-id>/ mit SHA.

**Schätzung / Priorität:** 2 fokussierte Entwicklertage, P0.

**Risiken:** M1-Teilfunktion und spätere Zielabnahme separat ausweisen; relevante Integrations-/Rechts-/Datenabhängigkeit vor externen Aktionen prüfen.

### DEV-110 – Kampagnenorchestrierung

**Ziel/Umsetzung:** Versionierten Aufgaben-DAG mit Kanalzuordnung, Abhängigkeiten und menschlichen Arbeitsschritten ausführen.

**Komponenten / Ergebnis:** Domänenservice, zugehörige UI, Vertrag und Evidenz. Code-/Schemaänderung mit nachvollziehbarem Ergebnis, kein leerer UI-Schalter.

**Anforderungen / Abhängigkeiten:** F-010; DEV-002, DEV-109, DEV-201, DEV-202, DEV-203, DEV-204, DEV-205.

**Abnahme:** Flyerverteilung ist eine Mitarbeiteraufgabe mit Beleg und wird niemals durch eine KI-Antwort als erledigt markiert.

**Tests:** T-F010; passende Evidence unter evidence/<task-id>/ mit SHA.

**Schätzung / Priorität:** 3 fokussierte Entwicklertage, P0.

**Risiken:** M1-Teilfunktion und spätere Zielabnahme separat ausweisen; relevante Integrations-/Rechts-/Datenabhängigkeit vor externen Aktionen prüfen.

### DEV-111 – Creative-Produktion

**Ziel/Umsetzung:** Assets mit Upload, Version, Herkunft, Nutzungsrechten, Prüfung und freigegebenem Export produzieren.

**Komponenten / Ergebnis:** Domänenservice, zugehörige UI, Vertrag und Evidenz. Code-/Schemaänderung mit nachvollziehbarem Ergebnis, kein leerer UI-Schalter.

**Anforderungen / Abhängigkeiten:** F-011; DEV-002, DEV-110, DEV-201, DEV-202, DEV-203, DEV-204, DEV-205.

**Abnahme:** M1-Flyer wird als tatsächlich lesbare Datei exportiert; M2-Medienprovider speichern echte Provider-ID und Produktionskosten.

**Tests:** T-F011; passende Evidence unter evidence/<task-id>/ mit SHA.

**Schätzung / Priorität:** 4 fokussierte Entwicklertage, P0.

**Risiken:** M1-Teilfunktion und spätere Zielabnahme separat ausweisen; relevante Integrations-/Rechts-/Datenabhängigkeit vor externen Aktionen prüfen.

### DEV-112 – Lernende Kampagnen

**Ziel/Umsetzung:** Varianten, Zuteilung, primäre Kennzahl, Beobachtungszeitraum und Ergebnis als Experiment speichern.

**Komponenten / Ergebnis:** Domänenservice, zugehörige UI, Vertrag und Evidenz. Code-/Schemaänderung mit nachvollziehbarem Ergebnis, kein leerer UI-Schalter.

**Anforderungen / Abhängigkeiten:** F-012; DEV-002, DEV-125, DEV-201, DEV-202.

**Abnahme:** Ohne ausreichende Daten gibt es kein Gewinneretikett; bestätigte Erkenntnis enthält Einschränkungen.

**Tests:** T-F012; passende Evidence unter evidence/<task-id>/ mit SHA.

**Schätzung / Priorität:** 3 fokussierte Entwicklertage, P1.

**Risiken:** M1-Teilfunktion und spätere Zielabnahme separat ausweisen; relevante Integrations-/Rechts-/Datenabhängigkeit vor externen Aktionen prüfen.

### DEV-113 – Kanalökosystem

**Ziel/Umsetzung:** Kanaldefinitionen über versionierte Konfigurationsschemata und freigegebene Adapter registrieren.

**Komponenten / Ergebnis:** Domänenservice, zugehörige UI, Vertrag und Evidenz. Code-/Schemaänderung mit nachvollziehbarem Ergebnis, kein leerer UI-Schalter.

**Anforderungen / Abhängigkeiten:** F-013; DEV-002, DEV-114, DEV-201, DEV-202.

**Abnahme:** Neuer manueller Kanal erfordert keine Änderung an Kern-Tabellen; beliebiger JavaScript-Code kann nicht eingeschleust werden.

**Tests:** T-F013; passende Evidence unter evidence/<task-id>/ mit SHA.

**Schätzung / Priorität:** 2 fokussierte Entwicklertage, P1.

**Risiken:** M1-Teilfunktion und spätere Zielabnahme separat ausweisen; relevante Integrations-/Rechts-/Datenabhängigkeit vor externen Aktionen prüfen.

### DEV-114 – Kanal-Arbeitsbereiche

**Ziel/Umsetzung:** Strategie, Kalender, Content, Aufgaben, Kennzahlen und Verbindung pro aktiviertem Kanal darstellen.

**Komponenten / Ergebnis:** Domänenservice, zugehörige UI, Vertrag und Evidenz. Code-/Schemaänderung mit nachvollziehbarem Ergebnis, kein leerer UI-Schalter.

**Anforderungen / Abhängigkeiten:** F-014; DEV-002, DEV-109, DEV-201, DEV-202.

**Abnahme:** Printbereich funktioniert ohne Social-Token; unbelegte Integrationen sind als nicht verbunden sichtbar.

**Tests:** T-F014; passende Evidence unter evidence/<task-id>/ mit SHA.

**Schätzung / Priorität:** 2 fokussierte Entwicklertage, P0.

**Risiken:** M1-Teilfunktion und spätere Zielabnahme separat ausweisen; relevante Integrations-/Rechts-/Datenabhängigkeit vor externen Aktionen prüfen.

### DEV-115 – Programmauswahl und Scout

**Ziel/Umsetzung:** Werkzeugauswahl aus zugelassener Registry begründen und zeitlich begrenzte Toolreviews planen.

**Komponenten / Ergebnis:** Domänenservice, zugehörige UI, Vertrag und Evidenz. Code-/Schemaänderung mit nachvollziehbarem Ergebnis, kein leerer UI-Schalter.

**Anforderungen / Abhängigkeiten:** F-015; DEV-002, DEV-201, DEV-202, DEV-203, DEV-204, DEV-205.

**Abnahme:** Ein Rechercheergebnis kann keine Integration installieren oder neue Berechtigungen vergeben.

**Tests:** T-F015; passende Evidence unter evidence/<task-id>/ mit SHA.

**Schätzung / Priorität:** 2 fokussierte Entwicklertage, P1.

**Risiken:** M1-Teilfunktion und spätere Zielabnahme separat ausweisen; relevante Integrations-/Rechts-/Datenabhängigkeit vor externen Aktionen prüfen.

### DEV-116 – Operations Management

**Ziel/Umsetzung:** Wiederkehrende Aufgaben und Kalender mit Kapazität, Ruhezeiten und Reviewversionen verwalten.

**Komponenten / Ergebnis:** Domänenservice, zugehörige UI, Vertrag und Evidenz. Code-/Schemaänderung mit nachvollziehbarem Ergebnis, kein leerer UI-Schalter.

**Anforderungen / Abhängigkeiten:** F-016; DEV-002, DEV-110, DEV-201, DEV-202.

**Abnahme:** Eine Terminserie über die Berliner Zeitumstellung erzeugt pro geplantem Zeitpunkt genau einen logischen Auftrag.

**Tests:** T-F016; passende Evidence unter evidence/<task-id>/ mit SHA.

**Schätzung / Priorität:** 2 fokussierte Entwicklertage, P1.

**Risiken:** M1-Teilfunktion und spätere Zielabnahme separat ausweisen; relevante Integrations-/Rechts-/Datenabhängigkeit vor externen Aktionen prüfen.

### DEV-117 – KI-Organisation

**Ziel/Umsetzung:** Geteilte Agentenrollen mit unternehmensbezogener Konfiguration und dynamischen Auftragszuweisungen nutzen.

**Komponenten / Ergebnis:** Domänenservice, zugehörige UI, Vertrag und Evidenz. Code-/Schemaänderung mit nachvollziehbarem Ergebnis, kein leerer UI-Schalter.

**Anforderungen / Abhängigkeiten:** F-017; DEV-002, DEV-201, DEV-202, DEV-203, DEV-204, DEV-205.

**Abnahme:** Dasselbe Agentenprofil bearbeitet zwei Firmen mit getrennten Kontexten, Tokens und Werkzeugzugängen.

**Tests:** T-F017; passende Evidence unter evidence/<task-id>/ mit SHA.

**Schätzung / Priorität:** 2 fokussierte Entwicklertage, P0.

**Risiken:** M1-Teilfunktion und spätere Zielabnahme separat ausweisen; relevante Integrations-/Rechts-/Datenabhängigkeit vor externen Aktionen prüfen.

### DEV-118 – Organisationsentwicklung

**Ziel/Umsetzung:** Agenten- und Skillversionen über Evals, Staging und Rollback verbessern.

**Komponenten / Ergebnis:** Domänenservice, zugehörige UI, Vertrag und Evidenz. Code-/Schemaänderung mit nachvollziehbarem Ergebnis, kein leerer UI-Schalter.

**Anforderungen / Abhängigkeiten:** F-018; DEV-002, DEV-117, DEV-119, DEV-201, DEV-202, DEV-203, DEV-204, DEV-205.

**Abnahme:** Kandidat mit schlechterem Sicherheits-Eval kann nicht zur aktiven Version werden; vorhandene Jobs bleiben gepinnt.

**Tests:** T-F018; passende Evidence unter evidence/<task-id>/ mit SHA.

**Schätzung / Priorität:** 3 fokussierte Entwicklertage, P1.

**Risiken:** M1-Teilfunktion und spätere Zielabnahme separat ausweisen; relevante Integrations-/Rechts-/Datenabhängigkeit vor externen Aktionen prüfen.

### DEV-119 – Qualitätsmanagement

**Ziel/Umsetzung:** Deterministische Prüfungen, risikobezogene unabhängige Reviews und menschliche Entscheidungen kombinieren.

**Komponenten / Ergebnis:** Domänenservice, zugehörige UI, Vertrag und Evidenz. Code-/Schemaänderung mit nachvollziehbarem Ergebnis, kein leerer UI-Schalter.

**Anforderungen / Abhängigkeiten:** F-019; DEV-002, DEV-111, DEV-201, DEV-202, DEV-203, DEV-204, DEV-205.

**Abnahme:** Ein Creative mit unbelegtem Leistungsversprechen bleibt gesperrt; Autor kann seine eigene notwendige Freigabe nicht ersetzen.

**Tests:** T-F019; passende Evidence unter evidence/<task-id>/ mit SHA.

**Schätzung / Priorität:** 3 fokussierte Entwicklertage, P0.

**Risiken:** M1-Teilfunktion und spätere Zielabnahme separat ausweisen; relevante Integrations-/Rechts-/Datenabhängigkeit vor externen Aktionen prüfen.

### DEV-120 – KI-Ressourcenmanagement

**Ziel/Umsetzung:** Modellrouting, Kontextlimits, Reservierung, reale Nutzungsbelege und Ausgabenstopps durchsetzen.

**Komponenten / Ergebnis:** Domänenservice, zugehörige UI, Vertrag und Evidenz. Code-/Schemaänderung mit nachvollziehbarem Ergebnis, kein leerer UI-Schalter.

**Anforderungen / Abhängigkeiten:** F-020; DEV-002, DEV-201, DEV-202, DEV-203, DEV-204, DEV-205.

**Abnahme:** Zwei gleichzeitige Aufträge können ein gemeinsames Restbudget nicht doppelt reservieren.

**Tests:** T-F020; passende Evidence unter evidence/<task-id>/ mit SHA.

**Schätzung / Priorität:** 3 fokussierte Entwicklertage, P0.

**Risiken:** M1-Teilfunktion und spätere Zielabnahme separat ausweisen; relevante Integrations-/Rechts-/Datenabhängigkeit vor externen Aktionen prüfen.

### DEV-121 – Modulares Sales OS

**Ziel/Umsetzung:** Vertriebsfähigkeiten je Unternehmen als explizite Feature- und Policy-Konfiguration aktivieren.

**Komponenten / Ergebnis:** Domänenservice, zugehörige UI, Vertrag und Evidenz. Code-/Schemaänderung mit nachvollziehbarem Ergebnis, kein leerer UI-Schalter.

**Anforderungen / Abhängigkeiten:** F-021; DEV-002, DEV-201, DEV-202.

**Abnahme:** Wolf Smart Energy darf klassifizieren und priorisieren, jedoch keine Kundennachricht oder bindendes Angebot ausführen.

**Tests:** T-F021; passende Evidence unter evidence/<task-id>/ mit SHA.

**Schätzung / Priorität:** 2 fokussierte Entwicklertage, P0.

**Risiken:** M1-Teilfunktion und spätere Zielabnahme separat ausweisen; relevante Integrations-/Rechts-/Datenabhängigkeit vor externen Aktionen prüfen.

### DEV-122 – Leadmanagement

**Ziel/Umsetzung:** Erklärbares Scoring mit Version, fehlenden Eingaben und Outcomes speichern; spätere Kandidaten offline evaluieren.

**Komponenten / Ergebnis:** Domänenservice, zugehörige UI, Vertrag und Evidenz. Code-/Schemaänderung mit nachvollziehbarem Ergebnis, kein leerer UI-Schalter.

**Anforderungen / Abhängigkeiten:** F-022; DEV-002, DEV-121, DEV-201, DEV-202.

**Abnahme:** Lead ohne Dachangabe verliert keine Punkte allein wegen fehlender Daten; Änderungen am Scoring brauchen einen versionierten Vergleich.

**Tests:** T-F022; passende Evidence unter evidence/<task-id>/ mit SHA.

**Schätzung / Priorität:** 3 fokussierte Entwicklertage, P0.

**Risiken:** M1-Teilfunktion und spätere Zielabnahme separat ausweisen; relevante Integrations-/Rechts-/Datenabhängigkeit vor externen Aktionen prüfen.

### DEV-123 – Akquisesystem

**Ziel/Umsetzung:** Recherche, Potenzialanalyse und rechtlich freigegebene Kontaktsequenzen mit Sperrlisten unterstützen.

**Komponenten / Ergebnis:** Domänenservice, zugehörige UI, Vertrag und Evidenz. Code-/Schemaänderung mit nachvollziehbarem Ergebnis, kein leerer UI-Schalter.

**Anforderungen / Abhängigkeiten:** F-023; DEV-002, DEV-122, DEV-124, DEV-201, DEV-202, DEV-203, DEV-204, DEV-205.

**Abnahme:** Öffentliche E-Mail-Adresse allein erlaubt keinen Versand; Widerspruch blockiert auch bereits geplante Follow-ups.

**Tests:** T-F023; passende Evidence unter evidence/<task-id>/ mit SHA.

**Schätzung / Priorität:** 4 fokussierte Entwicklertage, P1.

**Risiken:** M1-Teilfunktion und spätere Zielabnahme separat ausweisen; relevante Integrations-/Rechts-/Datenabhängigkeit vor externen Aktionen prüfen.

### DEV-124 – CRM und kaufmännische Anbindung

**Ziel/Umsetzung:** Kontakte, Leads, Chancen und externe Referenzen mit festgelegter Datenhoheit synchronisieren.

**Komponenten / Ergebnis:** Domänenservice, zugehörige UI, Vertrag und Evidenz. Code-/Schemaänderung mit nachvollziehbarem Ergebnis, kein leerer UI-Schalter.

**Anforderungen / Abhängigkeiten:** F-024; DEV-002, DEV-201, DEV-202.

**Abnahme:** Erneuter Empfang desselben order.won-Ereignisses erzeugt weder einen zweiten Auftrag noch doppelten Umsatz.

**Tests:** T-F024; passende Evidence unter evidence/<task-id>/ mit SHA.

**Schätzung / Priorität:** 3 fokussierte Entwicklertage, P0.

**Risiken:** M1-Teilfunktion und spätere Zielabnahme separat ausweisen; relevante Integrations-/Rechts-/Datenabhängigkeit vor externen Aktionen prüfen.

### DEV-125 – Unternehmenscontrolling

**Ziel/Umsetzung:** Beobachtete Metriken und dokumentierte Attribution von Kosten, Leads und echten Geschäftsergebnissen berechnen.

**Komponenten / Ergebnis:** Domänenservice, zugehörige UI, Vertrag und Evidenz. Code-/Schemaänderung mit nachvollziehbarem Ergebnis, kein leerer UI-Schalter.

**Anforderungen / Abhängigkeiten:** F-025; DEV-002, DEV-124, DEV-201, DEV-202.

**Abnahme:** Auftragsvolumen, Nettoumsatz, Zahlung und Deckungsbeitrag sind getrennt; unbekannte Kosten verhindern eine Gewinnanzeige.

**Tests:** T-F025; passende Evidence unter evidence/<task-id>/ mit SHA.

**Schätzung / Priorität:** 3 fokussierte Entwicklertage, P0.

**Risiken:** M1-Teilfunktion und spätere Zielabnahme separat ausweisen; relevante Integrations-/Rechts-/Datenabhängigkeit vor externen Aktionen prüfen.

### DEV-126 – Investitionsmanagement

**Ziel/Umsetzung:** Beratenden und begrenzt autonomen Umschichtungsmodus mit Gesamtdeckel anbieten.

**Komponenten / Ergebnis:** Domänenservice, zugehörige UI, Vertrag und Evidenz. Code-/Schemaänderung mit nachvollziehbarem Ergebnis, kein leerer UI-Schalter.

**Anforderungen / Abhängigkeiten:** F-026; DEV-002, DEV-125, DEV-120, DEV-201, DEV-202, DEV-203, DEV-204, DEV-205.

**Abnahme:** Umschichtung hält alle relevanten Limits ein und erhöht weder Organisations- noch Unternehmensgesamtbudget.

**Tests:** T-F026; passende Evidence unter evidence/<task-id>/ mit SHA.

**Schätzung / Priorität:** 3 fokussierte Entwicklertage, P1.

**Risiken:** M1-Teilfunktion und spätere Zielabnahme separat ausweisen; relevante Integrations-/Rechts-/Datenabhängigkeit vor externen Aktionen prüfen.

### DEV-127 – Strategisches Management

**Ziel/Umsetzung:** Ziele, Zeiträume, Szenarien und Frühwarnregeln mit Maßnahmen verknüpfen.

**Komponenten / Ergebnis:** Domänenservice, zugehörige UI, Vertrag und Evidenz. Code-/Schemaänderung mit nachvollziehbarem Ergebnis, kein leerer UI-Schalter.

**Anforderungen / Abhängigkeiten:** F-027; DEV-002, DEV-102, DEV-125, DEV-201, DEV-202.

**Abnahme:** Veraltete Daten werden markiert; Szenariowerte sind keine Ist-Kennzahlen.

**Tests:** T-F027; passende Evidence unter evidence/<task-id>/ mit SHA.

**Schätzung / Priorität:** 2 fokussierte Entwicklertage, P1.

**Risiken:** M1-Teilfunktion und spätere Zielabnahme separat ausweisen; relevante Integrations-/Rechts-/Datenabhängigkeit vor externen Aktionen prüfen.

### DEV-128 – Digitaler CMSO und Jarvis

**Ziel/Umsetzung:** Versionierte kompakte Berichte mit Belegen, Datenstand und erlaubtem Unternehmensumfang liefern.

**Komponenten / Ergebnis:** Domänenservice, zugehörige UI, Vertrag und Evidenz. Code-/Schemaänderung mit nachvollziehbarem Ergebnis, kein leerer UI-Schalter.

**Anforderungen / Abhängigkeiten:** F-028; DEV-002, DEV-125, DEV-201, DEV-202.

**Abnahme:** Jarvis-Token für Firma A kann keinen Bericht von Firma B abrufen; ohne Jarvis funktioniert der Kern weiter.

**Tests:** T-F028; passende Evidence unter evidence/<task-id>/ mit SHA.

**Schätzung / Priorität:** 2 fokussierte Entwicklertage, P0.

**Risiken:** M1-Teilfunktion und spätere Zielabnahme separat ausweisen; relevante Integrations-/Rechts-/Datenabhängigkeit vor externen Aktionen prüfen.

### DEV-129 – Hybrides Geschäftsmodell

**Ziel/Umsetzung:** Self-Service-, Managed- und Full-Service-Zugriff über getrennte Rollenzuweisungen und Leistungsrechte vorbereiten.

**Komponenten / Ergebnis:** Domänenservice, zugehörige UI, Vertrag und Evidenz. Code-/Schemaänderung mit nachvollziehbarem Ergebnis, kein leerer UI-Schalter.

**Anforderungen / Abhängigkeiten:** F-029; DEV-002, DEV-131, DEV-201, DEV-202.

**Abnahme:** Ein betreuender Mitarbeiter sieht nur ihm zugewiesene Kunden; Pilotbetrieb benötigt keine externe Rechnungsstellung.

**Tests:** T-F029; passende Evidence unter evidence/<task-id>/ mit SHA.

**Schätzung / Priorität:** 3 fokussierte Entwicklertage, P1.

**Risiken:** M1-Teilfunktion und spätere Zielabnahme separat ausweisen; relevante Integrations-/Rechts-/Datenabhängigkeit vor externen Aktionen prüfen.

### DEV-130 – Hybride Vergütung

**Ziel/Umsetzung:** Planversionen, Module, Verbrauchseinheiten und überprüfbare Erfolgsbezüge modellieren.

**Komponenten / Ergebnis:** Domänenservice, zugehörige UI, Vertrag und Evidenz. Code-/Schemaänderung mit nachvollziehbarem Ergebnis, kein leerer UI-Schalter.

**Anforderungen / Abhängigkeiten:** F-030; DEV-002, DEV-129, DEV-120, DEV-201, DEV-202.

**Abnahme:** Abrechnungsrelevante Messereignisse sind dedupliziert; keine Produktivberechnung vor bestätigten Preisen und Vertragsregeln.

**Tests:** T-F030; passende Evidence unter evidence/<task-id>/ mit SHA.

**Schätzung / Priorität:** 3 fokussierte Entwicklertage, P1.

**Risiken:** M1-Teilfunktion und spätere Zielabnahme separat ausweisen; relevante Integrations-/Rechts-/Datenabhängigkeit vor externen Aktionen prüfen.

### DEV-131 – Branchenübergreifende Skalierung

**Ziel/Umsetzung:** Gemeinsamen Kern und validierte Branchenkonfiguration mit Mandantenkontingenten verwenden.

**Komponenten / Ergebnis:** Domänenservice, zugehörige UI, Vertrag und Evidenz. Code-/Schemaänderung mit nachvollziehbarem Ergebnis, kein leerer UI-Schalter.

**Anforderungen / Abhängigkeiten:** F-031; DEV-002, DEV-113, DEV-201, DEV-202.

**Abnahme:** Neue Firma wird per Konfiguration angelegt; ihr Start löst keine Kopie eines bestehenden Agententeams aus.

**Tests:** T-F031; passende Evidence unter evidence/<task-id>/ mit SHA.

**Schätzung / Priorität:** 3 fokussierte Entwicklertage, P1.

**Risiken:** M1-Teilfunktion und spätere Zielabnahme separat ausweisen; relevante Integrations-/Rechts-/Datenabhängigkeit vor externen Aktionen prüfen.

### DEV-132 – Modulare Entwicklung

**Ziel/Umsetzung:** Phasen und vertikale Lieferungen mit Anforderungen, Tests und nachgewiesenem Status führen.

**Komponenten / Ergebnis:** Domänenservice, zugehörige UI, Vertrag und Evidenz. Code-/Schemaänderung mit nachvollziehbarem Ergebnis, kein leerer UI-Schalter.

**Anforderungen / Abhängigkeiten:** F-032; DEV-002.

**Abnahme:** Ein ungeprüftes oder rein visuelles Modul bleibt offen; jede der 32 Entscheidungen bleibt bis zur Abnahme verfolgbar.

**Tests:** T-F032; passende Evidence unter evidence/<task-id>/ mit SHA.

**Schätzung / Priorität:** 1 fokussierte Entwicklertage, P0.

**Risiken:** M1-Teilfunktion und spätere Zielabnahme separat ausweisen; relevante Integrations-/Rechts-/Datenabhängigkeit vor externen Aktionen prüfen.

### DEV-201 – Mandantenisolation

**Ziel/Umsetzung:** Alle Tabellen, Storagepfade, Suchabfragen, Cache-Schlüssel, Queuejobs und Berichte strikt nach Organisation und Unternehmen isolieren.

**Komponenten / Ergebnis:** Cross-cutting: Policy/DB/Runtime/CI. Code-/Schemaänderung mit nachvollziehbarem Ergebnis, kein leerer UI-Schalter.

**Anforderungen / Abhängigkeiten:** N-001; DEV-002.

**Abnahme:** Mit fremder Org-ID, Company-ID oder Objekt-ID sind Lese- und Schreibzugriffe wirkungslos; Test umfasst dasselbe Org mit zwei Firmen.

**Tests:** T-N001; passende Evidence unter evidence/<task-id>/ mit SHA.

**Schätzung / Priorität:** 2 fokussierte Entwicklertage, P0.

**Risiken:** Negativfälle und Belege sind Pflicht; vorhandene Schutzmaßnahmen nur nach echter Prüfung wiederverwenden.

### DEV-202 – RBAC und Auth

**Ziel/Umsetzung:** Owner, Admin, Operator, Reviewer, Analyst, Viewer, Service und menschliche Außendienstrollen serverseitig prüfen.

**Komponenten / Ergebnis:** Cross-cutting: Policy/DB/Runtime/CI. Code-/Schemaänderung mit nachvollziehbarem Ergebnis, kein leerer UI-Schalter.

**Anforderungen / Abhängigkeiten:** N-002; DEV-002.

**Abnahme:** Entzogene Mitgliedschaft wirkt beim nächsten Request und vor jedem Worker-Schreibvorgang; UI-Verstecken ersetzt keine Autorisierung.

**Tests:** T-N002; passende Evidence unter evidence/<task-id>/ mit SHA.

**Schätzung / Priorität:** 2 fokussierte Entwicklertage, P0.

**Risiken:** Negativfälle und Belege sind Pflicht; vorhandene Schutzmaßnahmen nur nach echter Prüfung wiederverwenden.

### DEV-203 – Persistente Runtime

**Ziel/Umsetzung:** Jobs, Versuche, Schritte, Leases, externe Aktionen und Ergebnisse dauerhaft speichern.

**Komponenten / Ergebnis:** Cross-cutting: Policy/DB/Runtime/CI. Code-/Schemaänderung mit nachvollziehbarem Ergebnis, kein leerer UI-Schalter.

**Anforderungen / Abhängigkeiten:** N-003; DEV-002, DEV-201, DEV-202.

**Abnahme:** Workerabsturz nach Providerannahme wird ohne blinde Neuveröffentlichung wiederaufgenommen; verlorene Lease beendet veraltete Writer.

**Tests:** T-N003; passende Evidence unter evidence/<task-id>/ mit SHA.

**Schätzung / Priorität:** 2 fokussierte Entwicklertage, P0.

**Risiken:** Negativfälle und Belege sind Pflicht; vorhandene Schutzmaßnahmen nur nach echter Prüfung wiederverwenden.

### DEV-204 – Freigaben

**Ziel/Umsetzung:** Aktion, Zielkonto, Unternehmensscope, Inhaltsdigest, Limits, Ablauf und Policyversion verbindlich an Genehmigung binden.

**Komponenten / Ergebnis:** Cross-cutting: Policy/DB/Runtime/CI. Code-/Schemaänderung mit nachvollziehbarem Ergebnis, kein leerer UI-Schalter.

**Anforderungen / Abhängigkeiten:** N-004; DEV-002, DEV-201, DEV-202.

**Abnahme:** Nach jeder Inhalts- oder Zieländerung ist die alte Freigabe unwirksam; wiederholter Klick führt maximal eine Aktion aus.

**Tests:** T-N004; passende Evidence unter evidence/<task-id>/ mit SHA.

**Schätzung / Priorität:** 2 fokussierte Entwicklertage, P0.

**Risiken:** Negativfälle und Belege sind Pflicht; vorhandene Schutzmaßnahmen nur nach echter Prüfung wiederverwenden.

### DEV-205 – Budgetkonsistenz

**Ziel/Umsetzung:** Budgetreservierungen atomar über alle geltenden Dimensionen führen; unbekannte Nutzung bis Klärung reserviert halten.

**Komponenten / Ergebnis:** Cross-cutting: Policy/DB/Runtime/CI. Code-/Schemaänderung mit nachvollziehbarem Ergebnis, kein leerer UI-Schalter.

**Anforderungen / Abhängigkeiten:** N-005; DEV-002, DEV-201, DEV-202.

**Abnahme:** Paralleltest mit 20 Requests überschreitet keinen Deckel; Doppelcallback verbucht keine zweite Ausgabe.

**Tests:** T-N005; passende Evidence unter evidence/<task-id>/ mit SHA.

**Schätzung / Priorität:** 2 fokussierte Entwicklertage, P0.

**Risiken:** Negativfälle und Belege sind Pflicht; vorhandene Schutzmaßnahmen nur nach echter Prüfung wiederverwenden.

### DEV-206 – Geheimnisse

**Ziel/Umsetzung:** Secrets nur verschlüsselt in einem getrennten Secretstore referenzieren und nie in Modellkontext/Clientlogs ausgeben.

**Komponenten / Ergebnis:** Cross-cutting: Policy/DB/Runtime/CI. Code-/Schemaänderung mit nachvollziehbarem Ergebnis, kein leerer UI-Schalter.

**Anforderungen / Abhängigkeiten:** N-006; DEV-002.

**Abnahme:** Build-, Browser- und Logscan enthält keinen API-Key; Rotation invalidiert alte Credentials.

**Tests:** T-N006; passende Evidence unter evidence/<task-id>/ mit SHA.

**Schätzung / Priorität:** 1 fokussierte Entwicklertage, P0.

**Risiken:** Negativfälle und Belege sind Pflicht; vorhandene Schutzmaßnahmen nur nach echter Prüfung wiederverwenden.

### DEV-207 – Nicht vertrauenswürdige Inhalte

**Ziel/Umsetzung:** Externe Inhalte in Datenkanäle einschließen; Tool- und Datenzugriff durch Codepolicy begrenzen.

**Komponenten / Ergebnis:** Cross-cutting: Policy/DB/Runtime/CI. Code-/Schemaänderung mit nachvollziehbarem Ergebnis, kein leerer UI-Schalter.

**Anforderungen / Abhängigkeiten:** N-007; DEV-002, DEV-201, DEV-202.

**Abnahme:** Prompt-Injection in HTML/PDF/MCP-Antwort kann keine Rechte, Datenquellen, Domains oder Budgets ändern.

**Tests:** T-N007; passende Evidence unter evidence/<task-id>/ mit SHA.

**Schätzung / Priorität:** 2 fokussierte Entwicklertage, P0.

**Risiken:** Negativfälle und Belege sind Pflicht; vorhandene Schutzmaßnahmen nur nach echter Prüfung wiederverwenden.

### DEV-208 – Audit

**Ziel/Umsetzung:** Alle risikorelevanten Entscheidungen und Zustandswechsel mit Actor, Zeit, Ergebnis und Version append-only protokollieren.

**Komponenten / Ergebnis:** Cross-cutting: Policy/DB/Runtime/CI. Code-/Schemaänderung mit nachvollziehbarem Ergebnis, kein leerer UI-Schalter.

**Anforderungen / Abhängigkeiten:** N-008; DEV-002.

**Abnahme:** Operator kann Auditdaten weder ändern noch löschen; personenbezogene Inhalte werden durch Referenzen ersetzt.

**Tests:** T-N008; passende Evidence unter evidence/<task-id>/ mit SHA.

**Schätzung / Priorität:** 1 fokussierte Entwicklertage, P0.

**Risiken:** Negativfälle und Belege sind Pflicht; vorhandene Schutzmaßnahmen nur nach echter Prüfung wiederverwenden.

### DEV-209 – Datenschutzzyklus

**Ziel/Umsetzung:** Export, Sperrung, Aufbewahrung, Löschung und Löschweitergabe pro Datenklasse umsetzen.

**Komponenten / Ergebnis:** Cross-cutting: Policy/DB/Runtime/CI. Code-/Schemaänderung mit nachvollziehbarem Ergebnis, kein leerer UI-Schalter.

**Anforderungen / Abhängigkeiten:** N-009; DEV-002, DEV-201, DEV-202.

**Abnahme:** Export umfasst nur berechtigte Unternehmensdaten; gelöschter Kontakt bleibt nicht in Suche, Embedding, Berichtscache oder Anbieterdatei aktiv.

**Tests:** T-N009; passende Evidence unter evidence/<task-id>/ mit SHA.

**Schätzung / Priorität:** 2 fokussierte Entwicklertage, P0.

**Risiken:** Negativfälle und Belege sind Pflicht; vorhandene Schutzmaßnahmen nur nach echter Prüfung wiederverwenden.

### DEV-210 – Backup/Restore

**Ziel/Umsetzung:** Datenbank und Objektdateien getrennt sichern und in isolierter Umgebung wiederherstellen.

**Komponenten / Ergebnis:** Cross-cutting: Policy/DB/Runtime/CI. Code-/Schemaänderung mit nachvollziehbarem Ergebnis, kein leerer UI-Schalter.

**Anforderungen / Abhängigkeiten:** N-010; DEV-002.

**Abnahme:** Pilot-RPO höchstens 24 h und RTO-Ziel 8 h werden durch Restoreübung belegt; Zielwerte sind kein Anbieter-SLA.

**Tests:** T-N010; passende Evidence unter evidence/<task-id>/ mit SHA.

**Schätzung / Priorität:** 2 fokussierte Entwicklertage, P0.

**Risiken:** Negativfälle und Belege sind Pflicht; vorhandene Schutzmaßnahmen nur nach echter Prüfung wiederverwenden.

### DEV-211 – Performance

**Ziel/Umsetzung:** Für Pilot API-Lesen p95 <800 ms und Mutationen bis 202 p95 <1500 ms unter 25 aktiven Sitzungen anstreben.

**Komponenten / Ergebnis:** Cross-cutting: Policy/DB/Runtime/CI. Code-/Schemaänderung mit nachvollziehbarem Ergebnis, kein leerer UI-Schalter.

**Anforderungen / Abhängigkeiten:** N-011; DEV-002.

**Abnahme:** Messung über 15 Minuten mit produktionsnahen synthetischen Daten; Modelllaufzeit separat, Leadanlage ohne Modell verfügbar.

**Tests:** T-N011; passende Evidence unter evidence/<task-id>/ mit SHA.

**Schätzung / Priorität:** 1 fokussierte Entwicklertage, P0.

**Risiken:** Negativfälle und Belege sind Pflicht; vorhandene Schutzmaßnahmen nur nach echter Prüfung wiederverwenden.

### DEV-212 – Barrierefreiheit

**Ziel/Umsetzung:** Kernabläufe nach WCAG-2.2-AA-Ziel mit Tastatur, sichtbarem Fokus und textuellen Statuskennzeichen gestalten.

**Komponenten / Ergebnis:** Cross-cutting: Policy/DB/Runtime/CI. Code-/Schemaänderung mit nachvollziehbarem Ergebnis, kein leerer UI-Schalter.

**Anforderungen / Abhängigkeiten:** N-012; DEV-002.

**Abnahme:** Anmelden, Kampagne prüfen und Lead bearbeiten funktionieren ohne Maus; Kontrastmessung und manueller Screenreader-Smoke dokumentiert.

**Tests:** T-N012; passende Evidence unter evidence/<task-id>/ mit SHA.

**Schätzung / Priorität:** 1 fokussierte Entwicklertage, P0.

**Risiken:** Negativfälle und Belege sind Pflicht; vorhandene Schutzmaßnahmen nur nach echter Prüfung wiederverwenden.

### DEV-213 – Beobachtbarkeit

**Ziel/Umsetzung:** Korrelations-IDs, Heartbeat, Queuealter, Dead Letters, Fehlerklassen und Kostenabweichungen messen.

**Komponenten / Ergebnis:** Cross-cutting: Policy/DB/Runtime/CI. Code-/Schemaänderung mit nachvollziehbarem Ergebnis, kein leerer UI-Schalter.

**Anforderungen / Abhängigkeiten:** N-013; DEV-002.

**Abnahme:** Worker ohne Heartbeat >120 s und ältester bereiter Job >5 min lösen sichtbare Störung aus; Authfehler bleiben von Retries ausgenommen.

**Tests:** T-N013; passende Evidence unter evidence/<task-id>/ mit SHA.

**Schätzung / Priorität:** 1 fokussierte Entwicklertage, P0.

**Risiken:** Negativfälle und Belege sind Pflicht; vorhandene Schutzmaßnahmen nur nach echter Prüfung wiederverwenden.

### DEV-214 – Umgebungstrennung

**Ziel/Umsetzung:** Lokal, Staging und Produktion mit eigenen Credentials, Daten und Outboundregeln betreiben.

**Komponenten / Ergebnis:** Cross-cutting: Policy/DB/Runtime/CI. Code-/Schemaänderung mit nachvollziehbarem Ergebnis, kein leerer UI-Schalter.

**Anforderungen / Abhängigkeiten:** N-014; DEV-002.

**Abnahme:** Staging kann keine Produktionstokens oder echten Empfänger adressieren; Preview lädt keine Produktionsdaten.

**Tests:** T-N014; passende Evidence unter evidence/<task-id>/ mit SHA.

**Schätzung / Priorität:** 1 fokussierte Entwicklertage, P0.

**Risiken:** Negativfälle und Belege sind Pflicht; vorhandene Schutzmaßnahmen nur nach echter Prüfung wiederverwenden.

### DEV-215 – APIs und Events

**Ziel/Umsetzung:** Versionierte Verträge, Inbox/Outbox, Idempotenz, Signaturprüfung und Reihenfolgekontrolle verwenden.

**Komponenten / Ergebnis:** Cross-cutting: Policy/DB/Runtime/CI. Code-/Schemaänderung mit nachvollziehbarem Ergebnis, kein leerer UI-Schalter.

**Anforderungen / Abhängigkeiten:** N-015; DEV-002, DEV-201, DEV-202.

**Abnahme:** Replay, falsche Signatur und veraltete Aggregatversion ändern keinen Fachdatensatz.

**Tests:** T-N015; passende Evidence unter evidence/<task-id>/ mit SHA.

**Schätzung / Priorität:** 2 fokussierte Entwicklertage, P0.

**Risiken:** Negativfälle und Belege sind Pflicht; vorhandene Schutzmaßnahmen nur nach echter Prüfung wiederverwenden.

### DEV-216 – Supply Chain

**Ziel/Umsetzung:** Versionen/Lockfile pinnen, Secretscan und Abhängigkeitsprüfung mit risikobezogenen Gates pflegen.

**Komponenten / Ergebnis:** Cross-cutting: Policy/DB/Runtime/CI. Code-/Schemaänderung mit nachvollziehbarem Ergebnis, kein leerer UI-Schalter.

**Anforderungen / Abhängigkeiten:** N-016; DEV-002.

**Abnahme:** Keine bekannte ausnutzbare kritische Schwachstelle im Releasepfad; Ausnahme enthält Verantwortlichen und Ablaufdatum.

**Tests:** T-N016; passende Evidence unter evidence/<task-id>/ mit SHA.

**Schätzung / Priorität:** 1 fokussierte Entwicklertage, P0.

**Risiken:** Negativfälle und Belege sind Pflicht; vorhandene Schutzmaßnahmen nur nach echter Prüfung wiederverwenden.

### DEV-217 – Echte Daten und Status

**Ziel/Umsetzung:** Testdaten, simulierte Adapter, fehlende Werte und belegte Produktionsfähigkeiten eindeutig markieren.

**Komponenten / Ergebnis:** Cross-cutting: Policy/DB/Runtime/CI. Code-/Schemaänderung mit nachvollziehbarem Ergebnis, kein leerer UI-Schalter.

**Anforderungen / Abhängigkeiten:** N-017; DEV-002.

**Abnahme:** Kein simuliertes Ergebnis erscheint in einer echten KPI oder mit Status produktiv; Planung gilt nicht als Implementierung.

**Tests:** T-N017; passende Evidence unter evidence/<task-id>/ mit SHA.

**Schätzung / Priorität:** 1 fokussierte Entwicklertage, P0.

**Risiken:** Negativfälle und Belege sind Pflicht; vorhandene Schutzmaßnahmen nur nach echter Prüfung wiederverwenden.

### DEV-218 – Wartbarkeit

**Ziel/Umsetzung:** Domänenmodule mit eindeutigen Eigentümern und versionierten Schnittstellen betreiben.

**Komponenten / Ergebnis:** Cross-cutting: Policy/DB/Runtime/CI. Code-/Schemaänderung mit nachvollziehbarem Ergebnis, kein leerer UI-Schalter.

**Anforderungen / Abhängigkeiten:** N-018; DEV-002.

**Abnahme:** Neue Kanaldefinition erfordert nur Registrierung und Adaptertests; keine direkten domänenfremden Tabellenwrites.

**Tests:** T-N018; passende Evidence unter evidence/<task-id>/ mit SHA.

**Schätzung / Priorität:** 1 fokussierte Entwicklertage, P0.

**Risiken:** Negativfälle und Belege sind Pflicht; vorhandene Schutzmaßnahmen nur nach echter Prüfung wiederverwenden.

### DEV-219 – Wirtschaftliche Portabilität

**Ziel/Umsetzung:** Workflowzustand und Kerndaten in eigenen Tabellen halten; austauschbare Modell- und Integrationsadapter.

**Komponenten / Ergebnis:** Cross-cutting: Policy/DB/Runtime/CI. Code-/Schemaänderung mit nachvollziehbarem Ergebnis, kein leerer UI-Schalter.

**Anforderungen / Abhängigkeiten:** N-019; DEV-002.

**Abnahme:** Anbieterwechsel kann an einem gespeicherten Step mit demselben fachlichen Auftrag ansetzen.

**Tests:** T-N019; passende Evidence unter evidence/<task-id>/ mit SHA.

**Schätzung / Priorität:** 1 fokussierte Entwicklertage, P0.

**Risiken:** Negativfälle und Belege sind Pflicht; vorhandene Schutzmaßnahmen nur nach echter Prüfung wiederverwenden.

### DEV-220 – Sitzungskontinuität

**Ziel/Umsetzung:** Codezustand, Aufgaben, Entscheidungen, Tests und Übergabe im Repository nachführen.

**Komponenten / Ergebnis:** Cross-cutting: Policy/DB/Runtime/CI. Code-/Schemaänderung mit nachvollziehbarem Ergebnis, kein leerer UI-Schalter.

**Anforderungen / Abhängigkeiten:** N-020; DEV-001.

**Abnahme:** Ein neuer Chat kann aus Bootstrapdateien genau den offenen Task und die fehlenden Nachweise bestimmen.

**Tests:** T-N020; passende Evidence unter evidence/<task-id>/ mit SHA.

**Schätzung / Priorität:** 1 fokussierte Entwicklertage, P0.

**Risiken:** Negativfälle und Belege sind Pflicht; vorhandene Schutzmaßnahmen nur nach echter Prüfung wiederverwenden.
