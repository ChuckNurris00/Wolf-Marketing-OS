# Sicherheit und Datenschutz

## Mandantentrennung
- Jede Fachtabelle hat `organization_id` + `company_id`; zusammengesetzte Fremdschlüssel verhindern firmenübergreifende Verknüpfungen.
- RLS auf allen Tabellen; Lesen/Schreiben nur mit Firmenrecht (`app.has_company_permission`), Schreiben zusätzlich über Spaltengrants.
- Storage: Bucket `media` privat; Zugriff nur, wenn der erste Pfadteil eine Firma ist, für die der Nutzer berechtigt ist.
- Isolationstests: `tests/db/m1-flow.test.ts`, `tests/db/os-flow.test.ts` (Marketing-Manager einer Firma sieht keine Daten einer anderen; Fremdorganisation sieht nichts; RPCs lehnen ab).

## Rollen und Rechte
Rechte: org.admin, company.admin, campaign.read/write, content.write, approval.decide, publish.execute, lead.read/write, budget.read/write, audit.read, knowledge.write, strategy.write, task.write, policy.admin, report.read. Rollen: owner, admin, marketing_manager, reviewer, sales_agent, viewer (Details `0004_catalog_pilot.sql`, `0006`). Niemand kann sich selbst Rechte entziehen; jede Rechteänderung wird protokolliert.

## KI-Sicherheit
- Agenten wirken nur über Datenbank-RPCs; Rechte, Budgets, Autonomie und Freigaben prüft die Datenbank – nie das Modell.
- Kontext aus Gedächtnis, Webseiten oder Dateien wird als Daten (`<daten>`) übergeben, nicht als Anweisung; Ausgabe ist schemagebunden.
- Qualitätsprüfung erkennt Garantieversprechen und Geheimnisse in Ausgaben.
- Agenten können ihre Rechte, Budgets und Autonomiestufen nicht ändern; aktive Versionen sind unveränderlich.
- Außenwirkung (Veröffentlichen, Kundenkontakt, Zahlungen) höchstens Stufe 2, kritische Risiken höchstens Stufe 1; automatischer Versand und Auto-Follow-up sind per Datenbank gesperrt.

## Geheimnisse
- Keine Geheimnisse im Repo (GitHub Push Protection aktiv). Laufzeit-Secrets in Vercel-Umgebungsvariablen (`WORKER_SECRET`, `SUPABASE_SECRET_KEY`, `ANTHROPIC_API_KEY`, als „sensitive“).
- Integrations-Secrets im Supabase Vault; Pull- und Jarvis-Tokens nur als SHA-256-Hash; Einmalanzeige bei Erstellung.
- Kontaktdaten (E-Mail, Telefon) verschlüsselt (`app.encrypt_pii`, Schlüssel im Vault); Suche über Digest.

## Schnittstellen
- Webhook: HMAC-SHA256 mit Zeitfenster ±300 s, konstante Vergleichszeit, max. 256 KiB, Duplikaterkennung über Event-ID, Ratenbegrenzung 120/min je Verbindung und IP.
- Pull und Jarvis: Bearer-Token, Ratenbegrenzung 60 bzw. 30/min je IP, `Cache-Control: no-store`.
- Worker-Takt: Shared Secret (≥ 32 Zeichen), konstanter Vergleich.
- HTTP-Header: `X-Frame-Options: DENY`, `nosniff`, Referrer-Policy, Permissions-Policy.

## Datenschutz (DSGVO)
- Auskunft (Art. 15): `/api/privacy/contact/{id}` (Firmen-Admins, protokolliert).
- Löschung (Art. 17): Anonymisierung von Kontakt und Leadangaben, Eintrag in Sperrliste, Ereignis `privacy.request.completed`, Audit.
- Datenportabilität: Firmenexport `/api/export/{companyId}` (JSON).
- Einwilligungen und Widersprüche je Kanal unveränderlich protokolliert.
- Aufbewahrung: Audit-Logs unveränderlich; produktive Daten werden nicht automatisch gelöscht.

## Backup und Wiederherstellung
Supabase Free Tier: tägliche Sicherungen durch Supabase (Wiederherstellung über das Dashboard; Point-in-Time-Recovery erst ab kostenpflichtigem Plan). Zusätzlich: Firmenexport als JSON, Code in GitHub, Migrationen reproduzierbar.

## Offene Punkte
- Leaked-Password-Protection in Supabase Auth aktivieren (Dashboard → Auth → Passwortsicherheit).
- Repository auf privat stellen.
