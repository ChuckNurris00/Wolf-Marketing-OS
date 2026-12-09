# Skill-System und Importverfahren

## Aktueller Bestand

Von Joel beschrieben: viele spezialisierte Claude-Skills, darunter ein Website-Team. **Kein tatsächlicher Export, Dateipfad, Versionshash oder erfolgreicher API-Import liegt vor.** Die IDs unten sind logische Zielcapabilities und behaupten keine existierenden Skillnamen.

| Ziel-ID | Benötigte Capability | Geplanter Nutzer | Herkunftsstatus | Fallback |
| --- | --- | --- | --- | --- |
| SK-STR | Firmenanalyse und Strategie | A-STR | im Claude-Inventar zu prüfen | kleine, getestete neue Capability |
| SK-COPY | Werbetexte / Claims | A-CRV | zu prüfen | strukturierte Vorlage |
| SK-PRINT | Printlayout / Exportprüfung | A-DES | zu prüfen | deterministisches Layout |
| SK-WEB | Website-Team / Branchenwissen | A-WEB | von Joel beschrieben, nicht eingesehen | Adapter und Vorlagenseite |
| SK-SEO | Technical / Onpage / Local SEO und GEO | A-WEB | zu prüfen | begrenzter Auditkatalog |
| SK-MEDIA | Medienkonzeption / Higgsfield | A-DES | zu prüfen | Upload und menschliche Produktion |
| SK-SALES | Lead-/Akquisekriterien | A-SAL | zu prüfen | transparente Code-Regeln |
| SK-CTRL | Controlling / Berichte | A-CTL | zu prüfen | deterministische Metriken + Berichtsvorlage |
| SK-REVIEW | Unabhängige Quellen-/CI-Prüfung | A-QA | zu prüfen | deterministische Checks plus menschliche Prüfung |

## Importvertrag

Manifest: skillId, name, semanticVersion, sourceProduct, sourcePath, sha256, owner, license, requiredCapabilities, inputSchema, outputSchema, riskClass, networkDomains, secretReferencesAllowed=false, testDatasetVersion, migrationNotes. Produktivjobs pinnen die Version. Firmenkontext wird injiziert, nicht als universeller Rohdatenbestand in den Skill eingebaut.

Vorgehen: verfügbare lokale/Claude-Skills rein lesend inventarisieren; ähnliche Capabilities abgleichen; Skripte und Lizenz prüfen; Geheimnisse und fest eingebettete Firmenkontexte entfernen; Aufrufvertrag und Tools definieren; isolierte Evalfälle durchführen; Unterschied zur Quelle dokumentieren; danach Kandidatenversion registrieren. Bestehende Originalskills nicht ohne Auftrag verändern. Importnachweis umfasst Quelle, Hash, Toolmapping und erfolgreiches Testprotokoll.

Skills in Claude-Oberflächen und API/Code-Umgebungen haben unterschiedliche Laufzeit- und Berechtigungsbedingungen (S02/S03). Ein Prompt allein überträgt keinen Browserzugang. Wenn ein Skill nur Browser-/Desktophandlungen kennt, wird er nicht unverändert als Workerfähigkeit eingestuft. Eigene Skripte laufen nur in begrenzter Sandbox, mit expliziter Egressliste und ohne ungeschützten Produktions-DB-Key. Dynamische Downloads/Installationen durch untrusted Input sind verboten.

## Versionen und Rücknahme

Draft → imported → evaluated → approved → active → retired. Ein aktiver Skill ist unveränderlich. Verbesserung erzeugt eine neue Version. Rechteerweiterung ist ein separater Reviewpunkt. Rücknahme setzt den active pointer auf bekannte gute Version zurück und stoppt betroffene neue Jobs; bereits versandte Posts oder Mails sind dadurch nicht rückgängig.

Keine pauschale Aktivierung aller Skills oder aller Abteilungen pro Auftrag. Skillmetadata zuerst laden, anschließend nur den relevanten Vertrag/Ressourcenabschnitt. Ein Dokumenten-Skill braucht keine Kontaktlisten oder gesamten Strategiearchive.
