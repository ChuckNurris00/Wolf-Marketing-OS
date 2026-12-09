# Sicherheit, Datenschutz und rechtliche Arbeitsgrenzen

Dies ist ein technischer Kontrollentwurf und eine Liste konkreter Vorabprüfungen. Keine juristische Freigabe oder bestätigte Zertifizierung. Verantwortlich sind benannte Unternehmensowner/Betreiber; die KI kann ihre Rolle oder Vollmachten nicht erweitern.

## Rollen- und Freigabematrix

| Aktion | Operator | Reviewer | Firmenadmin / Owner | Service / Jarvis |
| --- | --- | --- | --- | --- |
| Entwurf erstellen | mit Firmenrecht | lesen | ja | nur ausdrücklich zugeteilter Scope |
| Publikation beantragen | ja | ja | ja | standardmäßig nein |
| Publikation freigeben | nur mit separatem Reviewerrecht; risikobezogen keine Selbstfreigabe | ja, im zugewiesenen Scope | ja, bei erhöhtem Risiko zweites Review | nein |
| Externe Aktion ausführen | nur nach gültiger Policy/Freigabe über Adapter | kein pauschales Exec-Recht | ebenfalls Policy/Freigabe nötig | nur eigener begrenzter Action-Service |
| Gesamtbudget erhöhen | nein | nein | explizites budget.manage und bestätigte Entscheidung | nein |
| Integration/Scopes erweitern | nein | nein | konkrete Berechtigung und Nachweis | nein |
| Kontakte exportieren/löschen | nur Zusatzrecht | nein | lifecycle.manage nach Identitäts-/Zweckprüfung | Jarvis nein |
| Firmenübergreifende Daten lesen | nur explizite Einzelmitgliedschaften | ebenso | ebenso | Token je Firma |

Keine verpflichtende menschliche Sicherheitsentscheidung durch einen Modellreview ersetzen. Native Providerlimits zusätzlich zum eigenen Ledger verwenden. Owner kann Firmenrechte im eigenen Bereich konfigurieren, aber nicht pauschal rechtliche Einwilligungen erfinden.

## Bedrohungen und technische Kontrollen

| Bedrohung | Konkrete Kontrolle | Negativbeleg |
| --- | --- | --- |
| Fremde Firmen-/Objekt-ID | RLS, vollständige zusammengesetzte FKs, serverseitige Scopes, storage-/cache-/report-Scope | T-N001, T-P001 |
| Worker als allmächtiger Service | Eigene SQL-Rolle und begrenzte Lease-RPCs, keine BYPASSRLS-Allzweckidentität | falscher Job/Lease/Company abgewiesen |
| Prompt-Injection | Daten-/Instruktionstrennung, fixe Tool-Allowlist, externes Material ohne Regelautorität | HTML/PDF/MCP verlangt fremde Daten/Publikation → blockiert |
| SSRF / Exfiltration | Nur HTTPS-Fetch, private/link-local/metadata-Adressen und Redirectsprünge sperren; DNS-Rebinding prüfen; Größe/Timeout | URL zu 127.0.0.1/169.254.169.254/private IPv6 und Redirecttest |
| Schadupload / XSS | Quarantäne, MIME-/Magicbytescan, Virencheck/Renderisolierung, HTML sanitizen, CSP | SVG/HTML-Skript, Polyglot und Archivbombe abgewiesen |
| OAuth-Angriff | state/PKCE, exakte Redirect-URLs, kurzer Ablauf, einmaliger Tokenaustausch, Refreshlock | fremdes state oder Wiederverwendung scheitert |
| Secret-Leak | Secretstore, redigierte Logs, getrennte Envwerte, keine Credentials im Prompt/Browser | Secret- und Clientbundle-Scan |
| Doppelte Publikation | action_intent, stabile operations-ID, Provideridempotenz/Lookup, unknown_outcome | Crash nach Annahme + doppelte Antwort |
| Budgetrennen | Atomare mehrdimensionale Reservierung, kanonische Lockreihenfolge, native Limits | 20 parallele Calls, 0 Doppelbuchungen |
| Alte Freigabe | Inhalt/Ziel/Policy/Limit/Ablauf im Digest, Recht beim Vollzug erneut prüfen | geänderter Text und entzogener Reviewer |
| Gefälschter Webhook | Raw-body-Signatur, Zeitfenster, Inboxdedupe, Connection-to-Company-Bindung | Replay, Falschsig, falsche Firma |
| Datenverlust | DB- und Dateibackup, verschlüsselt, Manifest/Hash, isolierter Restore | Wiederherstellung mit gelöschtem und noch vorhandenem Objekt |
| Bösartige Selbstverbesserung | Kandidatenversion, feste Evals, kein Tool-/Policy-Selfgrant | neue Skillversion fordert zusätzliche Rechte → kein Aktivieren |

Browserautomation ist kein Standardadapter. Sie wird nur nach bestätigter Zulässigkeit, stabiler Auth-/Datenabgrenzung und eigenem Betriebsnachweis betrachtet. Kein Captchaumgehen, Scraping gegen Plattformbedingungen oder Übernehmen privater Browsersessions in Worker.

## Rechtliche Prüffelder mit Primärquellen

DSGVO: Verantwortlicher/Verarbeiter, Zweck/Rechtsgrundlage, Betroffeneninformation, Rechte, AV-Verträge, technische Maßnahmen und Drittlandtransfers festlegen (S37). Öffentliche B2B-Kontaktdaten sind nicht automatisch frei für Werbung. §7 UWG verlangt für elektronische Werbung grundsätzlich vorherige ausdrückliche Einwilligung; Bestandskundenausnahme nur unter allen Voraussetzungen. Telefonregeln unterscheiden Verbraucher/sonstige Marktteilnehmer (S38). Endgeräte-Tracking nach §25 TDDDG separat prüfen (S39). EU-AI-Act-Transparenzpflichten für direkte KI-Interaktion und bestimmte synthetische/Deepfake-Inhalte differenziert einordnen; keine pauschale Behauptung, jedes KI-Werbewort brauche dasselbe Label (S40). Anbieter-API „kein Training standardmäßig“ ersetzt keine Prüfung von Speicherung/Transfer/Vertrag (S41).

## Organisatorische Entscheidungen vor Produktivbetrieb

| Thema | Benötigter konkreter Nachweis | Zuständig |
| --- | --- | --- |
| Unternehmen / Datenverantwortung | Rechtliche Einheit und genehmigte Mitarbeiterrechte je Pilot | Firmenverantwortlicher |
| Dienstleister | Verzeichnis mit Zweck, Datenklassen, Region, Unterauftragnehmern, Verträgen und Transferentscheidung | Betreiber + Datenschutzberatung |
| Werbeansprache | Kontaktweg, Zweck, Einwilligungs-/Ausnahmennachweis, Widerspruch und Versandworkflow | Verantwortlicher + juristische Prüfung |
| Medienrechte | Eigene Lizenz/Nutzungsrechte, Personenfreigaben, Musikrechte, Synthetic-Kennzeichnung nach Fall | Contentverantwortlicher |
| Website/Formular | Verantwortlicher, Impressum, Datenschutz, Einwilligungstexte, nötige Consentsteuerung | Websiteowner / Datenschutz |
| Lebenszyklus | Löschfristen pro Klasse, Rechteanträge, Backuplöschjournal, Exporte | Datenverantwortlicher |
| Externe Vermarktung | SaaS-/Servicebedingungen, AV-Struktur, Leistungsgrenzen, Abrechnung/Erfolgskomponente | Joel + Rechts-/Steuerberatung |

Die möglichen juristischen Prüfungen blockieren unabhängige Entwicklung mit synthetischen Daten nicht. Vor Echtdaten/externem Versand muss die jeweils betroffene Prüfung dokumentiert sein. Keine automatisierte rechtlich erhebliche Kundenentscheidung aus einem Marketing-Score ableiten. Nicht notwendige sensible Merkmale werden nicht erhoben.

## Incidentverfahren

Betroffene Verbindung/Publikation stoppen, neue Jobs pausieren, Credential widerrufen/rotieren, minimal erforderliche Belege sichern, Ursache und Datenumfang ermitteln, verantwortliche Person informieren und erforderliche Melde-/Benachrichtigungsschritte durch zuständige Stelle prüfen lassen. Wiederaufnahme erst nach gezieltem Regressionstest und dokumentierter Entscheidung. Keine Geheimnisse im öffentlichen Fehlerbericht.
