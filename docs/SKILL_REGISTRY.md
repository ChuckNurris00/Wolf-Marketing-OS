# Skill-Register

Tabelle `skills` mit Bindung an Agenten (`agent_skill_bindings`). Verfügbarkeit: **runtime** = im System ausführbar, **cowork_only** = in Joels Claude-Cowork-Umgebung, **planned** = vorgesehen, noch ohne Zugang.

| Code | Name | Beschreibung | Eigentümer | Verfügbarkeit | Quelle |
|---|---|---|---|---|---|
|ag1-produktidee|Produktspezifikation|Rohidee → strukturierte Produktspezifikation|Joel (Cowork-Skill)|cowork_only|anthropic-skills:ag1-produktidee|
|ag10-kontrolle|Qualitätskontrolle|Funktionale/finale QA|Joel (Cowork-Skill)|cowork_only|anthropic-skills:ag10-kontrolle|
|ag2-usps-finder|USP-Entwicklung|Differenzierung und Nutzenargumente|Joel (Cowork-Skill)|cowork_only|anthropic-skills:ag2-usps-finder|
|ag3-designer|Design-/UX-Spezifikation|Design- und UX-Grundlagen|Joel (Cowork-Skill)|cowork_only|anthropic-skills:ag3-designer|
|ag8-design-basis|Design-Umsetzung|Design im bestehenden Produkt umsetzen|Joel (Cowork-Skill)|cowork_only|anthropic-skills:ag8-design-basis|
|ag9-design-spezial|Design-Verfeinerung inkl. Higgsfield|Premium-Assets und Motion|Joel (Cowork-Skill)|cowork_only|anthropic-skills:ag9-design-spezial|
|higgsfield.media|Bild-/Videoproduktion (Higgsfield)|Bild- und Videogenerierung|Higgsfield|planned|Higgsfield MCP (nur Cowork); API-Zugang offen|
|runtime.agent|Agentenauftrag|Generische Agentenausführung mit Qualitätsprüfung|System|runtime|src/lib/ai/agents.ts|
|runtime.copy|Werbetext-Entwurf|Schemagebundener Textentwurf über Claude API|System|runtime|src/lib/ai/gateway.ts|
|runtime.lead_scoring|Lead-Scoring|Deterministisches, erklärbares Scoring in SQL|System|runtime|supabase/migrations/0003|
