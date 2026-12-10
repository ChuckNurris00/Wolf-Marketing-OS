# Integrationsregister

Tabelle `integration_catalog` (Migration 0009). Die Oberfläche überschreibt den Katalogstatus mit der tatsächlichen Laufzeitkonfiguration (z. B. Anthropic ist nur „verbunden“, wenn der API-Schlüssel gesetzt ist). Keine grünen Platzhalter.

| Anbieter | Funktionen | Authentifizierung | Rechte | Kosten | Limits | Status | Hinweis |
|---|---|---|---|---|---|---|---|
|GitHub (Versionsverwaltung)|Code, Deploy-Auslöser|GitHub App|Repo ChuckNurris00/Wolf-Marketing-OS|kostenlos|—|connected|Produktiv genutzt|
|Supabase (Datenbank, Auth, Storage)|Datenbank, Authentifizierung, Dateispeicher, Cron|Projektschlüssel (Vault/Env)|Vollzugriff Projekt marketing-sales-os|Free Tier; Upgrade nur nach Freigabe|Free-Tier-Grenzen (500 MB DB, 1 GB Storage)|connected|Produktiv genutzt|
|Vercel (Hosting)|Hosting, Deployments, Serverless-Worker|Git-Integration|Projekt wolf-marketing-os|Hobby/Team-Plan des Kontos|Funktionslaufzeit max. 60 s je Tick|connected|Produktiv genutzt|
|Higgsfield (Bild/Video)|Bildgenerierung, Videogenerierung|MCP in Cowork; API-Zugang offen|—|Credits, separate API-Kosten|Credit-Limits|cowork_only|Produktiv-API-Zugang und Nutzungsrechte noch zu klären|
|Make.com|ergänzende Automatisierungen|Make-Connector|—|Make-Operationen|Plan-Limits|cowork_only|Nur in Cowork verbunden, nicht in der Produktivlaufzeit|
|Claude API|Kommandozentrale, Agentenaufträge, Textentwürfe|API-Key (Vercel Env)|Messages API|verbrauchsabhängig je Token, Budgets im System|Rate Limits des Kontos|not_connected|API-Key fehlt – KI-Aufträge werden sauber blockiert|
|E-Mail-Versand|Newsletter, Benachrichtigungen|API-Key|—|verbrauchsabhängig|Versand ist gesperrt (outbound.send)|not_connected|Bewusst nicht aktiv: kein autonomer Versand|
|Google Ads|Kampagnen, Berichte|OAuth + Developer Token|—|Werbebudget|Developer-Token-Freigabe|not_connected|Noch nicht verbunden|
|Google-Unternehmensprofil|Beiträge, Bewertungen|OAuth|—|kostenlos|API-Freischaltung nötig|not_connected|Noch nicht verbunden|
|LinkedIn|Beiträge, Anzeigen|OAuth|—|Werbebudget|Partnerfreigabe|not_connected|Noch nicht verbunden|
|Meta (Instagram/Facebook)|Beiträge, Anzeigen, Statistiken|OAuth (Business)|—|Werbebudget|App-Review nötig|not_connected|Noch nicht verbunden|
|TikTok|Videos, Anzeigen|OAuth|—|Werbebudget|App-Review nötig|not_connected|Noch nicht verbunden|
|Personal Jarvis|Status, Berichte, kritische Punkte|Bearer-Token (Hash)|nur lesend, organisationsweit|intern|—|partial|Schnittstelle bereit, Token wird im System erzeugt|
|Kaufmännisches OS|Events lead/quote/order/invoice/payment|HMAC-Webhook + Bearer-Pull|Firmengebunden je Verbindung|intern|8 Zustellversuche/24 h|test_adapter|Testadapter aktiv; Live-Verbindung sobald Host-URL vorliegt|

## Kaufmännisches OS (Event-Vertrag v1.0)
- Eingang: `POST /webhooks/v1/{connectionId}/events`, Header `X-OS-Timestamp`, `X-OS-Signature` = hex(HMAC-SHA256(secret, ts + "." + body)), ±300 s, max. 256 KiB. Antworten 202/200 (Duplikat)/400/401/403/429/503.
- Pull bei uns: `GET /api/v1/events?after=<seq>&limit=<=500` mit Bearer-Pull-Token → `{events, nextCursor}` (lead.created, lead.qualified, quote.requested).
- Live-Sync (alle 5 Minuten über den Worker-Takt): Push signiert an den Webhook der Gegenseite, Pull von `{remote}/api/v1/events?after=`; Fehler werden je Verbindung gespeichert und im Bericht als kritisch gemeldet.
- Testadapter: simuliert quote.created, order.won/lost, invoice.issued, payment.received, order.costs.updated mit `testData=true`; wirkt nur auf Testvorgänge.

## Jarvis
`GET /api/v1/jarvis/status?company=<slug>` mit Bearer-Token (`msoj_…`, nur Hash gespeichert, Scope jarvis.read, widerrufbar). Liefert je Firma Leads, Vertrieb, Kosten, Freigaben, kritische Punkte und den letzten Bericht.
