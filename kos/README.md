# Kaufmännisches OS (KOS) – MVP

Eigenständiges, mandantenfähiges kaufmännisches Betriebssystem (Entscheidungsregister KOS-001 bis KOS-032).
Pilotanwender: Wolf Mietservice, Wolf Reinigungsservice, G&W Digital (KOS-002). Zusammenarbeit mit dem
Marketing & Sales OS ausschließlich über Ereignisse und APIs (KOS-030).

## Prozess (erstes vollständiges Geschäftsprozess-Inkrement, KOS-032)
Kalkulation → Angebot → **Human Approval** → Versand/Annahme → Auftrag → Leistungsnachweis + Abnahme →
Rechnung → **Human Approval** → Zahlung → ggf. Stornorechnung. Alles ist ohne KI manuell bedienbar (KOS-029).

## Architektur
- Next.js-App in `kos/` (eigenes Vercel-Projekt, Root Directory `kos`), Region fra1.
- Gemeinsames Supabase-Projekt mit dem Marketing OS: gemeinsamer Plattformkern (Login, Organisation, Firmen,
  Mitgliedschaften, Rollen, Audit) und eigene Tabellen `kos_*` (Migrationen `supabase/migrations/0101–0103`).
- Mandantentrennung: zusammengesetzte Fremdschlüssel `(organization_id, company_id, id)` + RLS je Firma und Recht.
- Statuswechsel nur über Datenbankfunktionen (`kos_*`, security definer): deterministische Summen in Cent,
  lückenlose Nummern bei Freigabe, Freigabe an Inhalts-Fingerabdruck gebunden, Belege nach Freigabe gesperrt.
- Rechte: `kos.read`, `kos.write`, `kos.approve`, `kos.finance`, `kos.admin`; Rollen owner/admin/operations/accounting/reviewer/viewer.
- Owner-Übersteuerung (KOS-006) mit Pflichtbegründung; der letzte aktive Inhaber kann nicht entfernt werden.
- Autonomie: Datenbank erlaubt derzeit nur `human` (KOS-011).

## Schnittstellen (Vertrag v1.0 des Marketing & Sales OS)
- `POST /webhooks/v1/{connectionId}/events` – signiert (X-OS-Timestamp, X-OS-Signature = HMAC-SHA256(secret, ts + "." + body)), ±300 s, Dedupe.
- `GET /api/v1/events?after=<cursor>` – Bearer; liefert quote.created, order.won, order.lost, invoice.issued, payment.received, order.costs.updated.
- `POST /api/v1/intake`, `GET /api/v1/status?external_ref=` – Bearer.
- Zugangsdaten legt ein Admin unter *Schnittstellen* an (Geheimnisse werden nur einmal angezeigt).

## Entwicklung
```
cd kos && npm i
cp .env.example .env.local   # Supabase-URL und Publishable Key
npm run dev                  # http://localhost:3100
```
Tests ohne Docker:
```
./scripts/test-db-reset.sh && TEST_DATABASE_URL=postgresql://postgres@127.0.0.1:54322/kos_test npm run test:db
./scripts/e2e-stack.sh       # Postgres + Supabase Auth + PostgREST lokal (Binaries in /tmp/stack)
npm run build && npm start & SUPABASE_SECRET_KEY=$SERVICE node tests/e2e/kos-flow.mjs
```
Abdeckung des Registers: `docs/ABDECKUNG.md`.
