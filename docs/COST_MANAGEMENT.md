# Kostenmanagement

## Grundsätze
- Kein KI-Auftrag ohne aktives Budget (Kategorie `ai` oder `total`, firmen- oder kampagnenbezogen).
- Vor Ausführung wird die geschätzte Summe reserviert; bei harter Grenze wird abgelehnt, wenn gebucht + reserviert + Schätzung das Limit übersteigt.
- Nach Ausführung werden tatsächliche Kosten aus den Token-Zahlen gebucht (Claude Opus 5.5: 4 USD / 20 USD je Mio. Token, Umrechnung 0,95 EUR/USD) und die Reservierung freigegeben.
- Jeder Agent hat ein Kostenlimit je Auftrag (0,40–0,60 €); der Auftrag zeigt Ist-Kosten und Limit.
- Das Gesamtbudget wird nie automatisch erhöht. Im autonomen Budgetmodus darf das System nur innerhalb freigegebener Budgets umschichten; im beratenden Modus macht es nur Vorschläge.

## Kategorien
Gesamt, KI, Werbung, Druck, Verteilung, Medien, Produktion, Software, Personal, Sonstiges. Kostenarten: geschätzt, angefallen, bestätigt (Rechnung), Gegenbuchung. Belegnummer verhindert Doppelbuchung.

## Laufende Plattformkosten (Stand 10.12.2026)
| Posten | Plan | Kosten |
|---|---|---|
| Supabase | Free | 0 € |
| Vercel | Hobby | 0 € |
| GitHub | Free | 0 € |
| Claude API | nutzungsabhängig | erst nach Hinterlegung des Schlüssels; Ausgabenlimit in der Anthropic-Konsole empfohlen |

Kostenpflichtige Upgrades (Supabase Pro für PITR/ohne Pause, Vercel Pro für kommerzielle Nutzung, eigene Domain) brauchen Joels Zustimmung.

## Sichtbarkeit
Controlling zeigt Kosten je Kategorie, Kampagne und Zeitraum, Kosten pro Lead und pro Kunde; Berichte melden Budgets ab 80 % Auslastung als kritisch.
