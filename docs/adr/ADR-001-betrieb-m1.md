# ADR-001 Betrieb M1: Vercel + Supabase, Worker per pg_cron-Takt

Status: angenommen (09.12.2026), revidierbar

## Kontext
Die Architektur im Paket sieht einen dauerhaft laufenden Worker (z. B. Render) vor. Für den Pilot gilt: keine Kosten ohne Freigabe.

## Entscheidung
1. **Web und API** laufen auf Vercel (Region fra1), **Daten** in Supabase (eu-central-1, Free Tier).
2. **Worker** läuft als geschützte Route `/api/worker/tick`. Supabase `pg_cron` ruft sie jede Minute über `pg_net` auf, aber nur wenn Jobs anstehen. Das Secret liegt in Vault. Lease und Fencing-Token sichern gegen Doppelverarbeitung; `worker/index.ts` bleibt als Dauer-Worker für später.
3. **Rechte und Budget** werden in Postgres-RPCs (SECURITY DEFINER, `search_path=''`) durchgesetzt. Der Supabase-Advisor meldet diese RPCs als „ausführbar“; das ist gewollt, denn jede RPC prüft Mitgliedschaft und Permission selbst.
4. **Freigaben**: Selbstfreigabe ist erlaubt und wird protokolliert, solange das Feature `approval.four_eyes` aus ist. Mit dem Feature wird das Vier-Augen-Prinzip erzwungen.
5. **Gesperrte Features** (outbound.send, auto.followup, quote.binding, order.commit) sind per Trigger blockiert. Kein autonomer Versand.

## Folgen
- Kein zusätzlicher Dienst und keine Kosten. Die Latenz bis ein Job startet beträgt höchstens ca. 1 Minute.
- Für Dauerlast später auf einen separaten Worker umstellen (Code ist vorhanden).
