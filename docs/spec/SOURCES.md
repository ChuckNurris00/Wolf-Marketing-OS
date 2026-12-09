# Quellen und Prüfnachweise

Recherche: 09.12.2026. Nur offizielle Anbieter-, Gesetzes- und Behördenquellen. Die Einträge belegen Dokumentationsverfügbarkeit, nicht Kontozugriff oder erfolgreiche Integration. Planannahmen und eigene Entwurfsentscheidungen sind keine Anbieterzusagen.

| ID | Quelle | URL | Verwendeter Befund |
| --- | --- | --- | --- |
| S01 | Claude Modellpreise | https://platform.claude.com/docs/en/about-claude/pricing | Öffentliche USD-Tokenpreise; Planung verwendet ausdrücklich die weiterhin gelisteten Haiku 4.5, Sonnet 4.6 und Opus 4.6. Kein Beleg für Joels Kontofreischaltung. |
| S02 | Claude Skills | https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview | Skills enthalten Anweisungen/Ressourcen; API-Verwendung hat eigenen Laufzeit- und Containerkontext. Bestehende Skills müssen geprüft und explizit importiert werden. |
| S03 | Claude MCP Connector | https://platform.claude.com/docs/en/agents-and-tools/mcp-connector | Remote-MCP in der Messages API ist dokumentiert; aktuell Beta. Eigene Authentifizierung und Werkzeug-Allowlist vorsehen. |
| S04 | Vercel Function Limits | https://vercel.com/docs/functions/limitations | Zeitbegrenzte Requests sind kein dauerhaft laufender Worker; große Dateien direkt in Objektspeicher übertragen. |
| S05 | Vercel Preise | https://vercel.com/pricing | Pro öffentlich ab 20 USD/Monat; Nutzung und zusätzliche Sitze separat prüfen. |
| S06 | Supabase Queues | https://supabase.com/docs/guides/queues | PostgreSQL-basierte persistente Queue mit pgmq und Sichtbarkeitsfenster; externe Seiteneffekte benötigen eigene Deduplizierung. |
| S07 | Supabase RLS | https://supabase.com/docs/guides/database/postgres/row-level-security | RLS und Grants gemeinsam betrachten; Tabellenzugriff und serverseitige Autorisierung absichern. |
| S08 | Supabase Preise | https://supabase.com/pricing | Pro ab 25 USD/Monat, erster Compute über enthaltenes Guthaben; Zusatzprojekte ab 10 USD. Speicher, Traffic und Backupzusätze sind eigene Kostentreiber. |
| S09 | Supabase Backups | https://supabase.com/docs/guides/platform/backups | Datenbankbackups enthalten keine Storage-Dateiinhalte. Objektbackup und Wiederherstellung müssen separat geplant werden. |
| S10 | Render Worker | https://render.com/docs/background-workers | Dauerhaft laufender Prozess kann Queue abarbeiten. Die Verwendung von pgmq statt Redis ist unsere Architekturentscheidung. |
| S11 | Render Preise | https://render.com/pricing | Kleiner Worker öffentlich ab 7 USD/Monat; Tarifseite wird teils dynamisch gerendert. Vor Provisionierung Tarif/Workspace und Mehrverbrauch erneut prüfen. |
| S12 | Render Regionen | https://render.com/docs/regions | Frankfurt ist eine verfügbare Region; dies belegt allein keine EU-exklusive Verarbeitung der gesamten Systemlandschaft. |
| S13 | Trigger.dev Tasks | https://trigger.dev/docs/tasks/overview | Alternative für durable Tasks mit Retries/Concurrency; kommerzielle Bedingungen und Regionsbedarf vor Umstieg prüfen. |
| S14 | Inngest Workflows | https://www.inngest.com/docs/durable-execution/durable-workflows | Alternative mit wiederaufnehmbaren Steps. Kein zusätzlicher Orchestrator im ersten Release vorgesehen. |
| S15 | Vercel Workflows | https://vercel.com/docs/workflows | Aktuelle Alternative für mehrstufige Abläufe; vor Einsatz Laufzeit, Tarif, Region und Release-Status prüfen. |
| S16 | Higgsfield API | https://docs.higgsfield.ai/docs | Asynchroner Request mit Kennung, Polling oder Webhook. Fertige Dateien in eigenen Storage übernehmen. |
| S17 | Higgsfield Abo/API | https://higgsfield.ai/creator-hub/help-center/integrations/what-is-the-higgsfield-api | Websiteabo und API sind getrennte Produkte mit getrennter Abrechnung. Pro-Credits nicht als API-Guthaben kalkulieren. |
| S18 | Higgsfield Preise | https://open.higgsfield.ai/pricing | Modell- und konfigurationsabhängiger Katalog; kein einheitlicher Videopreis. Im Kostenmodell stehen deshalb klar markierte Planansätze. |
| S19 | Google Ads Zugriff | https://developers.google.com/google-ads/api/docs/api-policy/developer-token | Haupttext nennt Ablösung der Developer Tokens am 09.09.2026 und projektbezogenen Cloud-Zugang. Veraltete Zusammenfassung auf derselben Seite nicht als aktuelle Anleitung übernehmen. |
| S20 | Search Console OAuth | https://developers.google.com/webmaster-tools/v1/how-tos/authorizing | Private Propertydaten benötigen OAuth und entsprechende Propertyberechtigung. |
| S21 | GA4 Kontingente | https://developers.google.com/analytics/devguides/reporting/data/v1/quotas | Quoten hängen von Property, Projekt und Requesttyp ab; Adapter liest Restkontingente, begrenzt Parallelität und cached Berichte. |
| S22 | Business Profile Voraussetzungen | https://developers.google.com/my-business/content/prereqs | API-Freigabe/Projekt und berechtigtes Unternehmensprofil erforderlich; kein offener Zugriff auf beliebige Profile. |
| S23 | Instagram Publishing | https://developers.facebook.com/documentation/instagram-platform/content-publishing | Professional Accounts, loginabhängige Scopes, Container-Erstellung und Publish-/Statusworkflow sind dokumentiert. |
| S24 | Facebook Pages | https://developers.facebook.com/documentation/pages-api/posts | Seitenzugriff, Page-Token und Postberechtigungen nötig. Keine allgemeine API für private Profile oder Gruppen ableiten. |
| S25 | TikTok Guidelines | https://developers.tiktok.com/docs/en/content-sharing-guidelines | Unauditierte Clients eingeschränkt; reines internes Uploadwerkzeug als nicht zulässiger Direct-Post-Anwendungsfall genannt. Kanalstart daher manuell. |
| S26 | YouTube Upload | https://developers.google.com/youtube/data/reference/rest/v3/videos/insert | OAuth-Upload und eigene Uploadkontingente dokumentiert. Sichtbarkeit immer ausdrücklich setzen; veraltete Quoten nicht hart codieren. |
| S27 | LinkedIn Review | https://learn.microsoft.com/en-us/linkedin/marketing/community-management-app-review | Development-/Standard-Zugriff und Prüfung für Community Management; Organisationsnachweise und freigegebener Use Case erforderlich. |
| S28 | Snap Ads | https://developers.snap.com/marketing-api/Ads-API/quick-start | OAuth-App, Organisation, Ad Account und Funding Source erforderlich. Ads API ist kein pauschaler Zugriff auf alle organischen Funktionen. |
| S29 | Kleinanzeigen Bedingungen | https://themen.kleinanzeigen.de/nutzungsbedingungen/ | Automatisierte Datensammlung ohne ausdrückliche schriftliche Zustimmung eingeschränkt. Keine bestätigte allgemein zugängliche Publishing-API ermittelt. |
| S30 | Make Preise | https://www.make.com/pricing | Creditbasierte Abrechnung; Aktionen können unterschiedliche Credits verbrauchen. Genaue Tarifkosten vor Aktivierung verifizieren. |
| S31 | GitHub Apps | https://docs.github.com/en/apps/oauth-apps/building-oauth-apps | GitHub empfiehlt häufig Apps wegen feiner Repositoryrechte und kurzlebiger Installationstokens. |
| S32 | Microsoft Graph Mail | https://learn.microsoft.com/en-us/graph/api/user-sendmail | Sendefunktion und Berechtigungsmodell dokumentiert; Annahme einer Nachricht ist kein Zustellbeweis. |
| S33 | Gmail Versand | https://developers.google.com/workspace/gmail/api/guides/sending | Nachrichtenversand über API möglich, eigener OAuth-Zugang und Senderkontrollen erforderlich. |
| S34 | HubSpot API | https://developers.hubspot.com/docs/api-reference/latest/overview | CRM-/Authentifizierungs-APIs als möglicher externer Adapter. Führendes System und Feldrechte vor Synchronisation festlegen. |
| S35 | WordPress REST | https://developer.wordpress.org/rest-api/ | REST-Schnittstelle für WordPress vorhanden. Andere Websiteplattformen benötigen eigene geprüfte Adapter. |
| S36 | Next.js Auth | https://nextjs.org/docs/app/guides/authentication | Autorisierung nahe der Datenquelle; jede Serverfunktion/API eigenständig schützen. |
| S37 | DSGVO | https://eur-lex.europa.eu/eli/reg/2016/679/oj/eng | Art. 5/6/13/14/17/21/28/32/44 ff. betreffen Zweck, Transparenz, Rechte, AV und Transfers. Rollen und Verträge projektbezogen prüfen. |
| S38 | UWG §7 | https://www.gesetze-im-internet.de/uwg_2004/__7.html | Elektronische Werbung grundsätzlich vorherige ausdrückliche Einwilligung; Bestandskundenausnahme nur bei sämtlichen Voraussetzungen. B2B ist keine pauschale Ausnahme. |
| S39 | TDDDG §25 | https://www.gesetze-im-internet.de/ttdsg/__25.html | Endgerätezugriffe/Speicherung grundsätzlich einwilligungsabhängig, soweit keine gesetzliche Ausnahme greift. |
| S40 | EU AI Act | https://eur-lex.europa.eu/eli/reg/2024/1689 | Art. 50 enthält differenzierte Transparenzpflichten für direkte KI-Interaktion und bestimmte synthetische/deepfake Inhalte; Einordnung vor Veröffentlichungen prüfen. |
| S41 | Anthropic kommerzielle Daten | https://privacy.claude.com/en/articles/7996868-is-my-data-used-for-model-training | Kommerzielle API-Eingaben/-Ausgaben standardmäßig nicht fürs Training, vorbehaltlich Einwilligung/Feedback. Aufbewahrung und Transfers separat prüfen; keine automatische ZDR-Annahme. |
| S42 | Meta Marketing API | https://developers.facebook.com/documentation/ads-commerce/marketing-api/get-started | Aktives Werbekonto, Developerkonto/App und eigene Autorisierung/Authentifizierung erforderlich; Kampagnenverwaltung ist dokumentiert. Konkrete Kontofreigabe/Scopes vor Einsatz verifizieren. |

Vor Adapterimplementierung aktuelle API-Version, Scopes, Kontingent, Preis und Smoke-Beleg festhalten. Bei Widerspruch Haupttext und konkreten Endpoint prüfen. Keine langen Fremdtextkopien enthalten.
