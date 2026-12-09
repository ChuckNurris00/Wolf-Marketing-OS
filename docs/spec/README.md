# Marketing & Sales OS – Claude-Entwicklungspaket

**Version 1.0 · 09.12.2026 · Für Joel Wolf**

Dieses Paket übersetzt die 32 bestätigten Produktentscheidungen in eine konkrete Entwicklungsgrundlage. Es enthält Spezifikationen und Arbeitsaufträge; die Anwendung wurde in diesem Auftrag bewusst noch nicht programmiert oder veröffentlicht.

## So startest du mit Claude

1. ZIP entpacken und den gesamten Ordner als Grundlage eines neuen, eigenen Projektrepositories bereitstellen. Bestehende Unternehmensprojekte nicht überschreiben.
2. Claude Zugriff auf diesen Ordner geben. Den Inhalt aus **CLAUDE.md** als Arbeitsauftrag verwenden oder Claude ausdrücklich auffordern, diese Datei zu lesen und zu befolgen.
3. Claude soll **FIRST_IMPLEMENTATION.md** abarbeiten. Fehlen GitHub- oder Cloudzugänge, kann er lokale Fundamentarbeiten durchführen und nur den betroffenen externen Schritt als blockiert führen.
4. Bei einem neuen Chat **RESUME_PROMPT.md** verwenden. Der Stand wird aus Repository und Tests rekonstruiert.

Keine laufenden Recherchesitzungen oder dauerhaften Chatverbindungen sind für die spätere Software erforderlich. Freigaben für kostenpflichtige Ressourcen, echte Veröffentlichungen und Kundenkommunikation bleiben gesonderte, konkrete Entscheidungen.

## Lesen nach Zweck

| Zweck | Datei |
| --- | --- |
| Schneller Gesamtüberblick | [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md) |
| Lücken und offene Annahmen | [GAP_ANALYSIS.md](GAP_ANALYSIS.md), [ASSUMPTIONS_AND_BLOCKERS.md](ASSUMPTIONS_AND_BLOCKERS.md) |
| Anforderungen und 32 Entscheidungen | [PRODUCT_REQUIREMENTS.md](PRODUCT_REQUIREMENTS.md), [TRACEABILITY.md](TRACEABILITY.md) |
| Architektur, Runtime, Entscheidungen | [ARCHITECTURE.md](ARCHITECTURE.md), [RUNTIME.md](RUNTIME.md), [DECISION_LOG.md](DECISION_LOG.md) |
| Daten und Schnittstellen | [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md), [API_CONTRACTS.md](API_CONTRACTS.md), [EVENT_CATALOG.md](EVENT_CATALOG.md), contracts/ |
| Agenten und externe Programme | [AGENT_REGISTRY.md](AGENT_REGISTRY.md), [SKILL_REGISTRY.md](SKILL_REGISTRY.md), [INTEGRATION_REGISTRY.md](INTEGRATION_REGISTRY.md) |
| Oberfläche und erster Pilot | [UX_UI.md](UX_UI.md), [PILOT_DAIMLERSTRASSE.md](PILOT_DAIMLERSTRASSE.md), wireframes/ |
| Reihenfolge und Aufgaben | [DEVELOPMENT_ROADMAP.md](DEVELOPMENT_ROADMAP.md), [BACKLOG.md](BACKLOG.md), [FIRST_IMPLEMENTATION.md](FIRST_IMPLEMENTATION.md) |
| Qualität und Betrieb | [TEST_PLAN.md](TEST_PLAN.md), [SECURITY.md](SECURITY.md), [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md) |
| Kosten und Kennzahlen | [COST_MANAGEMENT.md](COST_MANAGEMENT.md), [METRICS.md](METRICS.md), contracts/cost_scenarios.csv |
| Wiederaufnahme und Status | [SESSION_PROTOCOL.md](SESSION_PROTOCOL.md), [PROJECT_STATUS.md](PROJECT_STATUS.md), [CURRENT_TASK.md](CURRENT_TASK.md), [HANDOVER.md](HANDOVER.md) |
| Quellen und unverändertes Ausgangsmaterial | [SOURCES.md](SOURCES.md), [MASTER_CONCEPT.md](MASTER_CONCEPT.md), sources/ |

## Verbindlichkeit und Status

Unternehmerische Entscheidungen aus dem Masterkonzept sind bindend. Der zusätzliche Arbeitsauftrag begrenzt **diese** Phase auf technische Planung. Seine Begrenzung hat Vorrang vor der dort enthaltenen älteren Aufforderung, sofort zu programmieren. Die folgenden Architekturentscheidungen sind nachvollziehbare technische Festlegungen für den Entwicklungsstart, keine nachträgliche unternehmerische Freigabe von Kosten oder Plattformaktionen.

Ein Status „geplant“ beweist weder Implementierung noch API-Zugriff. Das Testprotokoll PACKET_VALIDATION.md prüft die Unterlagen und Verträge; es ist kein Anwendungstest. Die ursprüngliche Produktvision wird vollständig verfolgt, aber erst stufenweise geliefert.
