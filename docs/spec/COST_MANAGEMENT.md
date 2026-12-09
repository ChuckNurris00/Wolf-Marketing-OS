# Kostenplanung und Wirtschaftlichkeit

Stand 09.12.2026. **Planung, keine bereits entstandenen Kosten und keine Freigabe zur Buchung.** USD und EUR werden nicht addiert. Preise netto, Steuern, Wechselkurse und Zahlungsgebühren gegebenenfalls zusätzlich. Bestehende Abos sind keine kostenlosen API-Kontingente. Alle tatsächlichen Kontotarife vor Provisionierung erneut verifizieren.

## Verifizierte Preisanker und ungesicherte Positionen

| Posten | Verifizierter Anker / Quelle | Verwendung im Modell |
| --- | --- | --- |
| Claude | Haiku 4.5: 1/5 USD; Sonnet 4.6: 3/15 USD; Opus 4.6: 5/25 USD pro Mio Input-/Outputtokens, S01 | Bewusst konservativer Referenzmix, nicht Behauptung der neuesten Modelle; Konto-/Lifecycleprüfung vor Pinning |
| Vercel | Pro öffentlich ab 20 USD/Monat, S05 | 20 USD Einstieg; höhere Beträge sind Kapazitäts-/Seatannahmen |
| Supabase | Pro ab 25 USD, zusätzlicher Computeprojekt-Einstieg ab 10 USD, S08 | Ein Produktionprojekt plus isoliertes Staging; größere Tarife als Planreserve |
| Worker | Render kleine Computeuntergrenze öffentlich 7 USD, S11 | 7–14 USD Einstieg; Print-/Videorendering kann größere Instanz benötigen |
| Higgsfield | API-Billing vom Pro-Abo getrennt, variable Modellpreise, S16–S18 | **0,10 USD/Bild und 0,50 USD/Videosekunde sind reine Planansätze**, keine bestätigten Higgsfield-Tarife |
| Make | Credits je Aktion, S30 | M1 optional 0; spätere Werte sind unverifizierte Budgetansätze |
| Suche, Monitoring, Backup, Egress | Kein konkreter Tarif für jede Stufe ausgewählt | Explizite Planreserven; vor Aktivierung Anbieter/Volumen festlegen |

Die drei Claude-Referenzpreise sind auf der abgerufenen Preisliste aufgeführt. Neuere Modelle sind ebenfalls gelistet; ein günstigerer Nachfolger darf erst nach Verfügbarkeits- und Qualitätstest im Modellrouting berücksichtigt werden. Diese Kalkulation nimmt keine Cache- oder Batchrabatte vorweg.

## Verbrauchsannahmen und Formeln

Ein Call umfasst im Mittel **4.000 abrechenbare Inputtokens und 700 Outputtokens**, inklusive nötiger Toolschemas/Instruktionen; bei mehreren Toolrunden zählt jeder zusätzliche Modellcall. Mix 70 % Economy, 25 % Standard, 5 % Premium ergibt 1,70 USD Input und 8,50 USD Output pro Mio Tokens.

Kosten/Call = (4.000 × 1,70 + 700 × 8,50) / 1.000.000 = **0,01275 USD**. Tatsächlicher Verbrauch, Kontextgröße und zusätzliche Providerfeatures können deutlich abweichen. 1.000 Calls sind z.B. 200 Jobs mit je fünf Calls; ein Job ist nicht mit einem Call gleichzusetzen.

Monatliche KI-Kosten = Unternehmen × Calls/Unternehmen × Kosten/Call. Medien = Bilder × Bildansatz + Videosekunden × Sekundenansatz; Wiederholungen und Varianten zählen jeweils zusätzlich. Infrastruktur und Toolreserven addieren, dann 20 % Planpuffer. Der Puffer ist kein Mechanismus gegen unkontrollierten Verbrauch.

## Szenarien

Externe Kundenszenarien schließen die vier internen Pilotfirmen ausdrücklich mit ein. Im internen Test ist nur ein künstlicher Firmenkontext aktiv. Images/Video beziehen sich auf spätere Mediennutzung; im ersten Printpilot kann Videobudget 0 bleiben.

| Szenario | Firmen | Calls/Firma/Monat | LLM USD | Bild USD | Video USD | Infra/Tools USD | Basis USD | mit 20 % USD |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Interner Test | 1 | 200 | 2.55 | 0.20 | 0.00 | 65 | 67.75 | 81.30 |
| Vier Pilotunternehmen | 4 | 1000 | 51.00 | 8.00 | 40.00 | 84 | 183.00 | 219.60 |
| 10 externe Kunden + 4 Piloten | 14 | 1000 | 178.50 | 28.00 | 140.00 | 253 | 599.50 | 719.40 |
| 100 externe Kunden + 4 Piloten | 104 | 1500 | 1989.00 | 208.00 | 1040.00 | 1335 | 4572.00 | 5486.40 |
| 1000 externe Kunden + 4 Piloten | 1004 | 2000 | 25602.00 | 2008.00 | 10040.00 | 6150 | 43800.00 | 52560.00 |

### Infrastrukturaufschlüsselung – eigene Planbeträge, USD/Monat

| Szenario | Web | DB prod | Staging | Worker | Monitoring | Storage/Backup/Egress | Make | Recherche |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Interner Test | 20 | 25 | 10 | 7 | 0 | 3 | 0 | 0 |
| Vier Pilotunternehmen | 20 | 25 | 10 | 14 | 0 | 5 | 0 | 10 |
| 10 externe Kunden + 4 Piloten | 40 | 75 | 10 | 28 | 20 | 20 | 30 | 30 |
| 100 externe Kunden + 4 Piloten | 200 | 400 | 25 | 160 | 100 | 150 | 150 | 150 |
| 1000 externe Kunden + 4 Piloten | 1000 | 2000 | 50 | 800 | 400 | 800 | 500 | 600 |

Bei 100/1000 Kunden sind diese Infrastrukturansätze **keine zugesicherten Anbieterpreise und keine Sizinggarantie**. Lastprofile, Datenmenge, Mediaegress, Buildminuten und Support-/Enterpriseanforderungen zuerst messen. Separate juristische Kundenorganisationen können innerhalb derselben technisch abgesicherten DB geführt werden; Complianceanforderungen können eigene Projekte erzwingen und Kosten erhöhen.

### Menschliche Betreuung separat, EUR

| Szenario | Stunden/Monat angenommen | Interner Ansatz EUR/h | Betreuung EUR/Monat |
| --- | --- | --- | --- |
| Interner Test | 4 | 30 | 120 |
| Vier Pilotunternehmen | 12 | 30 | 360 |
| 10 externe Kunden + 4 Piloten | 40 | 30 | 1200 |
| 100 externe Kunden + 4 Piloten | 300 | 30 | 9000 |
| 1000 externe Kunden + 4 Piloten | 2000 | 30 | 60000 |

Die 30 EUR/h sind ein frei gesetzter interner Planansatz, keine Marktrecherche zum Fachkräftestundensatz. Managed/Full Service verursacht zusätzliche Beratung, Kundenkommunikation, Prüfung und Betrieb. Verkaufspreise dürfen nicht allein aus API-Kosten abgeleitet werden. Werbung, Druck, Verteilung, Fahrten, Fotomaterial, Domains, bestehende Pro-Abos, Steuer-/Rechtsberatung und Erfolgsvergütung sind **nicht** in den technischen Monatssummen enthalten. Pro Kampagne separat kalkulieren.

## Einmalige Entwicklung

| Phase | Fokussierte Entwicklertage, Bandbreite | Opportunitätskosten bei rein angenommenen 240 EUR/Tag |
| --- | --- | --- |
| M0 | 2–5 | 480–1.200 EUR |
| M1 | 35–65 | 8.400–15.600 EUR |
| M2 | 25–50 | 6.000–12.000 EUR |
| M3 | 20–45 | 4.800–10.800 EUR |
| M4 | 20–50 | 4.800–12.000 EUR |

Summe 102–215 Tage und 24.480–51.600 EUR **Bewertung von Zeit**, kein externes Angebot und keine zu bezahlende Claude-Rechnung. Entwicklungs-APIverbrauch/Cloudtestbudget separat erfassen; vor dem ersten echten Call Limit festlegen. Juristische Beratung, Markenaufbau und externe Sicherheitstests benötigen Angebote und sind noch nicht beziffert.

## Sensitivität und Preismodell

Verdoppelte Tokenmengen verdoppeln den LLM-Anteil; zehnfach höhere Videosekunden verzehnfachen den Videoanteil. Premium ohne Routing kann den Mix deutlich verteuern. Unbegrenzte Korrekturschleifen sind nicht kalkulierbar. Wiederverwendete deterministische Ergebnisse und passende Modelle zuerst, Caching nur bei echtem wiederholtem Prefix und gemessenen Cachehits. Rabattannahmen nie auf alle Tokens anwenden.

Spätere Preisuntergrenze pro Kunde = zurechenbare Infrastruktur + Verbrauch + menschliche Betreuung + Vertrieb/Overhead + Risikopuffer + gewünschter Deckungsbeitrag. EUR/USD nach dokumentiertem Kurs umrechnen, erst dann vergleichen. Setup, Grundgebühr, Module, Verbrauch und Erfolgskomponente einzeln modellieren; Erfolgskomponente benötigt vertraglich bestätigte Attribution, Stornos, Zeitraum und Abgrenzung zur organischen Nachfrage. Noch keine verbindlichen Verkaufspreise festgelegt.

## Technische Kostenkontrolle

Ledger/Reservierungen gemäß RUNTIME.md, Ausgabenstopps pro Firma/Kampagne/Team/Job und eigene Werbe-/KI-/Medienbudgets. Kostenobergrenze vor Call; echte Tokens und Rechnungsnutzung nach Call. Providerusage täglich abgleichen, Abweichungen sichtbar markieren. Scoutjobs höchstens monatlich im Pilot, eigene Kostenobergrenze. Ein unterbrochener Job darf bereits verbrauchte API-Kosten nicht vergessen oder erneut als Schätzung buchen.

Tatsächlich in diesem Auftrag angelegte kostenpflichtige Ressourcen: **keine**. Kontorechnungen wurden nicht abgerufen; vorhandene Ausgaben sind unbekannt. Die Kalkulation steht zusätzlich in contracts/cost_scenarios.json und .csv.
