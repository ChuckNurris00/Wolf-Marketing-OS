# Technische Systemarchitektur

## Systemgrenze

Ein modularer Monolith in einem Repository mit Web- und Worker-Prozess. PostgreSQL ist die fachliche Zustandsquelle. Das Modell schlägt Aufträge und Toolaufrufe vor; geprüfter Anwendungscode entscheidet, ob sie ausführbar sind. Reale Agentenaufrufe entstehen bedarfsbezogen, nicht als acht ständig laufende Abteilungen.

```mermaid
flowchart TD
  U["Mitarbeiter und Joel"] --> W["Web und API"]
  W --> D["Daten und Dateien"]
  W --> Q["Persistente Aufträge"]
  Q --> R["Worker und Policyprüfung"]
  R --> D
  R --> E["Claude und Fachadapter"]
  E --> P["Externe Plattformen"]
  J["Personal Jarvis"] --> W
  K["Kaufmännisches OS"] --> W
```

Dies ist die eigene Architekturentscheidung; die Dokumentationsbelege zu Runtime und APIs stehen unter S01–S15. Externe Systeme bleiben optional. Der Kern hält keine offene Verbindung zu einem einzelnen Chat voraus.

## Komponenten und Domänen

| Modul | Verantwortlich für | Schreibzugriff / Vertrag |
| --- | --- | --- |
| Identity | Auth, Memberships, Rollen, Scopes | Mitgliedschaften; keine Kampagnendaten |
| Companies | Profile, Features, Branchenkonfiguration | Firmenversionen und Policies |
| Knowledge | Quellen, Bestätigung, Suche, Gültigkeit | Wissen mit Quellen, keine Secrets |
| Strategy | Strategie, Ziele, Szenarien | Versionierte Strategien und Vorschläge |
| Campaigns | Briefing, Aufgaben-DAG, Kanäle, Zeitplan | Kampagnen und Zuordnungen |
| Content | Assets, Versionen, Rechte, Veröffentlichungsanträge | Private Dateien und Versionen |
| Runtime | Jobs, Steps, Leases, Retries, Dead Letters | Persistenter Ausführungszustand |
| Policy | Autonomie, Budget, Freigaben, Stopps | Deterministische Entscheidung und Audit |
| Sales | Kontakte, Leads, Scoring, Chancen | Keine verbindlichen Preise/Rechnungen |
| Integrations | Secretsreferenzen, OAuth, Webhooks, externe Aktionen | Inbox/Outbox und Adapterstatus |
| Analytics | Kosten, Metriken, Attribution, Reports | Ableitbare Projektionen mit Herkunft |
| Operations | Schedules, Evals, Versionen, Alarme | Betriebsvorschläge und Nachweise |

Keine beliebigen Quertabellenwrites: Änderungen über Fachservices innerhalb einer DB-Transaktion oder über Outboxereignisse. Ein eigenes API-Gateway-Produkt ist zum Start unnötig; Next.js-Routehandler plus zentrale Auth-/Rate-Limit-/Policy-Middleware bilden den Gatewayrand. Server Actions verwenden dieselben Fachservices.

## Konkreter Stack und Reviewpunkte

- Web: aktuelle stabile Next.js-Version bei Implementierungsbeginn auswählen, Version/Lockfile pinnen; TypeScript strict. Supabase-SSR/Auth gemäß dann geltender Dokumentation. Keine frei erfundene Versionsnummer in diesem Planungspaket.
- DB/Auth/Storage: Supabase in EU-Region nach Vertragsprüfung. Authidentität global, Firmenmitgliedschaft explizit. Private Storage-Buckets mit kurzlebigen signierten URLs.
- Queue: geloggte pgmq-Queue, nicht unlogged. Queue liegt nicht in öffentlich freigegebenem Schema. Transaktionale Outbox übergibt ausschließlich Job-IDs, keine Credentials oder kompletten Prompts.
- Worker: Node.js-Prozess mit begrenzter Parallelität; eigener Render-Worker in Frankfurt als bevorzugtes Deploymentziel. Kein Redis und keine zweite Datenbank im Pilot. Lokaler Worker vor jeder Cloudanlage.
- KI: Anthropic-SDK hinter ModelGateway; schemavalidierte Ausgaben, ContextBuilder, Request- und Toolbudgets. Model-ID wird gegen tatsächliches Konto getestet und gepinnt. Keine unkontrollierten Fallbacks auf teurere Modelle.
- Datei-/Printproduktion: deterministisches HTML/SVG/Layout mit serverseitigem PDF-Export in isoliertem Renderer. Headless-Renderer benötigt eigene Speicherbemessung; 7-USD-Worker ist allein eine Einstiegsuntergrenze, kein getestetes Rendering-Sizing.
- Recherche: zugelassener Such-/Fetchadapter mit Quellenprüfung; kein allgemeiner Zugriff auf private Netzwerke. Ein externer Suchanbieter samt Preis ist vor Aktivierung zu wählen.
- Make: begrenzte Fachszenarien als Adapter, keine führende Zustandsmaschine. n8n ist technisch ersetzbar, im Pilot jedoch kein zusätzliches Produkt.
- Vektorsuche: zunächst PostgreSQL-Volltext plus harte Scopes. Erst bei verfehlten Retrievaltests Embeddings/pgvector mit dokumentiertem Provider, Dimension, Neuberechnung und Löschung.

## Datenzugriff und Workerrechte

```mermaid
flowchart TD
  REQ["Authentifizierter Request"] --> AUTH["Mitgliedschaft und Firmenrecht"]
  AUTH --> SVC["Domänenservice"]
  SVC --> RLS["RLS und zusammengesetzte Schlüssel"]
  JOB["Worker mit Lease"] --> RPC["Begrenzte interne RPCs"]
  RPC --> RLS
  RLS --> DB["PostgreSQL"]
```

Frontendzugriffe nutzen User-JWT und RLS. Workerrolle hat kein BYPASSRLS und keine allgemeinen Tabellenrechte. Die internen RPCs prüfen claimed job, Lease-Fencingtoken, Firma und zulässige Operation serverseitig. Nur das Claim-RPC darf mandantenübergreifend bereite IDs holen. SECURITY-DEFINER-Funktionen brauchen festen leeren/vertrauenswürdigen search_path, qualifizierte Namen, Owner ohne Login und eingeschränkte EXECUTE-Grants. Ein Request darf niemals per frei setzbarem tenant-GUC Rechte erzeugen. Setup-/Service-Key bleibt auf Provisionierungsarbeiten beschränkt. Isolations-Evidence ist Releasebedingung.

## Betriebsvarianten für Hintergrundarbeit

| Variante | Vorteil | Verpflichtung / Nachteil | Entscheidung |
| --- | --- | --- | --- |
| pgmq + einzelner Node-Worker | Zustand in eigener DB, wenige Dienste, cloudunabhängig | Leases, Steps, Deduplizierung und Monitoring selbst implementieren | Pilotstandard; zwingender Crash-Spike vor Ausbau |
| Trigger.dev | Durable Tasks und Bedienoberfläche | Zusätzliches Produkt, Preise/Region/Verträge und Versionssemantik prüfen | Fallback, falls eigener Runtimebetrieb unverhältnismäßig wird |
| Inngest | Ereignisse und wiederaufnehmbare Steps | Anbieterabhängigkeit und zusätzliche Betriebsoberfläche | Gleichwertiger Kandidat für erneuten ADR |
| Vercel Workflows/Queues | Nah am Webhosting, durable Funktionen dokumentiert | Aktuellen Status, Region, Limits und Stepsemantik prüfen | Kandidat; nicht mit einfachen Requestfunktionen verwechseln |
| Make-only | Bestehende Kenntnisse und viele Connectoren | Fachzustand, Tenantpolicy und Kosten schwer zentral durchsetzbar | Nur einzelne Fachintegrationen |
| Vercel-Request / Browser / MacBook-only | Einfacher Start | Kein verlässlicher dauerhafter Betrieb | Kein Produktionsdesign |

## Umgebungen und Deployment

Ein Repo mit vorgesehenen Bereichen apps/web, apps/worker, packages/domain, packages/policy, packages/adapters, packages/contracts, supabase/migrations, tests, docs. Diese Verzeichnisse sind ein Plan, kein vorhandener Appcode. Während Entwicklung dürfen die hier gelieferten Vertragsdateien am Root bleiben; Verschieben erst mit Linkaktualisierung und kurzem ADR.

Lokal: Supabase CLI/Container und echte migrationsbasierte DB. Staging: eigenes Projekt, künstliche Kontakte, Sandbox-Sender, geschützte Vorschau. Produktion: eigene Secrets, DB und URL. Produktionsdaten nie automatisch in Preview kopieren. Web und Worker bauen aus derselben kompatiblen Releaseversion; geplante alte Jobs führen ihre gepinnte Skill-/Workflowversion weiter oder werden ausdrücklich migriert.

## Ausfallsicherheit, Monitoring und Skalierung

Primärmetriken: Queuealter, Lease-Erneuerungsfehler, Jobdauer, Dead-Letter-Anzahl, Kostenabweichung, Providerlatenz, OAuth-Abläufe und Zustellbelege. Strukturierte Logs ohne Payloadsecrets, Korrelations-ID über Job/Step/Provider. Betriebsalarme zuerst im Kontrollzentrum; E-Mail/Chat nur bei aktiviertem Benachrichtigungskanal.

Ein Worker beginnt mit einer aktiven KI-Anfrage und begrenzter deterministischer Parallelität. Ab 10 externen Kunden Lasttest, nach gemessenem Bedarf mehrere gleichartige Worker. Fairness je Unternehmen und globales Providerkontingent verhindern Verdrängung. Nicht nach Kundenanzahl allein skalieren: CPU, Queuealter, DB-Locks, Poolverbindungen, Storage und Egress messen. Bei 1000 Kunden Partitionierung der Ereignis-/Metriktabellen, Archivierung und separate Lesepfade evaluieren; dies ist keine Leistungszusage für die Pilotinstanz.

RPO/RTO und Restore in DEPLOYMENT_GUIDE.md. Datenbank und Objektstorage getrennt sichern. Ein EU-Worker allein garantiert keine EU-only-Verarbeitung bei KI-, CDN- und Social-Anbietern.
