# Annahmen, offene Nachweise und Blockaden

Stand 09.12.2026. **Die Konzeptausarbeitung ist nicht blockiert.** Folgende Nachweise werden erst für Entwicklung/Livebetrieb benötigt. Es wurde kein Zugriff auf Joels Claude-, GitHub-, Supabase-, Vercel- oder Higgsfield-Konten behauptet.

| ID | Annahme / fehlender Nachweis | Betroffener Schritt | Bis dahin möglich | Zuständig / Abschlussnachweis |
| --- | --- | --- | --- | --- |
| A-01 | Eigentümer- und Mitarbeiterrechte der vier Firmen | Echtdaten und organisationsübergreifende Ansicht | Getrennte synthetische Firmen | Joel: explizite Unternehmensmitgliedschaften |
| A-02 | Zielrepository und Claude-Code-Workspace | Remote-Push | Separates lokales Projekt erstellen | Joel/Entwickler: Repository-URL und Zugriffsbeleg |
| A-03 | Vorhandene Skills/Website-Team nur beschrieben | Wiederverwendung realer Skills | Importformat und Capabilitytest vorbereiten | Claude: Pfad, Version, Hash und Lizenznachweis |
| A-04 | API-Key, verfügbare Modelle und Ausgabenlimit | Echte KI-Aufträge | Deterministische Abläufe und markierter Testadapter | Joel: Secretstore-Eintrag, 1 begrenzter API-Smoke |
| A-05 | Cloudtarif, Region, Verträge und Budget nicht bestätigt | Ressourcenanlage/Livebetrieb | Lokale DB, Worker und Vorschau | Joel: konkrete Freigabe Anbieter/Tarif/Limit |
| A-06 | Wolf-Smart-Energy-CI und rechtlich verantwortliche Firma | Freigabefähige Werbung | Mit Platzhaltern gestaltete Entwürfe | Verantwortlicher: Logo, Kontaktdaten, Impressum, genehmigte Aussagen |
| A-07 | Daimlerstraßen-Haushalte, Dachtypen und Eigentümerzielgruppe nicht geprüft | Auflage, Zielgruppenbehauptungen | Allgemeines Briefing, keine Personenliste | Menschliche Ortsprüfung / verlässliche öffentliche Quelle |
| A-08 | Kampagnenzeitraum, Auflage, Budget, Verteilteam offen | Druck/Verteilung | Vorschau, QR-Test, Entwurf | Joel: Pilotfreigabe mit Mengen und Kosten |
| A-09 | Bestehende Website technisch nicht geprüft | Website-Branch, Domainrouting | Eigenständige Kampagnenvorschau | Eigentümer: Repo/CMS, freigegebener Änderungsumfang |
| A-10 | Jarvis und kaufmännisches OS haben noch keine bestätigten Endpunkte | Produktivsync | Vertragsfixtures und Export | Systemowner: Endpoint, Auth, SoT und Contracttest |
| A-11 | Social-/Ads-Appreviews und Kontoberechtigungen offen | Plattformpublishing | Assets, manuelle Übergabe und Postingbeleg | Pro Kanal: Appstatus, Scopes, eigener Testpost |
| A-12 | DPA, Transfers, Retention, Medienrechte nicht geklärt | Echte Kontakte und externe Veröffentlichung | Synthetische Daten, autorisierte eigene Medien | Verantwortlicher: dokumentierte Prüfung/Freigabe |
| A-13 | Spätere SaaS-Preise und Erfolgsvergütung nicht festgelegt | Kundenbilling | Verbrauchsmessung und Entitlements | Joel: Preismodell, Verträge, steuerlicher Ablauf |

## Nicht als Nachweis verwenden

Eine ChatGPT- oder Claude-Pro-Mitgliedschaft beweist keine API-Berechtigung. Ein vorhandener Make-Connector beweist keinen Zugriff im späteren Worker. Ein öffentlich dokumentierter Endpoint beweist keine Appfreigabe. Ein bestandener Mocktest beweist keine funktionierende Liveintegration. Der Begriff „selbstlernend“ autorisiert keine Änderung von Sicherheitsregeln oder Produktivcode.

## Entscheidungsbedarf bündeln

Vor dem ersten bezahlten Staging-Schritt konkrete Ressourcentabelle mit Anbieter, Region, Tarif, erwarteter Monatsrechnung, Limit, Secretbedarf und Kündigungsweg vorlegen. Vor der Kampagnenveröffentlichung tatsächliche Versionen von Flyer und Landingpage, QR-Ziel, Datenschutzhinweise, Formular, Budget und verantwortlichem Mitarbeiter vorlegen. Noch keine hypothetischen Detailfragen zur M4-Vermarktung stellen.
