# Persistente Agenten- und Workflowruntime

## Fachlicher Zustand

Runtimejob und Entwicklungsaufgabe sind getrennte Objekte. Ein Job hält Ziel, Firmen- und Organisations-ID, Auftraggeber, Priorität, Inputs/Outputs, Policyversion, Kostenlimits, Skill-/Agentenversion, Abhängigkeiten, Historie und Ergebnisbelege.

```mermaid
stateDiagram-v2
  [*] --> draft
  draft --> awaiting_approval
  draft --> queued: Richtlinie erlaubt
  awaiting_approval --> queued: gültig genehmigt
  queued --> running: Lease erworben
  running --> quality_review: Ergebnis gespeichert
  quality_review --> completed: geprüft
  quality_review --> rework_required: Mängel
  rework_required --> queued: neue begrenzte Iteration
  running --> blocked: Zugang oder Ausgang unklar
  blocked --> queued: Ursache geklärt
  queued --> paused
  running --> paused: am Checkpoint
  paused --> queued: neu autorisiert
  running --> failed: Retries verbraucht
  failed --> queued: expliziter neuer Versuch
  draft --> canceled
  awaiting_approval --> canceled
  queued --> canceled
  running --> cancel_requested
  cancel_requested --> canceled: externe Wirkung abgeglichen
  completed --> [*]
```

UI zeigt zusätzlich den Unterstatus awaiting_provider, awaiting_human oder unknown_outcome; das ist kein Erfolg. Jeder Übergang braucht expected_state und row_version als Compare-and-Swap. Historische Übergänge bleiben unverändert. Abbruch verhindert neue Calls, garantiert aber keine Rücknahme bereits akzeptierter Provideraktionen. Pause wird an sicheren Checkpoints wirksam; Rückmeldung unterscheidet angefordert und wirksam.

## Ausführungsalgorithmus als Spezifikation

1. Fachauftrag, erste Steps und job.created-Outboxereignis atomar speichern. Nur vom Server validierte Org-/Company-Zuordnung.
2. Dispatcher überträgt Outbox-ID in die geloggte Queue. Doppelte Dispatches sind erlaubt; der Job-Step hat einen einmaligen logischen Schlüssel.
3. Worker claimt einen fälligen Step, erhält monotonen fencing_token und 90-s-Lease. Er erneuert alle 20 s; bei Verlust keine neuen Writes oder Calls. Zeitwerte sind Startkonfiguration, nach Spike anpassen.
4. Policy erneut prüfen: Mitgliedschaft, Feature, Firmenzugriff, Zielintegration, Inhalt, Autonomie, gültige Freigabe, Consent, Sperren, Budget. Diese Prüfung erfolgt vor jeder externen Aktion, nicht allein beim Planstart.
5. Deterministische Schritte direkt ausführen. KI-Schritte erhalten begrenzten ContextSnapshot, gepinnte Role/Skill/Modelversion und JSON-Ausgabeschema.
6. Vor kostenpflichtigem Call in einer Transaktion alle passenden Budgetzeilen in kanonischer Reihenfolge sperren und reservieren. Gibt es keine konservative Kostenobergrenze, kostenpflichtigen Call blockieren.
7. action_intent mit stabiler operations-ID speichern, dann Provider außerhalb der DB-Transaktion aufrufen. Ergebnis, Provider-ID und Nutzung atomar mit Stepstatus und Outbox abschließen.
8. Checkpoint speichern, Queue-Nachricht erst nach dauerhaftem Ergebnis archivieren. Fehler werden typisiert; Versuch/Backoff bleibt dauerhaft gespeichert. Ein Supervisor findet abgelaufene Leases und fällige Schritte unabhängig vom Browser.

Keine DB-Transaktion bleibt während eines Modell- oder Netzwerkaufrufs geöffnet. Größere Arbeitsabläufe in kleine rekonstruierbare Schritte teilen; wartende Medienjobs belegen keinen dauerhaft aktiven Thread. Erneute Pollingaufträge nach Zeitplan statt blockierender Stunden-Requests.

## Einmalige fachliche Aktionen

Ein action_intent hat company, provider, target_account, operation, payload_digest, logical_operation_id und approval_id. UNIQUE(company_id, logical_operation_id) verhindert doppelte logische Aktionen. Der Schlüssel bleibt über Retries gleich; eine echte neue Variante erhält eine neue ID. Provider-Idempotenz verwenden, sofern **für diesen Endpoint** bestätigt.

| Situation | Verhalten |
| --- | --- |
| Netzwerkfehler vor nachweislichem Senden | Begrenzter Retry mit gleichem Schlüssel |
| Timeout nach möglicher Annahme | unknown_outcome; Providerstatus/ID/Korrelation abgleichen; keine neue Veröffentlichung |
| Provider hat keinen Idempotenz-/Lookupmechanismus | Human-Reconciliation mit Beleg; absichtlich keine Exactly-once-Garantie |
| Duplicate Webhook | Inbox-UNIQUE greift; mit 2xx bestätigen, kein erneuter Effekt |
| Out-of-order Outcome | Aggregateversion prüfen; ältere Version archivieren, nicht überschreiben |
| Worker nach erfolgreicher Providerantwort abgestürzt | Intent wiederfinden und abgleichen; Ergebnis vor erneutem Call suchen |
| User ändert Asset nach Freigabe | Digest anders; neue Freigabe nötig |

## Retry- und Fehlerklassen

429/Retry-After und kurzzeitige 5xx: höchstens drei Versuche, exponentieller Backoff plus Jitter und Deadline. Auth-/Scopefehler: blocked, Verbindung reparieren. Schema-/Policy-/Consentfehler: kein Retry. Validierungsfehler aus KI: eine Reparaturrunde im selben Budget, danach Review. Provider-Inhaltsablehnung: anzeigen, nicht mit anderen Accounts umgehen. Leere/abgebrochene Modellantwort: kein erfolgreiches Artefakt.

Pro Pilotjob höchstens 12 Steps, 6 Modellcalls, eine Korrekturschleife; ein Owner kann nach Kostenprognose eine neue Jobversion genehmigen. Globale/tenantbezogene Kill Switches sind deterministisch. Wiederkehrende Scout-/Optimierungsjobs maximal einmal pro freigegebenem Intervall, keine rekursive Selbstbeauftragung.

## Budgetledger

Budgetkategorien advertising, ai, software, production, personnel, other. Buchungswährung pro Budget fix; Provideroriginalwährung und verwendeter FX-Kurs separat aufzeichnen. USD/EUR niemals addieren. Vergleich nur nach dokumentierter Umrechnung; unsicheren FX durch konservativen Puffer absichern.

available = limit - settled - active_reservations. Parentbudget, Firma, Kampagne, Team und Auftrag prüfen, sofern jeweils vorhanden. Jeder Call erzeugt eine Reservierung, die allen geltenden Budgets zugeordnet ist. Echte Kostenevents werden einmal angelegt und über Zuordnungen verteilt, nicht mehrfach in den Gesamtkosten addiert. Geld als bigint in Microeinheiten, nicht JavaScript-Float.

Abschluss: tatsächlichen Verbrauch aus Providerbeleg abrechnen, Differenz freigeben. Unbekannter Verbrauch bleibt bis zur Abstimmung reserviert. Über dem erwarteten Maximum entstehende Providerkosten werden trotzdem wahrheitsgetreu gebucht und lösen Ausgabenstopp aus. Kein Anwendungslimit garantiert physikalisch den exakten Rechnungsdeckel eines externen Werbesystems; dort auch native Limits und Stopps konfigurieren, laufende Ausgabenlatenz berücksichtigen.

## Autonomie und Delegation

Keine Abteilung darf sich selbst Rechte vergeben. Effektive Regeln sind die Schnittmenge aller anwendbaren Grenzen. Höhere Autonomiestufe hebt kein Verbot auf. Modell erzeugt einen Planvorschlag, der Dispatcher validiert Rollen, Tools und Anzahl; keine freie dynamische Codeschleife. Neue Tools/Skills werden Kandidaten und nach Tests versioniert aktiviert.

## Organisationsweite Deckel

Wenn konfiguriert, stehen zusätzliche Organisationslimits in organization_budget_limits. organization_reservation_allocations und organization_cost_allocations referenzieren dieselben Firmenreservierungen/-kosten. Org-Limitzeile zuerst, danach Firmenbudgetzeilen nach stabiler ID-Reihenfolge sperren; alle Checks/Reservierungen im selben Commit. Das ist eine eigene übergreifende Obergrenze und kein firmenfremder parent_budget_id-Fremdschlüssel. Dashboard-Gesamtkosten summieren weiterhin nur cost_events. Orgadmins erhalten über Limitverwaltung keine Kontakt-/Assetleserechte anderer Firmen.
