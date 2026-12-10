# Agenten-Register

Quelle der Wahrheit: Tabellen `agent_definitions` und `agent_versions` (Migration 0007). Aktive Versionen sind unveränderlich (Trigger); Änderungen nur als neue Version per Migration. Agenten erhalten nur den für den Auftrag ausgewählten Kontext (`app.select_context`), arbeiten innerhalb des Kostenlimits je Auftrag und können Rechte, Budgets oder Autonomie nicht selbst ändern.

| Abteilung | Code | Name | Zweck | Version | Ausgabe | Kostenlimit (EUR) | Menschliche Prüfung | Eskalation |
|---|---|---|---|---|---|---|---|---|
|controlling|controller|Marketing-Controller|Wertet Kosten, Leads, Abschlüsse aus; Prognosen klar als Szenario gekennzeichnet.|1.0.0|report|0.40|Qualitätsprüfer|Bei Unsicherheit, fehlenden Fakten oder externer Wirkung an Menschen eskalieren|
|creative|copywriter|Texter|Schreibt Werbetexte, Landingpage-, Flyer-, Social- und Anzeigentexte im Corporate Design.|1.0.0|content|0.60|ja|Bei Unsicherheit, fehlenden Fakten oder externer Wirkung an Menschen eskalieren|
|creative|creative_director|Creative Director|Entwickelt Konzepte, Storyboards und Briefings für Bild- und Videoproduktion; wählt Produktionswerkzeuge.|1.0.0|content|0.60|ja|Bei Unsicherheit, fehlenden Fakten oder externer Wirkung an Menschen eskalieren|
|leitung|cmso|Chief Marketing & Sales Officer|Zerlegt Ziele in Aufträge, priorisiert, koordiniert Abteilungen, bereitet Entscheidungen vor.|1.0.0|plan|0.40|Qualitätsprüfer|Bei Unsicherheit, fehlenden Fakten oder externer Wirkung an Menschen eskalieren|
|marketing|print_marketing|Printmarketing|Plant Flyer/Broschüren, Auflage, Verteilgebiete und legt Verteilaufgaben für Menschen an.|1.0.0|plan|0.40|Qualitätsprüfer|Bei Unsicherheit, fehlenden Fakten oder externer Wirkung an Menschen eskalieren|
|marketing|seo_geo|SEO- und GEO-Spezialist|Keyword-, Onpage-, Local-SEO- und GEO-Analysen; Optimierungsvorschläge ohne Rankinggarantien.|1.0.0|analysis|0.60|Qualitätsprüfer|Bei Unsicherheit, fehlenden Fakten oder externer Wirkung an Menschen eskalieren|
|marketing|social_media|Social-Media-Manager|Plant Redaktionskalender und Beiträge je Plattform; Veröffentlichung nur nach Freigabe.|1.0.0|content|0.50|ja|Bei Unsicherheit, fehlenden Fakten oder externer Wirkung an Menschen eskalieren|
|organisation|organisationsentwickler|KI-Organisationsentwicklung|Bewertet Agentenleistung, Fehler und Kosten; schlägt versionierte Verbesserungen vor.|1.0.0|report|0.50|Qualitätsprüfer|Bei Unsicherheit, fehlenden Fakten oder externer Wirkung an Menschen eskalieren|
|qualitaet|qualitaetspruefer|Qualitätsprüfer|Prüft Inhalte auf Fakten, Recht, Corporate Design und Plausibilität; unabhängig vom Ersteller.|1.0.0|review|0.30|Qualitätsprüfer|Bei Unsicherheit, fehlenden Fakten oder externer Wirkung an Menschen eskalieren|
|strategie|strategie_analyst|Unternehmens- und Marktanalyst|Analysiert Geschäftsmodell, Markt, Wettbewerb und Zielgruppen; trennt Fakten von Annahmen.|1.0.0|analysis|0.80|Qualitätsprüfer|Bei Unsicherheit, fehlenden Fakten oder externer Wirkung an Menschen eskalieren|
|strategie|strategie_planer|Marketing- und Kampagnenstratege|Entwickelt Positionierung, Marketing- und Kampagnenstrategien mit Zielen und Kennzahlen.|1.0.0|plan|0.80|ja|Bei Unsicherheit, fehlenden Fakten oder externer Wirkung an Menschen eskalieren|
|technologie|technologie_scout|Technologie-Scout|Bewertet neue Werkzeuge und Integrationen nach Nutzen, Kosten und Risiko; nur Empfehlungen.|1.0.0|report|0.50|Qualitätsprüfer|Bei Unsicherheit, fehlenden Fakten oder externer Wirkung an Menschen eskalieren|
|vertrieb|akquise_researcher|Kundenrecherche|Recherchiert und qualifiziert B2B-Zielunternehmen; keine Kontaktaufnahme ohne zulässigen Kanal.|1.0.0|analysis|0.60|ja|Bei Unsicherheit, fehlenden Fakten oder externer Wirkung an Menschen eskalieren|
|vertrieb|lead_analyst|Leadanalyst|Klassifiziert und priorisiert Anfragen nachvollziehbar; schlägt nächste Schritte vor.|1.0.0|analysis|0.30|Qualitätsprüfer|Bei Unsicherheit, fehlenden Fakten oder externer Wirkung an Menschen eskalieren|

## Ablauf
1. Auftrag entsteht (Kommandozentrale, Formular, Zeitplan oder anderer Agent) → `app.create_task` bestimmt Autonomiestufe.
2. Stufe 1–2: Freigabe vor Start. Stufe 3–4: Warteschlange. Außenwirkung ≤ 2, kritisches Risiko ≤ 1.
3. Worker ruft Claude mit strukturiertem Ausgabeschema (`src/lib/ai/agents.ts`), Kosten werden gebucht.
4. Qualitätsprüfung (`app.check_agent_output`): Garantieaussagen, Geheimnisse, Selbstprüfung → einmalige automatische Nachbesserung, danach Freigabe.
5. Ergebnisse: KI-Annahmen ins Gedächtnis (Status „KI-Annahme“), Inhaltsentwürfe ins Content Studio, menschliche Folgeaufgaben.
