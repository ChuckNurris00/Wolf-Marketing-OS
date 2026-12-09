# Gap-Analyse

Alle Punkte sind Ergänzungen zur technischen Umsetzbarkeit. Keine D-Entscheidung wurde verworfen. Ein technisch spezifizierter Schutz ist noch kein implementierter Schutz.

| ID | Priorität | Lücke / Widerspruch | Lösung und Auswirkung | Bezug | Stand |
| --- | --- | --- | --- | --- | --- |
| G-01 | zwingend | Älterer Master fordert sofortige Programmierung; neuer Auftrag verbietet sie. | Dieses Paket bleibt Planung. Claude erhält getrennten zukünftigen Implementierungsauftrag. | D-032 | erledigt im Konzept |
| G-02 | zwingend | Organisation, Firma und rechtlicher Datenverantwortlicher sind nicht abgegrenzt. | Organisation als Kunden-/Vertragsgrenze; Company als explizite Betriebs-/Berechtigungsgrenze. Vier Piloten zunächst vier Organisationen bis Eigentümerrechte bestätigt. | N-001 | technisch entschieden |
| G-03 | zwingend | Vercel Requestlaufzeit ist begrenzt; ein offener Chat ist keine Runtime. | pgmq plus separater Worker mit gespeicherten Schritten und Lease. | N-003 | technisch entschieden |
| G-04 | zwingend | Queuezustellung garantiert keine einmaligen externen Effekte. | Aktionen mit Idempotenzschlüssel und unklarem Ausgang; Providerbeleg abgleichen. Keine blinden Publish-Retries. | N-003/N-015 | spezifiziert |
| G-05 | zwingend | RLS allein deckt Storage, Worker, Caches und Servicezugriff nicht ab. | Company-Scope in allen Pfaden; restriktive Worker-RPCs, zusammengesetzte FKs, Isolationstests. | N-001 | spezifiziert |
| G-06 | zwingend | Budget prüfen und anschließend ausgeben verursacht Rennen. | Atomare Reservierungen über alle geltenden Dimensionen, Ledger und spätere Abstimmung. | N-005 | spezifiziert |
| G-07 | zwingend | Freigabe ist nicht an konkrete Version/Ziel gekoppelt. | Payloaddigest, Zielkonto, Ablauf, Policyversion und Geldbetrag fixieren; Änderungen invalidieren. | N-004 | spezifiziert |
| G-08 | zwingend | Cowork-Zugänge werden mit API-Laufzeit verwechselt. | Konten, Secrets, Skills und MCP explizit inventarisieren; keine Übernahme aus Browserlogin ableiten. | D-015/D-017 | Zugriffe offen |
| G-09 | zwingend | Higgsfield-Pro-Credits könnten als API-Budget gerechnet werden. | Getrennte API-Abrechnung; asynchronen Adapter und eigenes Kostenkonto vorsehen. | D-011 | S16–S18 bestätigt |
| G-10 | zwingend | Publishing wird für jede Plattform pauschal angenommen. | Einzelcapabilities/Reviews prüfen. TikTok intern manuell, Kleinanzeigen nur erlaubter manueller/Partnerweg. | D-013 | S23–S29 geprüft |
| G-11 | zwingend | Scoring kann fehlende Daten als negative Daten behandeln. | Coverage, regelbasierte Gründe und menschliche Kontrolle; Outcomes erst später trainieren. | D-022 | spezifiziert |
| G-12 | zwingend | Unbekannte Kosten werden zu vermeintlichem Gewinn. | Nullfähige Kennzahlen, Herkunft und Trennung Auftrag/Umsatz/Zahlung/DB. | D-025 | spezifiziert |
| G-13 | zwingend | Kaufmännische Quelle existiert noch nicht. | Referenzmodelle und versionierte Verträge; Testadapter liefert keine echten Umsätze. | D-024 | Verfügbarkeit offen |
| G-14 | zwingend | Kontaktrecherche ist keine Werbeeinwilligung. | Kontaktkanal, Zweck, Nachweis, Widerspruch und Versandfreigabe getrennt speichern. | D-023 | Rechtsprüfung vor Versand |
| G-15 | zwingend | Uploads und URLs eröffnen SSRF, Schadcode und Prompt-Injection. | Quarantäne, Typprüfung, Domänen-Allowlist, eingeschränkter Fetcher, Egresspolicy. | N-007 | spezifiziert |
| G-16 | zwingend | DB-Backup wird mit Dateisicherung gleichgesetzt. | Separates Objektbackup, Manifest und Wiederherstellungstest. | N-010 | S09 bestätigt |
| G-17 | zwingend | Selbstoptimierung könnte Regeln oder Prompts ungeprüft verändern. | Kandidaten, feste Evals, aktive Versionspointer, menschliche Freigabe für Berechtigungsänderungen. | D-018 | spezifiziert |
| G-18 | zwingend | Unklare Sitzungsübergabe und Fortschrittsmessung. | Atomare Tasks, Evidencepfade, Git-SHAs, Start/Endprotokoll; Implementierung derzeit 0. | N-020 | Vorlagen erstellt |
| G-19 | sinnvoll | Vektor-Datenbank droht zu frühem Overengineering. | Zunächst gefilterte Volltextsuche; Embeddings erst nach belegtem Retrievalbedarf mit Provider- und Löschkonzept. | D-004 | ADR festgelegt |
| G-20 | sinnvoll | Modell kann unnötig viele Agenten starten. | Kein permanenter Abteilungsprozess; begrenzte Rollenaktivierung, maximaler DAG/Callcount, Regeln statt KI. | D-020 | spezifiziert |
| G-21 | sinnvoll | Zeitplan könnte als Kalenderzusage verstanden werden. | Entwicklertage mit Bandbreiten; Reviews und Zugänge als externe Wartezeiten getrennt. | D-032 | spezifiziert |
| G-22 | optional | Enterprise-Skalierung ohne belegtes Volumen. | Tenantquoten, Lastgates und Datenpartitionierung vorbereiten; SSO/dedizierte DB später nach Bedarf. | D-031 | M4 |
| G-23 | optional | Voice-Interface kann M1 unnötig verzögern. | Textauftrag zuerst, Voiceadapter mit Transkriptkontrolle in M2. | D-007 | Entscheidung bleibt erhalten |
| G-24 | zwingend | Wirtschaftliche Zielgrößen und Kampagnendaten sind noch unbekannt. | Keine erfundene Haushaltszahl oder PV-Ersparnis; Auflage, Budget und Aussagen als Freigabepunkte führen. | D-009/D-025 | Pilotbriefing offen |
| G-25 | zwingend | GEO-Ergebnisse und Attribution suggerieren Vollständigkeit. | Kein Rankingversprechen; sichtbare Datenlücken, Unattributed-Bucket und versionierte Messdefinition. | D-014/D-025 | spezifiziert |
| G-26 | zwingend | SaaS-Geschäft und Zahlungslogik sind noch nicht validiert. | Entitlements und Messung planen; produktive Tarife/Erfolgsvergütung erst nach bestätigtem Geschäftsmodell und Verträgen. | D-029/D-030 | M4 |

Die wichtigsten Integrationsbefunde stammen aus SOURCES.md. Technische Abwägungen stehen in DECISION_LOG.md. Zugriffslücken blockieren ausschließlich den jeweiligen Live-Schritt; sie sind kein Grund, unabhängige lokale Entwicklungsarbeit anzuhalten.
