# APIs und Datenverträge

contracts/openapi.yaml beschreibt die interne und öffentliche API-Baseline. Beispielhost .invalid ist absichtlich nicht erreichbar. Kern- und Facheingaben sind als strenge JSON-Schemas definiert. Dynamische Kanalkonfiguration wird zusätzlich gegen die versionierte Kanaldefinition geprüft; Beziehungen, Summen, Zeiträume und Rechte verlangen die beschriebenen Fachprüfungen. Kein Endpoint wurde bereits implementiert.

## Einheitliche Semantik

- /api/v1/companies/{companyId}/...; scope wird serverseitig gegen Mitgliedschaft/Serviceprinzipal geprüft. Fremde Objekt-IDs ergeben 404 ohne Existenzoffenlegung. 403 steht für fehlendes Recht an einem sichtbaren Kontext.
- Bearer User-JWT für Nutzer, gehashter kurzlebiger firmenspezifischer Service-Token für freigegebene Integration. Jarvis erhält nur report.read, niemals automatische publish-/budget-Rechte.
- Mutationen benötigen Idempotency-Key; Speicherung mit principal, Firma, Route und Inhaltsdigest für mindestens 7 Tage im Pilot. Reuse mit anderem Inhalt: 409. Publikationsintent bleibt länger eindeutig, unabhängig von HTTP-Aufbewahrung.
- Versionsabhängige Änderung: If-Match/ETag. Fehlend 428, veraltet 412. Ergebnis enthält rowVersion. Keine freie Änderung von cost_events, Auditlogs oder Providerbelegen.
- Listen Cursorpaginierung nach (created_at,id), Limit 1..100. Sortierung und Zeitfilter explizit; Firmenfilter nie vom Client entfernbar.
- Asynchrone Befehle 202 mit jobId/statusUrl **nach** Speicherung. Keine 200-Scheinergebnisse, wenn Worker oder Zugriff fehlen. JSON-Fehler enthält code, message und correlationId, keine Secrets.
- Lange Dateien direkt per Uploadsession in Quarantänestorage, anschließend Typ-/Malwarescan; nicht durch Vercel-Requestbody schleusen. Private Downloads nur nach Rechteprüfung.
- Öffentliche Formulare: fester company/campaign-Scope aus formCode, Anti-Spam/formToken, Linkvalidierung und Rate-Limits. Keine Trustentscheidung durch öffentlich übergebene companyId. Anfragebearbeitung und optionale Marketingeinwilligung getrennt; E-Mail nie in UTM/QR.

Pilot-Ratelimits als Startwerte: 60 Readrequests/min/User, 20 Mutationen/min/User, 5 Commandstarts/min/Firma. Form 5 Submissions/10 min/IP mit zusätzlicher Kampagnenanomalieprüfung; NAT-Fehlalarme und notwendige IP-Aufbewahrung dokumentieren. Sicherheitslimits vor Produktivstart durch Last-/Abusetest justieren.

## Jarvis

GET /api/v1/companies/{companyId}/reports/management mit Service-scope report.read. Antwortschema JarvisReport; Beispiel contracts/jarvis-report.example.json. Berichte enthalten Zeitraum, Datenstand, Datenqualität, Kennzahlen, offene Freigaben, Blockaden und Belegreferenzen. Übergreifende Sicht wird aus einzeln autorisierten Firmenberichten zusammengesetzt. Kein Chatverlauf und kein Vollzugriff auf Quellcode nötig. report.ready kann Abholung anstoßen; Offline-Jarvis verhindert keine Kampagnenbearbeitung. Kein E-Mail-Versand in diesem Planungsauftrag.

## Kaufmännisches OS

Marketing OS sendet lead.qualified und quote.requested. Kaufmännisches OS liefert quote.created, order.won/lost, invoice.issued, payment.received und order.costs.updated. Preise, Steuerberechnung und rechtlich bindende Aufträge bleiben dort. Lokale Daten sind versionierte Referenzen/Readmodelle, kein zweites Kassen- oder Rechnungsbuch.

Für externe CRM-Anbindung je Feld/Objekt eine einzige Schreibquelle festlegen: z.B. Kontaktstammdaten extern, Kampagnenquelle und lokales Scoring intern. Mappingtabelle speichert externe ID und Version; Ursprung/Correlation-ID verhindern Schleifen. Konflikte werden als Datenkonflikt gezeigt, nicht blind last-write-wins. Testadapter kennzeichnet jedes Ereignis testData=true, dessen Werte aus produktiven Kennzahlen ausgeschlossen werden.

## Adaptervertrag

Jeder Adapter bietet capabilities(), validateConnection(), estimateCost(), prepare(), execute(), getStatus(), reconcile(), revoke() soweit fachlich verfügbar. Nicht unterstützte Funktionen liefern capability_unsupported; keine erfundene API. Ein Request erhält opaque company-bound CredentialReference, nicht ein Modellprompt mit Token. Adapterergebnis enthält providerRequestId, state, evidenceReference, usage und retriable/errorClass. Execute erfordert PolicyDecision und gegebenenfalls ApprovalDigest.

Manuelle Adapter liefern exportfähige Datei und Mitarbeiterauftrag; ihr State wird erst mit menschlicher Bestätigung und Beleg completed. Quellen- und Zugriffsprüfung pro Integration siehe INTEGRATION_REGISTRY.md.
