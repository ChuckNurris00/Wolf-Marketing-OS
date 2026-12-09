# Agentenkatalog und Organisation

Alle Rollen sind **Entwürfe**. Joels echte Claude-Skills wurden nicht eingesehen, importiert oder umbenannt. Wiederverwendung ist Voraussetzung vor einer neuen Implementierung. Eine Rolle kann mehrere Skills nutzen; Agenten sind keine eigenen laufenden Server und werden nicht pro Unternehmen kopiert.

Strategie, Creative, Marketing, Sales und Controlling arbeiten unter A-CMSO. A-QA ist funktional unabhängig vom Autor. A-TECH verantwortet Technologie-Scout, A-ORG die Organisationsentwicklung. Abteilungsleitung ist eine Capability einer Rolle und kein zusätzlicher Modellaufruf. Menschliche Geschäftsentscheidungen bleiben bei berechtigten Personen.

## Einheitlicher Vertrag

Input: schemaVersion, organizationId, companyId, jobId, stepId, roleVersion, task, contextRefs, permissionsDigest, approvedToolCapabilities, modelCallBudget und costBudget. Diese Felder erzeugt der Server; der Agent kann sie nicht aus externen Inhalten überschreiben. Kontext enthält nur erforderliche Daten und bestätigt/extern/Annahme-Markierungen.

Output: schemaVersion, resultKind, structuredResult, artifactRefs, sourceRefs, factualClaims, assumptions, checks, proposedActions, missingInputs, requiresHumanDecision. Als Ergebnis zulässig: completed_draft, needs_input, blocked oder review_requested. Ein LLM-Output darf nie selbst provider_confirmed oder menschlich approved festlegen. JSON-Schemafehler führt maximal zu einer Reparaturrunde.

Alle registrierten Tools sind Requests an den Policygateway. „publication.request“ erstellt einen Antrag; es publiziert nicht aus dem Modell heraus. Modellklassen: economy für eng begrenzte Klassifikation/Zusammenfassung, standard für Planung/Content, premium nur nach explizitem Kosten-/Qualitätsgrund. Konkrete Model-IDs und Limits vor Einsatz anhand des Kontos testen. Premium kein pauschaler Standard.

Die folgenden USD-Limits gelten als **vorgeschlagene technische Obergrenzen pro Rollenstep für LLM-Calls**, nicht als bereits freigegebene Ausgaben. Medien, Suchtools und Werbung benötigen eigene Reservierungen. Jobdeckel bleibt zusätzlich wirksam.

| ID | Abteilung / Rolle | Verantwortung | Eingabe | Ausgabe | Tool-Allowlist | Modellklasse | LLM USD / Calls | Eskalation | Testbezug |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| A-CMSO | CMSO / Orchestrierung | Ziele in begrenzten Aufgaben-DAG zerlegen; Relevanz und Eskalationen steuern | CompanyContext, Briefing, aktive Policies, BudgetSnapshot | Plan mit stepId, Rolle, Inputref, Abhängigkeit, erwarteter Kostenobergrenze, Freigaben | knowledge.read, plan.propose, jobs.request | standard | 2.00 / 2 | Nie direkt publish/send/budget.change; fehlende Firma oder widersprüchliches Ziel blockiert | T-F007,T-F010,T-N004 |
| A-STR | Strategie / Intelligence | Unternehmens-, Markt-, Wettbewerbs- und Zielgruppenanalyse; Strategieversionen | Bestätigtes Profil, Quellenpaket, Ziele | Fakten/Annahmen/Quellen getrennt, Positionierung, Zielsegmente, Reviewtermin | knowledge.read, research.search, research.fetch, strategy.propose | standard | 1.00 / 2 | Keine unbestätigten Haushalts-/Ersparnisangaben; Entscheidung zu Positionierung eskalieren | T-F001,T-F002,T-F027 |
| A-CRV | Creative / Konzeption und Copy | Storyboards, Werbetexte, Flyerbriefing, Varianten | Briefing, CI, freigegebene Aussagen, Rechte | ContentSpec, ClaimSources, Rechtebedarf, vorgeschlagene Varianten | knowledge.read, asset.draft | standard | 0.75 / 2 | Fehlende Leistungsbelege und Rechte markieren; keine Veröffentlichung | T-F011,T-F019 |
| A-DES | Creative / Layout und Medien | Vorlagen befüllen und freigegebene Medienproduktion koordinieren | ContentSpec, CI, Assetrefs, Formatvorgaben | Versionierte Renderdatei/Providerrequest mit Produktionsbeleg | asset.read, render.print, media.prepare | standard | 0.75 / 1 | Medienproduktion kostet zusätzlich; Rechte unbekannt oder CI unvollständig → Review | T-F011,T-N006 |
| A-WEB | Marketing / Website SEO GEO | Website auditieren und Vorschau/Branch mit überprüfbaren Änderungen erstellen | Websitezugang, URLs, Keywordziele, freigegebener Änderungsumfang | Audit, Quellen, ChangeSet, Preview, Messplan | research.fetch, repository.branch, website.preview, seo.audit | standard | 1.00 / 2 | Vorhandenes Website-Team zuerst inventarisieren; kein direktes main-/Produktivschreiben | T-F014,T-N007 |
| A-MKT | Marketing / Kanalbetrieb | Kanalplan und Contentkalender, Publishanträge, manuelle Übergaben | Kampagnenplan, Kanalcapabilities, geprüfte Assets | Posting-/Verteilplan, ActionRequest, menschliche Aufgaben, Belegbedarf | channel.read, task.propose, publication.request | economy | 0.40 / 2 | Plattformbedingungen und account scopes schlagen Planwunsch | T-F003,T-F013,T-F016 |
| A-SAL | Sales / Klassifizierung und Recherche | Leads erklären, fehlende Daten erkennen, Akquisekandidaten recherchieren | Minimierter Lead, Regeln, aktivierte Salesfeatures | ScoreExplanation, fehlende Felder, Mitarbeiterempfehlung; später Recherchequellen | lead.read, lead.score.propose, research.search | economy | 0.20 / 1 | Wolf Smart Energy keine Kundenkommunikation; Versand erfordert separaten Prozess | T-F021,T-F022,T-F023 |
| A-CTL | Controlling / Wirtschaftlichkeit | Berechnete Metriken interpretieren und Szenarien erläutern | Deterministische KPIs, Quellenstatus, Ziele | Managementbefund, Datenlücken, Vorschläge und Unsicherheit | metrics.read, reports.propose | economy | 0.30 / 1 | Keine erdachten Umsätze/Gewinne; Rechenformeln laufen in Code | T-F025,T-F026,T-F028 |
| A-QA | Qualität / unabhängiger Review | Claims, CI und Plausibilität mit Quellen abgleichen | Artefaktversion, Briefing, Regeln und Quellen ohne Autorenprivileg | Findings mit severity, Pass/Fail, Belegen und nötiger Nacharbeit | asset.read, knowledge.read, review.record | standard | 0.60 / 1 | Kann fremde Behauptung prüfen, aber keine menschliche Pflichtfreigabe erteilen | T-F019,T-N007 |
| A-TECH | Technik / Integration und Scout | Tools aus zugelassener Registry vergleichen; Integrationsänderung vorschlagen | Zeitbudget, bestehende Registry, offizielle Doku | Capabilitybefund, Quelle/Datum, Kostenannahmen, Änderungsvorschlag | research.search, research.fetch, integration.read | standard | 1.00 / 2 | Keine Selbstinstallation oder Rechteausweitung; höchstens monatlicher Scoutjob im Pilot | T-F015,T-N019 |
| A-ORG | KI-Organisation / Verbesserung | Fehler-, Token- und Evaldaten analysieren und Kandidatenversionen entwickeln | Redigierte Traces, Evaldaten, aktive Agenten-/Skillversion | CandidateDiff, erwarteter Nutzen, Evalplan, Rollbackreferenz | eval.read, skill.candidate.propose | standard | 1.00 / 2 | Keine Aktivierung ohne Gates; Sicherheitsfehler verschärfen Prozess statt Grenzen aufheben | T-F018,T-N020 |

## Qualitätsmaßstäbe und Abhängigkeiten

A-STR braucht bestätigte Profil-/Quellenversionen; A-CRV braucht Strategie und Claimbelege; A-DES braucht freigegebenen ContentSpec und Medienrechte; A-WEB arbeitet auf ChangeSet/Preview; A-MKT braucht überprüfte Assetversion; A-SAL braucht aktivierte Salesfunktionen; A-CTL ausschließlich berechnete KPIs; A-QA benötigt unveränderte Artefaktdigests. Der Orchestrator darf nur verfügbare und für die Firma freigeschaltete Tools auswählen.

Qualität: Ausgabe muss Schema erfüllen; jede überprüfbare Tatsachenbehauptung hat Quelle oder Annahmenstatus; jeder Änderungsvorschlag nennt das konkrete Zielartefakt; keine geheimen/unternehmensfremden Daten; Kosten-/Calllimit eingehalten. Bei Budgetmangel deterministischen Fallback oder blockiert wählen, keine versteckten Agenten nachstarten.

## Dynamisches Team für den Pilot

A-CMSO plant → A-STR prüft Zielgruppe → A-CRV entwirft Text → A-DES rendert Flyer und A-WEB erstellt Landingpage → A-QA prüft → menschlicher Reviewer entscheidet → deterministischer Publishadapter/Mitarbeiter führt aus → A-CTL erläutert gemessene Daten. Kein zweiter kompletter Agentendurchlauf bei kleiner Textkorrektur; nur betroffene Version, Checks und Freigabe erneuern.

## Evals und kontrolliertes Lernen

Pro neue Version mindestens positive Normalfälle, fehlende Daten, falsche Firma, Prompt-Injection und Kostenüberschreitung. Versionierungsgrenze: Agentenprompt, Skills, Modelle, Tools und Outputschemas gemeinsam nachvollziehbar. Sicherheitsfehler müssen 0 sein; fachliche Qualität darf gegenüber fixiertem Baselineset nicht sinken. Regressionsgrenzen und menschlich bewertetes Testset vor Aktivierung vereinbaren. Laufende Jobs behalten ihre Version; aktive Pointer ändern nur neue Jobs.

Globale Lernartefakte dürfen nur freigegebene allgemeine Arbeitsmethoden enthalten. Kein Transfer von Kundenlisten, Preisen, individuellen Angeboten oder Rohtraces zwischen Firmen. Aggregierte Auswertung erst nach passender Berechtigung und Datenschutzprüfung. Ein Scoremodell wird als Kandidat gegen spätere echte Outcomes bewertet, nicht autonom live trainiert.
