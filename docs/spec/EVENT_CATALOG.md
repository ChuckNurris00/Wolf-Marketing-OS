# Ereigniskatalog v1

| Event | Führende Quelle | Pflichtdaten in data | Bedeutung |
| --- | --- | --- | --- |
| lead.created | Marketing OS | leadId:uuid; sourceKind:string | Eingang registriert; kein Versandauftrag |
| lead.qualified | Marketing OS | leadId:uuid; scoringVersion:string; reasons:strings | Menschlich überprüfte oder ausdrücklich erlaubte Qualifizierung |
| quote.requested | Marketing OS | opportunityId:uuid; requestId:uuid | Unverbindliche Übergabe; keine Preisberechnung |
| quote.created | Kaufmännisches OS | quoteId:string; opportunityId:uuid; netAmount:money | Bindendes Angebot bleibt Quelle des kaufmännischen OS |
| order.won | Kaufmännisches OS | orderId:string; opportunityId:uuid; netAmount:money | Auftragsvolumen, nicht realisierter Umsatz |
| order.lost | Kaufmännisches OS | orderId:string; opportunityId:uuid; reason:string | Abschlussgrund; keine negativen Umsätze erzeugen |
| invoice.issued | Kaufmännisches OS | invoiceId:string; orderId:string; netAmount:money | Rechnungsreferenz, steuerlicher Umsatzzeitpunkt gesondert |
| payment.received | Kaufmännisches OS | paymentId:string; invoiceId:string; amount:money | Zahlung getrennt vom Nettoumsatz führen |
| order.costs.updated | Kaufmännisches OS | orderId:string; directCosts:money; complete:boolean | DB nur bei vollständiger Kostengrundlage |
| campaign.created | Marketing OS | campaignId:uuid; briefVersion:integer | Kampagnenstart |
| campaign.completed | Marketing OS | campaignId:uuid; reportId:uuid | Beendigung mit Messdatenqualität |
| asset.version.created | Marketing OS | assetId:uuid; versionId:uuid; sha256:string | Keine Publikation impliziert |
| approval.requested | Marketing OS | approvalId:uuid; payloadDigest:string | Entscheidung erforderlich |
| approval.decided | Marketing OS | approvalId:uuid; decision:string | Entscheidung ist noch kein Providerergebnis |
| job.created | Marketing OS | jobId:uuid | Outbox stößt Dispatcher an |
| job.completed | Marketing OS | jobId:uuid; evidence:strings | Erst nach Quality Gate |
| job.failed | Marketing OS | jobId:uuid; errorClass:string | Keine Credentials oder Prompts im Fehlertext |
| cost.recorded | Marketing OS | costEventId:uuid; amount:money; category:string | Einmaliger Kostenbeleg |
| budget.threshold.reached | Marketing OS | budgetId:uuid; percentage:number | Benachrichtigung, keine automatische Budgeterhöhung |
| publication.confirmed | Marketing OS | actionId:uuid; providerId:string; url:string | Echter Providerbeleg oder manuell bestätigter Beleg |
| report.ready | Marketing OS | reportId:uuid; reportKind:string | Jarvis kann firmenspezifisch abholen |
| privacy.request.completed | Marketing OS | requestId:uuid; evidence:strings | Minimaler Abschlussbeleg ohne Personendaten |

## Transportvertrag

Envelope und typspezifische Nutzlast werden gegen contracts/events.schema.json validiert. Pflicht: id, schemaVersion, type, source, organizationId, companyId, aggregateId, aggregateVersion, occurredAt, correlationId, testData, data. Alle Zeitangaben UTC; eventId stabil über Retries. Die Beispiele enthalten ausschließlich synthetische Daten.

Interne Events aus einer Outbox nach Commit zustellen. Inbox dedupliziert (integration_id,event_id). Fremde Senderfirma aus dem authentifizierten Connectionmapping bestimmen; nicht dem Envelope allein vertrauen. aggregateVersion bestimmt die fachliche Reihenfolge. Älteres Ereignis als veraltet protokollieren; bei Lücke Quelle nachlesen statt fehlende Zustände zu erfinden. Korrektur neuer Event, kein stilles Überschreiben des alten Belegs.

Für eigene Webhooks: POST /webhooks/v1/{connectionId}/events, maximal 256 KiB, JSON UTF-8. X-OS-Timestamp ist Unixsekunde, X-OS-Signature = hex HMAC-SHA256(secret, timestamp + "." + exakte raw-body-bytes). Konstantzeitvergleich, Zeitfenster ±300 s, Keyrotation über key ID, eventId-Replaykontrolle. Diese Signatur ist ein **eigener** Vertrag, keine behauptete native Providersignatur. Native Anbieter unter /providers/v1/{connectionId}/webhook mit jeweils dokumentiertem Verifier.

Empfang: 202 erst nach persistenter Inboxannahme; duplicate gültiges Event 200/202 ohne zweite Wirkung. 400 Schema/Größe, 401 ungültige Signatur/Zeit, 403 falsche Firmenbindung, 429 mit Retry-After, 503 falls nicht dauerhaft gespeichert. ACK ist kein Beweis der fachlichen Verarbeitung. Maximal 8 Zustellversuche binnen 24 h, exponentiell mit Jitter; danach Dead Letter und sichtbarer Reparaturauftrag. Native Provider-Retryregeln adapterbezogen abbilden.

Keine PII im Envelope und möglichst keine in Eventdaten; Kontakte über IDs nachladen. Veränderliche signed URLs nicht als dauerhafte Evidenz speichern. Schema 1.x nur rückwärtskompatibel optional ergänzen; Breaking Change neuer Typ/Schemaversion mit dualem Lesen während Migration.
