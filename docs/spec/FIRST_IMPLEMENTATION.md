# Konkreter erster Implementierungsauftrag für Claude

## Ziel des ersten Durchlaufs

DEV-001 und DEV-002 sicher bearbeiten; anschließend höchstens einen überprüfbaren Teil von DEV-201/202 (Mandanten-/Authfundament), wenn Umgebung und Kontext reichen. Kein Anspruch, alle M1-Features in einem Durchlauf zu programmieren. Dieses Dokument wird erst mit Joels Implementierungsauftrag ausgeführt; die aktuelle Paketlieferung ist reine Planung.

## Reihenfolge

1. CLAUDE/CONTEXT/STATUS/CURRENT_TASK lesen. Workspace/Git/Remote und vorhandene Dateien prüfen; keine Firmenprojekte verändern. Existiert noch kein eigenes Repository, in neuem leeren Projektverzeichnis arbeiten und lokale Versionsverwaltung einrichten. Remoteanlage nur bei tatsächlichem Zugang und passender Autorisierung.
2. Reale Claude-Skills/Agenten und verfügbare Connectorcapabilities rein lesend inventarisieren. Website-Team nach Herkunft, Hash, Toolanforderungen und Wiederverwendbarkeit dokumentieren. Zugriffsmangel konkret markieren, nicht als globale Blockade behandeln.
3. Dokumentationsbaseline übernehmen, Node/Packageversionen anhand aktueller offizieller Quellen wählen/pinnen, eigenes Next.js/TypeScript-Gerüst und getrennten Workerentrypoint vorbereiten. Kein Clouddeployment, kein Echtgeldcall, keine gefälschte Integrationsverbindung.
4. Reproduzierbaren lokalen Build und gezielte Typ-/Vertragsprüfung einrichten. Lokales PostgreSQL/Supabase bei verfügbarer Containerumgebung nutzen. Fehlende DB-Laufzeit als betroffenen Integrationsblock führen; keine in-memory-DB als bewiesene RLS ausgeben.
5. Nächsten kleinen Task DEV-201.1 auswählen: organizations/companies/users/memberships mit zusammengesetzten Beziehungen, RLS und synthetischen Testfällen. Nur Scopekern anlegen, nicht vorsorglich alle Zieltabellen. Echte Authidentitäten testen, keine RLS-Tests ausschließlich als DB-Owner.
6. Eigenen Task mit Ergebnissen/Fehlerzuständen abschließen, Evidence sichern und Gitcommit/Status/Handover aktualisieren. Erst danach weitere Aufgabe wählen.

## Abnahme dieser ersten Lieferung

Sauberer lokaler Checkout reproduziert Build/Typprüfung. Zwei getrennte Org-Kontexte plus zwei Firmen derselben Org sind synthetisch darstellbar. Wenn DBteil umgesetzt: fremder Read/Write und Quer-FK scheitern, zugewiesener Zugriff funktioniert, entzogene Mitgliedschaft wirkt. Keine Secrets im Repository; keine vorhandenen Unternehmensdateien überschrieben. Dokumentation nennt echte noch fehlende Fähigkeiten statt allgemeiner „alles eingerichtet“-Behauptung.

## Nächster Durchlauf

Runtime-/Budget-/Approvalspike DEV-004 vorbereiten, danach M1-Vertikalschnitt. Dauerhafte Cloudarbeit erst nach reviewfähigem Ressourcen-/Kostenpaket. Ein schöner UI-Rahmen ist kein Grund, Mandanten-/Budget-/Runtimegate zu überspringen.

## Ergebnisbericht

Task-IDs, tatsächlich geänderte Dateien, reale Tests und Exitcodes, Branch/SHA, bekannte Lücken und exakt nächster Auftrag. Falls Entscheidungen nötig sind, konkrete Alternativen mit Kosten/Auswirkung zeigen. Noch keine hypothetischen Fragen zur gesamten M4-Vermarktung.
