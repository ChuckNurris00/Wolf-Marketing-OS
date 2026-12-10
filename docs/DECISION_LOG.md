# Entscheidungsprotokoll

ADR-001 bis ADR-013 aus dem Planungspaket gelten weiter (`docs/spec/DECISION_LOG.md`). Hier stehen die Entscheidungen aus der Umsetzung, mit Abweichungen vom Paket.

| Nr. | Datum | Entscheidung | Begründung | Folgen |
|---|---|---|---|---|
| D-01 | 09.12.2026 | Worker als Vercel-Route, getaktet durch Supabase pg_cron (statt eigener Worker-Prozess, ADR-003) | Keine zusätzlichen kostenpflichtigen Ressourcen; Free Tier reicht | Lease/Fencing in der DB; max. 60 s je Takt, 3 Jobs |
| D-02 | 09.12.2026 | Job-Queue als Tabelle `app.jobs` statt pgmq | Weniger Erweiterungen, gleiche Garantien mit `for update skip locked` | Wiederholungen mit Backoff, Dead-Letter |
| D-03 | 09.12.2026 | Die vier Pilotfirmen in einer Organisation „Wolf Pilotgruppe“ (Abweichung ADR-002) | Joel als gemeinsamer Inhaber; Trennung erfolgt auf Firmenebene per RLS | Spätere Aufteilung in getrennte Organisationen ist eine Datenmigration |
| D-04 | 09.12.2026 | Supabase Free Tier, Vercel Hobby | Keine Zustimmung zu Kosten vorhanden | Grenzen: Projektpause bei Inaktivität, Speicher 500 MB DB / 1 GB Storage |
| D-05 | 10.12.2026 | Agenten als Datenbankobjekte mit unveränderlichen Versionen, Laufzeit im Worker über die Claude API | Nachvollziehbarkeit, keine Selbständerung | Neue Version nur per Migration |
| D-06 | 10.12.2026 | Autonomie: strengste passende Regel gewinnt; Standard Stufe 2; harte Obergrenzen im Code | Masterauftrag §9 und Sicherheitsvorgaben | Erhöhung ist Inhaberentscheidung |
| D-07 | 10.12.2026 | Qualitätsprüfung deterministisch (Garantiewörter, Geheimnisse, Selbstprüfung) plus genau eine automatische Nachbesserung | Kosten begrenzen, Endlosschleifen verhindern | Danach immer menschliche Freigabe |
| D-08 | 10.12.2026 | Event-Vertrag v1.0 mit dem Kaufmännischen OS: Outbox/Inbox, HMAC, Pull per Cursor, Aggregatversion | Lose Kopplung, Wiederholbarkeit | Vom KOS-Thread 1:1 übernommen |
| D-09 | 10.12.2026 | Testadapter statt Attrappe: echte Events mit `testData=true`, wirkt nur auf Testvorgänge | Durchgängiger Test ohne Kaufmännisches OS, keine Vermischung mit Echtdaten | Kennzahlen schließen Testdaten standardmäßig aus |
| D-10 | 10.12.2026 | Umsatz, Auftragsvolumen und Deckungsbeitrag nur aus dem Kaufmännischen OS; Deckungsbeitrag nur bei vollständigen Auftragskosten | Keine erfundenen Zahlen (§17) | „Daten fehlen“ bis Live-Anbindung |
| D-11 | 10.12.2026 | Medien-Upload direkt vom Browser in den privaten Bucket (Pfad beginnt mit Firmen-ID, Storage-RLS), danach Registrierung | Vercel-Grenze 4,5 MB je Anfrage; 50 MB Dateien möglich | Signierte Links 10 Minuten |
| D-12 | 10.12.2026 | Zugangsdaten werden genau einmal angezeigt (serverseitig gelöscht beim Abruf), gespeichert nur im Vault bzw. als Hash | Keine Geheimnisse in URL, Logs oder Repo | Verlorene Zugangsdaten → neue Verbindung |
| D-13 | 10.12.2026 | Kontextauswahl über Volltextsuche (deutsch) je Kategorie statt Vektorsuche (ADR-007) | Ausreichend für Pilotmengen, keine Zusatzkosten | Vektoren später möglich |
| D-14 | 10.12.2026 | Kaufmännisches OS als eigene App im selben Repository (`kos/`), gleiche Datenbank mit Präfix `kos_` | Abstimmung mit KOS-Thread | `tsconfig` schließt `kos/` aus; vor jedem Push abgleichen |
