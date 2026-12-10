# Abdeckung Entscheidungsregister KOS-001 bis KOS-032 (Stand MVP, 10.12.2026)

Legende: ✅ im MVP umgesetzt · 🟡 Grundlage gelegt, Ausbau folgt · ⏳ spätere Ausbaustufe

| Nr. | Thema | Stand | Umsetzung im MVP |
|---|---|---|---|
| 001 | Systemumfang KI-Unternehmens-OS | 🟡 | Modularer Kern mit Prozess Kalkulation bis Zahlung; KI-Agenten folgen |
| 002 | Drei Pilotfirmen parallel, verkaufbares Produkt | ✅ | Gemeinsamer Kern, Mandanten Wolf Mietservice, Wolf Reinigungsservice, G&W Digital (+ Wolf Smart Energy sichtbar) |
| 003 | KI-Einrichtung per Websiteanalyse | ⏳ | Manuelle Einrichtung (Firmendaten, Steuersätze, Module) |
| 004 | Selbst erweiterbares KI-System | ⏳ | Erweiterungsfelder `custom` vorbereitet |
| 005 | Dynamisches Organisationsmodell | 🟡 | Organisation → Firmen → Mitgliedschaften/Rollen; Standorte/Teams folgen |
| 006 | Berechtigungen mit menschlicher Letztkontrolle | ✅ | Rollen/Rechte, Owner-Übersteuerung mit Begründung, letzter Inhaber geschützt, KI kann keine Rechte erweitern |
| 007 | Standard-Stammdatenkern, erweiterbar | ✅ | Kunden, Leistungen/Artikel, Preise, Steuersätze, Nummernkreise; `custom`-Felder |
| 008 | Integration und Migration | 🟡 | API und Ereignisse; CSV-Import/Fremdsysteme folgen |
| 009 | Kalkulation | ✅ | Deterministische Zuschlagskalkulation (Einzelkosten, GK, Wagnis, Gewinn), Mindestpreise, manuelle Preise, Annahmen/Quellen |
| 010 | Angebotsmanagement | ✅ | Angebot aus Kalkulation oder frei, Versionen, PDF, dokumentierte Annahme, Übergabe an Auftrag |
| 011 | Risikobasiertes Freigabemanagement | ✅ | Immer Human Approval; Risikohinweise (Rabatt, unter Selbstkosten/Mindestpreis); Vier-Augen optional; Autonomie technisch gesperrt |
| 012 | Vertragslebenszyklus | ⏳ | Wiederkehrende Abrechnung folgt |
| 013 | Auftragsmanagement | ✅ | Auftrag aus Angebot oder direkt, Planung, Status, Positionen |
| 014 | Ressourcen und Kapazität | ⏳ | Felder Zeitraum/Verantwortlich; Kapazitätsplanung folgt |
| 015 | Beschaffung und Bestand | ⏳ | – |
| 016 | Leistungsnachweis und Qualität | ✅ | Nachweise mit Stunden/Checkliste, Abnahme durch berechtigte Person, Kundenabnahme, Nachbesserung; Abschluss nur mit Nachweis |
| 017 | Rechnungsmanagement | ✅ | Schluss-, Abschlags-, freie und Stornorechnung; Pflichtangaben-Prüfung; lückenlose Nummer; unveränderlich nach Ausstellung; Doppelabrechnung gesperrt; PDF. E-Rechnung (XRechnung/ZUGFeRD) folgt |
| 018 | Forderungen und Mahnwesen | 🟡 | Offene Posten, Überfälligkeit, manuelle Zahlungserfassung; Bankabgleich und Mahnläufe folgen |
| 019 | Ausgehende Zahlungen | ⏳ | – |
| 020 | Buchhaltung | ⏳ | Führendes System je Mandant noch festzulegen |
| 021 | Dokumenten-/Belegmanagement | 🟡 | PDF on demand, festgeschriebene Aussteller-/Kundendaten; DMS/Archiv folgt |
| 022 | Pflichten und Abschluss | ⏳ | – |
| 023 | Kostenrechnung und Rentabilität | 🟡 | Einzelkosten/Deckungsbeitrag je Beleg, Kosten-Ereignis bei Auftragsabschluss |
| 024 | Finanzplanung und Liquidität | ⏳ | – |
| 025 | Managementcontrolling (wöchentlich, 80/20) | 🟡 | Cockpit mit Ist-Werten; Wochenanalyse folgt |
| 026 | Multi-Agenten-System | ⏳ | – |
| 027 | Workflow-Engine | 🟡 | Deterministische Statusmaschine in der DB, Ereignis-Outbox, Idempotenz |
| 028 | Wissensmanagement | ⏳ | – |
| 029 | Digitaler Arbeitsplatz | ✅ | Standardoberfläche, Freigabecenter, Firmenwechsel, rollenabhängige Aktionen, responsiv, ohne KI bedienbar |
| 030 | Integrationsökosystem | ✅ | Eigenständige App, Event-Vertrag v1.0 mit Marketing OS (Webhook + Pull), API-Schlüssel je Firma |
| 031 | Hybrides SaaS-Modell | 🟡 | Mandantenfähiger Kern, Branchenmodule je Firma; Tarife offen |
| 032 | Modulare Entwicklung | ✅ | Vollständiges Prozess-Inkrement, automatisierte DB- und Browser-Tests, versionierte Doku |
