# Masterkonzept

Zielbild (Masterarbeitsauftrag v1.0, 10.12.2026): Ein KI-gestütztes Marketing- und Vertriebsbetriebssystem, in dem eine KI-Marketingorganisation (CMSO plus Fachabteilungen) Strategie, Inhalte, Kanäle, Leads und Controlling für mehrere Firmen bearbeitet – mit klaren Rechten, Freigaben, Budgets und nachvollziehbaren Daten. Das ursprüngliche Konzept aus dem Entwicklungspaket V1 steht ausführlich in `docs/spec/MASTER_CONCEPT.md`.

## Leitprinzipien und Umsetzung
| Prinzip | Umsetzung im System |
|---|---|
| Mensch entscheidet über Außenwirkung | Autonomiestufen 1–4, harte Obergrenzen (Außenwirkung ≤ 2, kritisch ≤ 1), Freigaben hash-gebunden an Version und Ziel |
| Daten statt Behauptungen | Kennzahlen mit Formel; fehlende Daten werden als „Daten fehlen“ angezeigt; Umsatz nur aus dem Kaufmännischen OS |
| Herkunft jedes Fakts | Gedächtniseinträge mit Status bestätigt / menschliche Eingabe / KI-Annahme / externe Recherche, versioniert |
| Kosten unter Kontrolle | Budget vor jedem KI-Auftrag reserviert, harte Grenze, Kostenlimit je Agent, Kosten je Auftrag sichtbar |
| Mandantentrennung | Firma als Pflichtschlüssel in jeder Tabelle, RLS, zusammengesetzte Fremdschlüssel, Isolationstests |
| Keine autonome Kundenkommunikation | Versand und Auto-Follow-up per DB gesperrt; CRM ohne Massenversand |
| Austauschbare Anbieter | Modell- und Produktionsanbieter hinter Schnittstellen (Worker, Integrationskatalog) |
| SaaS-fähig | Organisation → Firmen → Mitgliedschaften/Rollen; keine Abrechnung implementiert |

## Bausteine
Command Center · KI-Kommandozentrale · Unternehmen (Gedächtnis) · Strategie · Kampagnen · Marketingkanäle/Channel Builder · Content Studio · Medienbibliothek · Vertrieb und CRM · KI-Abteilungen · Aufgaben und Automatisierungen · Freigaben · Controlling · Berichte · Integrationen · Einstellungen/Autonomie · Audit.

## Abgrenzung zum Kaufmännischen OS
Angebote, Aufträge, Rechnungen, Zahlungen und Auftragskosten führt ausschließlich das Kaufmännische OS. Das Marketing & Sales OS fordert Angebote an (`quote.requested`) und übernimmt Ergebnisse als Referenzen für Pipeline und Controlling (Event-Vertrag v1.0).
