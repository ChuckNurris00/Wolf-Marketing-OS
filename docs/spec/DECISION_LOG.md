# Architecture Decision Records

Status „Technische Baseline“ bedeutet empfohlene Entwicklungsfestlegung, keine Freigabe kostenpflichtiger Ressourcen. Änderungen durch neuen ADR ersetzen; alte Begründung bleibt erhalten.

## ADR-001 – Modularer Monolith

Datum: 09.12.2026. Status: Technische Baseline.

**Kontext:** Die Pilotsoftware braucht gemeinsame Transaktionen und wenig Betriebsaufwand.

**Entscheidung:** Ein Repo, gemeinsame Domänenbibliotheken, Web und Worker als getrennte Prozesse.

**Alternativen:** Microservices: zu hoher Betriebsaufwand. Ein Webprozess: unzuverlässige Langläufe.

**Folgen:** Skalierung des Workers möglich; klare Modulverträge müssen auch innerhalb des Repos eingehalten werden.

## ADR-002 – Organisation und Company

Datum: 09.12.2026. Status: Technische Baseline; Zuordnung vor Echtdaten bestätigen.

**Kontext:** Mehrere Geschäftsprojekte bedeuten nicht automatisch gemeinsame rechtliche Datenverantwortung.

**Entscheidung:** Organisation ist Kunden-/Vertragsgrenze, Company ist Zugriffsgrenze. Piloten zunächst getrennte Orgs; Joel als explizites Mitglied.

**Alternativen:** Eine Sammelorg wäre bequemer, verlangt jedoch bestätigte Rechts-/Zugriffsgrundlage.

**Folgen:** Dashboard aggregiert über autorisierte Einzelabfragen. Ein späterer Orgwechsel ist eine kontrollierte Datenmigration.

## ADR-003 – pgmq und Cloudworker

Datum: 09.12.2026. Status: Technische Baseline; Kauf offen.

**Kontext:** Browser und zeitbegrenzte Webrequests reichen für persistente Aufgaben nicht aus.

**Entscheidung:** pgmq + Node-Worker, bevorzugt Render Frankfurt; lokale Crash-/Lease-Spikes als erstes Runtimegate.

**Alternativen:** Trigger.dev, Inngest und Vercel Workflows sind dokumentierte Alternativen.

**Folgen:** Eigene Runtime kostet Entwicklung. Bei verfehltem Spike ADR erneuern, Fachzustand unverändert in PostgreSQL halten.

## ADR-004 – Rechteprüfung außerhalb des Modells

Datum: 09.12.2026. Status: Technische Baseline.

**Kontext:** Externe Inhalte und Modellfehler können Handlungen beeinflussen.

**Entscheidung:** Deterministische Toolpolicy und least-privilege Adapter, keine direkten Modellrechte auf SQL oder Secrets.

**Alternativen:** Prompt-only-Freigaben können Werkzeuge nicht sicher begrenzen.

**Folgen:** Jeder Adapter benötigt Policycontext und Auditvertrag.

## ADR-005 – Freigabe an Digest koppeln

Datum: 09.12.2026. Status: Technische Baseline.

**Kontext:** Eine Genehmigung darf nicht nach einer Änderung weitergelten.

**Entscheidung:** Approval scope enthält Inhalt, Ziel, Limit, Ablauf und Policyversion.

**Alternativen:** Allgemeiner Boolean approved reicht nicht.

**Folgen:** Editieren erstellt neue Version/Approval; UX zeigt Änderungen vor Entscheidung.

## ADR-006 – Budgetledger mit Reservierung

Datum: 09.12.2026. Status: Technische Baseline.

**Kontext:** Parallele Calls und verzögerte Rechnungen können Limits überziehen.

**Entscheidung:** Atomar reservieren, tatsächliche Kosten dedupliziert abrechnen; native Providerlimits ergänzen.

**Alternativen:** Nachträgliches Summieren oder Geldwerte im Prompt verhindern keine Überschreitung.

**Folgen:** Mehr DB-Logik, dafür prüfbarer Verbrauch; unbekannte Kosten blockieren Folgecalls.

## ADR-007 – Volltext vor Vektoren

Datum: 09.12.2026. Status: Technische Baseline.

**Kontext:** Noch keine reale Wissensmenge und kein Retrieval-Benchmark vorhanden.

**Entscheidung:** Scoped Volltextsuche; Vektoren erst bei belegtem Nutzen und Providerentscheidung.

**Alternativen:** Sofortiger Embeddingdienst erzeugt zusätzliche Kosten/Datentransfers.

**Folgen:** Wissensmodell erhält stabile Chunk-IDs; optionaler Embeddingindex später austauschbar.

## ADR-008 – Gemeinsame Agenten, getrennte Kontexte

Datum: 09.12.2026. Status: Technische Baseline.

**Kontext:** Unternehmen sollen bestehende Skills nutzen.

**Entscheidung:** Globale freigegebene Agenten-/Skillversionen plus isolierte Firmenkonfiguration.

**Alternativen:** Agentenkopien je Firma führen zu Drift.

**Folgen:** Kontextcache muss Company, Rechte und Wissensversion enthalten.

## ADR-009 – Vertragsgrenze zum kaufmännischen OS

Datum: 09.12.2026. Status: Technische Baseline.

**Kontext:** Angebote/Rechnungen sollen nicht doppelt entwickelt werden.

**Entscheidung:** OS speichert Referenzen und bestätigte kaufmännische Ereignisse; kein eigenes Billing im Pilot.

**Alternativen:** Eigenes einfaches Rechnungsmodul wäre kurzfristig bequem, erzeugt doppelte Datenhoheit.

**Folgen:** Manuelle Outcomes mit Herkunft möglich; tatsächlicher Umsatz ohne Quelle unbekannt.

## ADR-010 – Manuelle Kanaladapter sind vollwertig

Datum: 09.12.2026. Status: Technische Baseline.

**Kontext:** Plattformzugänge und Nutzungsbedingungen begrenzen Publishing.

**Entscheidung:** Export + menschliche Aufgabe + Veröffentlichungsbeleg als erster Weg, danach freigegebene APIs.

**Alternativen:** Ungeprüfte Browserbots oder erfundene API-Endpunkte sind kein tragfähiger Betrieb.

**Folgen:** Kanal kann nutzbar sein, ohne als API-integriert zu gelten.

## ADR-011 – Kontrolliertes Lernen

Datum: 09.12.2026. Status: Technische Baseline.

**Kontext:** Verbesserung darf nicht Sicherheitsgrenzen verändern.

**Entscheidung:** Evals, Kandidatenversionen, Review, Rollback; Scoring zunächst Regeln.

**Alternativen:** Live-Selbstmodifikation und ungeprüftes Fine-Tuning erschweren Nachvollziehbarkeit.

**Folgen:** Keine Vollautonomie bis entsprechende funktionale und Sicherheitsabnahme vorliegt.

## ADR-012 – Dokumentation als Repozustand

Datum: 09.12.2026. Status: Technische Baseline.

**Kontext:** Die Entwicklung überschreitet Chatgrenzen.

**Entscheidung:** CLAUDE/STATUS/CURRENT_TASK als Bootstrap; restliche Dokumente bedarfsbezogen, Belege mit SHA.

**Alternativen:** Jedes Mal voller Masterprompt ist teuer und veraltet schnell.

**Folgen:** Vorlagen sind verpflichtend, Behauptungen werden gegen Code/Tests abgeglichen.

## ADR-013 – Erster vertikaler Pilot

Datum: 09.12.2026. Status: Technische Priorisierung.

**Kontext:** Sichtbarer Nutzen und echte Abschlüsse sind vor breitem Kanalbau wichtiger.

**Entscheidung:** Daimlerstraßen-Workflow vom Briefing bis Leadmessung; Social/Voice später.

**Alternativen:** Alle Kanäle gleichzeitig würden Integrationswartezeiten vervielfachen.

**Folgen:** Alle 32 Entscheidungen bleiben verfolgbar, spätere Releases explizit offen.
