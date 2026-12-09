# Kennzahlen, Attribution und Datenqualität

Zeitraum, Zeitzone, Währung, Herkunft, Datenstand und Testdatenstatus gehören zu jeder Kennzahl. Keine Beobachtung = null/unbekannt. Beobachtete leere Menge in vollständig angebundener Quelle = 0. Nenner 0 oder unbekannt ergibt null, nicht Infinity oder vermeintlich 0 %.

| Kennzahl | Exakte Definition / Grenze |
| --- | --- |
| Reichweite | Eindeutige Personen laut Plattformdefinition; nicht ohne Personenabgleich plattformübergreifend aufsummieren |
| Impressionen/Klicks | Plattformmessung mit Zeitraum/Quelle; QR-Aufrufe separat, Bot-/Previewaufrufe gekennzeichnet |
| Formular-Conversion | Eindeutige gültige Leads / gemessene passende Landingpage-Sitzungen; ohne zulässige Sitzungsmessung nicht verfügbar |
| Qualified Lead Rate | In Kohorte qualifizierte Leads / gültige Leads derselben Kohorte |
| CPL | Zurechenbare Kampagnenkosten / gültige eindeutige Leads; Kostenumfang ausdrücklich zeigen |
| Neukunden-CAC | Definierte Akquise-/Vertriebskosten / bestätigte neue Kunden; bestehende Kunden gesondert |
| Abschlussquote | Gewonnene Chancen / abgeschlossene Chancen derselben definierten Kohorte; Reifeverzögerung zeigen |
| Auftragsvolumen | Bestätigter Nettoauftragswert aus order.won; noch kein realisierter Umsatz |
| Nettoumsatz | Aus führendem kaufmännischem System bestätigter realisierter Umsatz im Zeitraum; Rechnung/Zahlung nicht gleichsetzen |
| Zahlungseingang | Bestätigter Geldfluss nach Währung/Steuerbezug; Teilzahlungen und Erstattungen referenzieren |
| Deckungsbeitrag I | Bestätigter Nettoumsatz minus vollständige direkt zurechenbare variable Auftragskosten; Definition mit kaufmännischem Owner bestätigen |
| Marketingergebnis | Definierter zurechenbarer DB vor Marketing minus zurechenbare Marketing-/KI-/Produktionskosten; keine doppelt abgezogenen Kosten |
| ROAS | Zugeordneter bestätigter Umsatz / Ads Spend; kein Gewinnmaß |
| Marketing-ROI | (Zugeordneter DB vor Marketing − definierte Marketingkosten) / definierte Marketingkosten; unbekannter DB → null |
| Kundenwert | Tatsächlicher historischer DB je Kunde; Prognose separat mit Modell und Unsicherheitsband |
| Budgetauslastung | (gebucht + aktiv reserviert) / freigegebenes Limit; unbestätigte Providerkosten separat sichtbar |

## Attribution im Pilot

Kampagne → Kanal → Flyer-/Landingpagevariante → kurzer QR-Code → feste URL mit UTM und kampagnenspezifischem Formular. Kein personenbezogener Code und kein Fingerprinting. Linkzugriff belegt einen Aufruf, nicht automatisch eine einzigartige Person oder Leadqualität. Anfrage wird auch bei abgelehntem optionalem Analytics-Consent bearbeitet.

Zwei getrennte Readmodelle: **Primäre Leadherkunft** aus dem tatsächlichen Formular/Trackingcode; **Umsatzattribution** aus freigegebenem Outcome und versionierter Regel. Pilotregel: letzte nachweisbare Kampagnenquelle innerhalb 30 Tagen vor Lead, später mit Opportunity verknüpft. Diese 30 Tage sind ein Produktvorschlag, keine beobachtete Wahrheit. Keine belegte Quelle → unattributed. Selbstbericht „Flyer gesehen“ ist eigener Evidenztyp, nicht stillschweigend QR-Beweis.

Kampagnengewichte pro Outcome/Attributionsmodell summieren sich maximal auf 1. Mehrere Modelle werden niemals zusammen als Umsatz addiert. Plattform-ROAS und eigenes CRM-Attributionsmodell werden getrennt angezeigt. Keine vollständige Cross-Device-/Offlinezuordnung behaupten.

## Lernen und A/B-Test

Vor Start Hypothese, primäre Kennzahl, Variantenverteilung, Budget, Beobachtungsende und Abbruchregeln dokumentieren. QR-Varianten randomisiert oder räumlich/zeitlich klar dokumentiert verteilen; Gebietseffekte/Mehrfachkontakte als Störgrößen angeben. Bei geringer Stückzahl deskriptiver Vergleich, keine statistische Gewinnergarantie. Automatische Umschichtung erst M3 nach Daten-/Budgetgate. Scoringregeln anhand menschlich bestätigter gewonnener/verlorener Outcomes gegen Baseline prüfen; Training nicht über einzelne geringe Stichproben automatisieren.
