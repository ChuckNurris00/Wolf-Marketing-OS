# Datenbankarchitektur und Datenkatalog

Dieser Katalog ist eine **deklarative Zielspezifikation**, keine angewandte Migration. Tabellen ab M2/M3/M4 erst bei Bedarf anlegen. contracts/schema_catalog.json ist die maschinenlesbare identische Darstellung; bei Änderungen beide Ansichten aus derselben Definition erzeugen.

## Konventionen und garantierte Beziehungen

UUIDs identifizieren Datensätze. Zeiten in UTC/timestamptz, Anzeige nach Company.timezone, Pilot Europe/Berlin. Geld in bigint-Microeinheiten und ISO-4217-Währung; keine vermischten Summen oder float-Geldwerte. Freitext-Statusfelder sind SQL-CHECK-Enums, keine unvalidierten Strings. Fach-JSON verlangt ein versioniertes JSON Schema; Rechte, Geld und Beziehungen bleiben relationale Felder.

Jede company-Tabelle besitzt id, organization_id, company_id, created_at, updated_at, row_version sowie UNIQUE(organization_id,company_id,id). companies besitzt UNIQUE(organization_id,id). Sämtliche firmenspezifischen Fremdschlüssel sind zusammengesetzt: (organization_id,company_id,object_id) → Ziel(organization_id,company_id,id). Ein Objekt einer anderen Firma kann dadurch auch innerhalb derselben Organisation nicht referenziert werden. FK auf Auth-/globale Kataloge verwenden deren ID. Organisationsscope heißt nicht firmenübergreifendes Leserecht. organizations.id ist selbst die Organisationsgrenze.

Standard FK ON DELETE RESTRICT. Kontrollierte Löschjobs entfernen abhängige Daten gemäß Datenklasse. CASCADE nur für rein technische Zuordnungstabellen nach expliziter Prüfung. Unveränderliche Versionen, Kosten-/Audit-/Usageevents erlauben kein normales UPDATE/DELETE; fachliche Korrektur über neue Version/Gegenereignis. updated_at ist dort nach INSERT fix. row_version bleibt für unveränderliche Zeilen bei 1.

## RLS- und Grantspezifikation

- Alle exponierten Tabellen RLS ENABLE und bei eigener Ownerstrategie FORCE; keine anon-Tabellengrants. Globale Kataloge nur bestätigte/öffentliche Felder read-only für berechtigte Nutzer, Write ausschließlich Releaseprozess.
- SELECT company-Daten: aktiver auth.uid()-Bezug über users und company_memberships, gleiche org/company, passendes Leserecht. INSERT/UPDATE: dieselbe Scopeprüfung als WITH CHECK plus Operationsrecht. Ein Client übergibt nie die allein maßgebliche Firmenberechtigung.
- Organizations/Memberships: Owner-/Adminverwaltung über begrenzte Services, kein Selbsteinladen, keine Selbstbeförderung. Organisation-Owner sieht Finanz-/Kontaktinhalte nur mit Firmenrecht. Companies-Liste liefert nur Mitgliedschaften.
- Leadanlage öffentlich: ein schmaler serverseitiger Endpoint mit fest gebundenem Landingpage-/Firmenscope, Größenlimit, Anti-Spam und Deduplizierung. Kein anon INSERT auf contacts oder leads.
- Worker: nur interne Claim-/Lease-/Step-RPCs, Tabellen nicht allgemein freigegeben. Kontext leitet sich aus gültiger Lease und geclaimtem Job ab. Siehe ARCHITECTURE.md.
- Storage: object_key organization_id/company_id/asset_id/version/filename. Autorisierung gegen Assetzuordnung und Scanstatus, niemals allein gegen vom Nutzer gelieferten Pfad. Signierte URLs kurzlebig, Rechteentzug verhindert neue URLs; ausgelieferte Bytes lassen sich nicht zurückholen.
- Suche, Exporte und Reports benutzen dieselbe Scopefilterung. Serviceprinzipale sind eigene API-Identitäten; kein frei verwendbarer User-JWT und kein pauschaler Service-Role-Key.

## Indizes und Constraints

Auf jeder company-Tabelle B-tree(organization_id,company_id,created_at DESC). Bei Fremdschlüsseln Index auf die vollständige FK-Tupelreihenfolge. Weitere Indizes gemäß Katalog: Queuezustand/Fälligkeit, Inbox-/Providerdedupe, Kontaktlookup und Volltextsuche. contacts.email_lookup_digest ist ein HMAC je Unternehmen, kein unsalzbarer einfacher E-Mail-Hash. Soft-delete/lifecycle_state-Filter in allen aktiven Lesepfaden; Teilindizes auf aktive Zeilen nach gemessenem Bedarf.

DAG-Zyklen, Rollen-/Scopesemantik, active_version-Zugehörigkeit zum richtigen Parent, Budgethierarchien und Summengewichte brauchen Fachvalidierung **und** geeignete Constrainttrigger/Transaktionen. Ein UUID-FK alleine beweist nicht, dass die referenzierte Contentversion zum Asset gehört. Partiell noch nicht umgesetzte Trigger dürfen nicht als bestandene Integrität markiert werden.

## Entity-Relationship-Diagramm: Kern

```mermaid
erDiagram
  organizations ||--o{ companies : umfasst
  users ||--o{ company_memberships : besitzt
  companies ||--o{ company_memberships : erlaubt
  companies ||--o{ campaigns : plant
  campaigns ||--o{ tasks : koordiniert
  tasks ||--o{ jobs : startet
  jobs ||--o{ job_steps : speichert
  job_steps ||--o{ job_runs : versucht
  campaigns ||--o{ content_assets : produziert
  content_assets ||--o{ content_versions : versioniert
  content_versions ||--o{ landing_pages : rendert
  campaigns ||--o{ tracking_links : misst
  campaigns ||--o{ leads : gewinnt
  contacts ||--o{ leads : stellt
  leads ||--o{ opportunities : qualifiziert
  opportunities ||--o{ commercial_references : referenziert
```

## Entity-Relationship-Diagramm: Wirkung und Kosten

```mermaid
erDiagram
  jobs ||--o{ approvals : beantragt
  job_steps ||--o{ external_actions : beabsichtigt
  integrations ||--o{ external_actions : vollzieht
  approvals ||--o{ external_actions : autorisiert
  job_steps ||--o{ budget_reservations : reserviert
  budget_reservations ||--o{ reservation_allocations : verteilt
  budgets ||--o{ reservation_allocations : begrenzt
  budget_reservations ||--o{ cost_events : gleicht_ab
  cost_events ||--o{ cost_allocations : belastet
  budgets ||--o{ cost_allocations : erfasst
```

## Tabellen und Felder

### organizations

Scope: **org**. Datenklasse: Vertragsstammdaten. Constraints: UNIQUE(id); status active/suspended/closing.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| legal_name | text | nein | — |
| status | text | nein | — |
| billing_currency | char(3) | nein | — |
| controller_reference | text | ja | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### users

Scope: **global**. Datenklasse: Identitäten. Constraints: UNIQUE(auth_user_id); FK auth.users(id), kein Passwortspiegel.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| auth_user_id | uuid | nein | — |
| display_name | text | nein | — |
| locale | text | nein | — |
| disabled_at | timestamptz | ja | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### roles

Scope: **global**. Datenklasse: Systemkonfiguration. Constraints: UNIQUE(code).

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| code | text | nein | — |
| label | text | nein | — |
| system_role | boolean | nein | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### permissions

Scope: **global**. Datenklasse: Systemkonfiguration. Constraints: UNIQUE(code).

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| code | text | nein | — |
| description | text | nein | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### role_permissions

Scope: **global**. Datenklasse: Systemkonfiguration. Constraints: UNIQUE(role_id,permission_id).

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| role_id | uuid | nein | roles.id |
| permission_id | uuid | nein | permissions.id |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### organization_memberships

Scope: **org**. Datenklasse: Berechtigungen. Constraints: UNIQUE(organization_id,user_id); kein implizites Firmenleserecht.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| user_id | uuid | nein | users.id |
| role_id | uuid | nein | roles.id |
| status | text | nein | — |
| invited_by | uuid | ja | users.id |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### companies

Scope: **org**. Datenklasse: Unternehmensstammdaten. Constraints: UNIQUE(organization_id,id); timezone IANA; delete restricted.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| name | text | nein | — |
| legal_controller | text | nein | — |
| timezone | text | nein | — |
| base_currency | char(3) | nein | — |
| status | text | nein | — |
| industry_code | text | ja | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### company_memberships

Scope: **company**. Datenklasse: Berechtigungen. Constraints: UNIQUE(organization_id,company_id,user_id).

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| company_id | uuid | nein | companies(organization_id,id) |
| user_id | uuid | nein | users.id |
| role_id | uuid | nein | roles.id |
| status | text | nein | — |
| valid_until | timestamptz | ja | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### company_profiles

Scope: **company**. Datenklasse: Unternehmenswissen. Constraints: UNIQUE(company_id,version); bestätigte Version unveränderlich.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| company_id | uuid | nein | companies(organization_id,id) |
| version | integer | nein | — |
| business_model | text | nein | — |
| website_url | text | ja | — |
| brand_asset_id | uuid | ja | content_assets(organization_id,company_id,id) |
| confirmed_by | uuid | ja | users.id |
| confirmed_at | timestamptz | ja | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### company_features

Scope: **company**. Datenklasse: Systemkonfiguration. Constraints: UNIQUE(company_id,feature_key); JSON Schema je feature.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| company_id | uuid | nein | companies(organization_id,id) |
| feature_key | text | nein | — |
| enabled | boolean | nein | — |
| config | jsonb | nein | — |
| schema_version | integer | nein | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### knowledge_sources

Scope: **company**. Datenklasse: Wissen. Constraints: kind internal/web/file/manual; trust bestätigt/extern/Annahme.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| company_id | uuid | nein | companies(organization_id,id) |
| kind | text | nein | — |
| uri | text | ja | — |
| source_asset_id | uuid | ja | content_assets(organization_id,company_id,id) |
| retrieved_at | timestamptz | nein | — |
| content_digest | char(64) | nein | — |
| trust_class | text | nein | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### knowledge_items

Scope: **company**. Datenklasse: Wissen. Constraints: FTS(title,body); valid_until>valid_from; keine Secrets.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| company_id | uuid | nein | companies(organization_id,id) |
| source_id | uuid | nein | knowledge_sources(organization_id,company_id,id) |
| title | text | nein | — |
| body | text | nein | — |
| fact_status | text | nein | — |
| valid_from | timestamptz | nein | — |
| valid_until | timestamptz | ja | — |
| supersedes_id | uuid | ja | knowledge_items(organization_id,company_id,id) |
| confirmed_by | uuid | ja | users.id |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### knowledge_chunks

Scope: **company**. Datenklasse: Wissen. Constraints: UNIQUE(knowledge_item_id,ordinal); token_estimate>=0; Embeddings später.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| company_id | uuid | nein | companies(organization_id,id) |
| knowledge_item_id | uuid | nein | knowledge_items(organization_id,company_id,id) |
| ordinal | integer | nein | — |
| body | text | nein | — |
| content_digest | char(64) | nein | — |
| token_estimate | integer | nein | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### strategies

Scope: **company**. Datenklasse: Strategie. Constraints: UNIQUE(company_id,version); Status draft/proposed/approved/retired.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| company_id | uuid | nein | companies(organization_id,id) |
| version | integer | nein | — |
| objective | text | nein | — |
| plan | jsonb | nein | — |
| status | text | nein | — |
| approved_by | uuid | ja | users.id |
| review_at | timestamptz | ja | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### goals

Scope: **company**. Datenklasse: Strategie. Constraints: period_end>=period_start; Ziel und Ist getrennt.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| company_id | uuid | nein | companies(organization_id,id) |
| strategy_id | uuid | ja | strategies(organization_id,company_id,id) |
| metric_key | text | nein | — |
| target | numeric(20,6) | nein | — |
| unit | text | nein | — |
| period_start | date | nein | — |
| period_end | date | nein | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### strategy_scenarios

Scope: **company**. Datenklasse: Strategie. Constraints: UNIQUE(strategy_id,name); niemals als Istwert aggregieren.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| company_id | uuid | nein | companies(organization_id,id) |
| strategy_id | uuid | nein | strategies(organization_id,company_id,id) |
| name | text | nein | — |
| assumptions | jsonb | nein | — |
| projections | jsonb | nein | — |
| uncertainty | text | nein | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### channel_definitions

Scope: **global**. Datenklasse: Systemkonfiguration. Constraints: UNIQUE(key,schema_version); keine ausführbaren Nutzerskripte.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| key | text | nein | — |
| label | text | nein | — |
| schema_version | integer | nein | — |
| config_schema | jsonb | nein | — |
| capability_schema | jsonb | nein | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### company_channels

Scope: **company**. Datenklasse: Kanalkonfiguration. Constraints: UNIQUE(company_id,definition_id,label).

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| company_id | uuid | nein | companies(organization_id,id) |
| definition_id | uuid | nein | channel_definitions.id |
| label | text | nein | — |
| config | jsonb | nein | — |
| integration_id | uuid | ja | integrations(organization_id,company_id,id) |
| status | text | nein | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### campaigns

Scope: **company**. Datenklasse: Kampagnen. Constraints: ends_at>=starts_at; Status draft/planned/producing/review/approved/active/paused/completed/archived.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| company_id | uuid | nein | companies(organization_id,id) |
| name | text | nein | — |
| objective | text | nein | — |
| audience | jsonb | nein | — |
| status | text | nein | — |
| starts_at | timestamptz | ja | — |
| ends_at | timestamptz | ja | — |
| strategy_id | uuid | ja | strategies(organization_id,company_id,id) |
| brief_version | integer | nein | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### campaign_channels

Scope: **company**. Datenklasse: Kampagnen. Constraints: UNIQUE(campaign_id,channel_id).

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| company_id | uuid | nein | companies(organization_id,id) |
| campaign_id | uuid | nein | campaigns(organization_id,company_id,id) |
| channel_id | uuid | nein | company_channels(organization_id,company_id,id) |
| config | jsonb | nein | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### content_assets

Scope: **company**. Datenklasse: Medien. Constraints: kind text/image/video/print/landingpage/audio; cross-version scope prüfen.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| company_id | uuid | nein | companies(organization_id,id) |
| campaign_id | uuid | ja | campaigns(organization_id,company_id,id) |
| kind | text | nein | — |
| name | text | nein | — |
| active_version_id | uuid | ja | content_versions(organization_id,company_id,id) |
| status | text | nein | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### content_versions

Scope: **company**. Datenklasse: Medien. Constraints: UNIQUE(asset_id,version); body oder storage_key vorhanden; immutabel.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| company_id | uuid | nein | companies(organization_id,id) |
| asset_id | uuid | nein | content_assets(organization_id,company_id,id) |
| version | integer | nein | — |
| storage_key | text | ja | — |
| body | jsonb | ja | — |
| sha256 | char(64) | nein | — |
| source_id | uuid | ja | knowledge_sources(organization_id,company_id,id) |
| model_run_id | uuid | ja | job_runs(organization_id,company_id,id) |
| rights_record_id | uuid | nein | rights_records(organization_id,company_id,id) |
| validation_state | text | nein | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### rights_records

Scope: **company**. Datenklasse: Rechtenachweise. Constraints: Unknown-Nutzungsrechte sperren Veröffentlichung.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| company_id | uuid | nein | companies(organization_id,id) |
| owner_name | text | nein | — |
| license_type | text | nein | — |
| proof_asset_id | uuid | ja | content_assets(organization_id,company_id,id) |
| allowed_uses | jsonb | nein | — |
| expires_at | timestamptz | ja | — |
| person_release_reference | text | ja | — |
| synthetic | boolean | nein | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### upload_sessions

Scope: **company**. Datenklasse: Medien. Constraints: UNIQUE(object_key); bytes_limit>0; quarantine/scanning/accepted/rejected.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| company_id | uuid | nein | companies(organization_id,id) |
| object_key | text | nein | — |
| uploader_id | uuid | nein | users.id |
| mime_claim | text | nein | — |
| bytes_limit | bigint | nein | — |
| state | text | nein | — |
| expires_at | timestamptz | nein | — |
| scan_result | jsonb | ja | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### landing_pages

Scope: **company**. Datenklasse: Kampagnen. Constraints: UNIQUE(domain,slug); veröffentlichte Version benötigt Freigabe.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| company_id | uuid | nein | companies(organization_id,id) |
| campaign_id | uuid | nein | campaigns(organization_id,company_id,id) |
| asset_version_id | uuid | nein | content_versions(organization_id,company_id,id) |
| slug | text | nein | — |
| domain | text | nein | — |
| status | text | nein | — |
| published_action_id | uuid | ja | external_actions(organization_id,company_id,id) |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### tracking_links

Scope: **company**. Datenklasse: Tracking. Constraints: UNIQUE(public_code); feste erlaubte Zieldomain; kein Open Redirect.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| company_id | uuid | nein | companies(organization_id,id) |
| campaign_id | uuid | nein | campaigns(organization_id,company_id,id) |
| channel_id | uuid | nein | company_channels(organization_id,company_id,id) |
| public_code | text | nein | — |
| destination_url | text | nein | — |
| variant_key | text | ja | — |
| status | text | nein | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### experiments

Scope: **company**. Datenklasse: Kampagnen. Constraints: Variantenallokation=1; Mindestdaten/Abbruchregeln versioniert.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| company_id | uuid | nein | companies(organization_id,id) |
| campaign_id | uuid | nein | campaigns(organization_id,company_id,id) |
| hypothesis | text | nein | — |
| primary_metric | text | nein | — |
| allocation | jsonb | nein | — |
| stop_rule | jsonb | nein | — |
| starts_at | timestamptz | nein | — |
| ends_at | timestamptz | ja | — |
| result | jsonb | ja | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### agent_definitions

Scope: **global**. Datenklasse: Systemkonfiguration. Constraints: UNIQUE(code).

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| code | text | nein | — |
| department | text | nein | — |
| purpose | text | nein | — |
| active_version_id | uuid | ja | agent_versions.id |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### agent_versions

Scope: **global**. Datenklasse: Systemkonfiguration. Constraints: UNIQUE(agent_id,version); aktive Version immutabel.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| agent_id | uuid | nein | agent_definitions.id |
| version | text | nein | — |
| input_schema | jsonb | nein | — |
| output_schema | jsonb | nein | — |
| tool_allowlist | jsonb | nein | — |
| model_policy | jsonb | nein | — |
| prompt_digest | char(64) | nein | — |
| status | text | nein | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### skills

Scope: **global**. Datenklasse: Systemkonfiguration. Constraints: UNIQUE(code); echte Herkunft erst nach Inventar.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| code | text | nein | — |
| owner | text | nein | — |
| source_reference | text | nein | — |
| license | text | ja | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### skill_versions

Scope: **global**. Datenklasse: Systemkonfiguration. Constraints: UNIQUE(skill_id,version); keine Secrets in Bundles.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| skill_id | uuid | nein | skills.id |
| version | text | nein | — |
| sha256 | char(64) | nein | — |
| package_reference | text | nein | — |
| capabilities | jsonb | nein | — |
| status | text | nein | — |
| eval_reference | text | ja | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### agent_skill_bindings

Scope: **global**. Datenklasse: Systemkonfiguration. Constraints: UNIQUE(agent_version_id,skill_version_id).

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| agent_version_id | uuid | nein | agent_versions.id |
| skill_version_id | uuid | nein | skill_versions.id |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### company_agent_configs

Scope: **company**. Datenklasse: Systemkonfiguration. Constraints: UNIQUE(company_id,agent_id); nur strengere Grenzen als globale Baseline.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| company_id | uuid | nein | companies(organization_id,id) |
| agent_id | uuid | nein | agent_definitions.id |
| config | jsonb | nein | — |
| enabled | boolean | nein | — |
| allowed_tools | jsonb | nein | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### policy_rules

Scope: **company**. Datenklasse: Berechtigungen. Constraints: autonomy 1..4; scoped ID per Trigger auf richtigen Objekttyp/Firma prüfen.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| company_id | uuid | nein | companies(organization_id,id) |
| scope_kind | text | nein | — |
| scope_id | uuid | ja | — |
| risk_class | text | nein | — |
| autonomy | smallint | nein | — |
| allow_actions | jsonb | nein | — |
| deny_actions | jsonb | nein | — |
| limits | jsonb | nein | — |
| version | integer | nein | — |
| enabled | boolean | nein | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### tasks

Scope: **company**. Datenklasse: Aufgaben. Constraints: kind human/agent/deterministic; menschlicher Abschluss benötigt Beleg/Bestätigung.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| company_id | uuid | nein | companies(organization_id,id) |
| campaign_id | uuid | ja | campaigns(organization_id,company_id,id) |
| assignee_user_id | uuid | ja | users.id |
| kind | text | nein | — |
| title | text | nein | — |
| status | text | nein | — |
| due_at | timestamptz | ja | — |
| proof_asset_id | uuid | ja | content_assets(organization_id,company_id,id) |
| acceptance | jsonb | nein | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### task_dependencies

Scope: **company**. Datenklasse: Aufgaben. Constraints: UNIQUE(task_id,depends_on_id); task!=depends_on; DAG-Zyklus im Fachservice prüfen.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| company_id | uuid | nein | companies(organization_id,id) |
| task_id | uuid | nein | tasks(organization_id,company_id,id) |
| depends_on_id | uuid | nein | tasks(organization_id,company_id,id) |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### jobs

Scope: **company**. Datenklasse: Aufträge. Constraints: UNIQUE(company_id,logical_key); Zustände gemäß RUNTIME; JSON-Eingabeschema.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| company_id | uuid | nein | companies(organization_id,id) |
| task_id | uuid | ja | tasks(organization_id,company_id,id) |
| requester_id | uuid | ja | users.id |
| agent_version_id | uuid | ja | agent_versions.id |
| goal | text | nein | — |
| priority | smallint | nein | — |
| state | text | nein | — |
| input | jsonb | nein | — |
| output | jsonb | ja | — |
| policy_snapshot | jsonb | nein | — |
| deadline_at | timestamptz | ja | — |
| cancel_requested_at | timestamptz | ja | — |
| logical_key | text | nein | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### job_steps

Scope: **company**. Datenklasse: Aufträge. Constraints: UNIQUE(job_id,step_key); index(state,next_attempt_at); keine mutable Agentenversion.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| company_id | uuid | nein | companies(organization_id,id) |
| job_id | uuid | nein | jobs(organization_id,company_id,id) |
| step_key | text | nein | — |
| kind | text | nein | — |
| state | text | nein | — |
| depends_on | jsonb | nein | — |
| checkpoint | jsonb | ja | — |
| next_attempt_at | timestamptz | ja | — |
| fencing_token | bigint | nein | — |
| lease_until | timestamptz | ja | — |
| lease_owner | text | ja | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### job_runs

Scope: **company**. Datenklasse: Aufträge. Constraints: UNIQUE(step_id,attempt); tokenwerte>=0; große Payloads referenzieren.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| company_id | uuid | nein | companies(organization_id,id) |
| job_id | uuid | nein | jobs(organization_id,company_id,id) |
| step_id | uuid | nein | job_steps(organization_id,company_id,id) |
| attempt | integer | nein | — |
| model_id | text | ja | — |
| provider_request_id | text | ja | — |
| input_tokens | bigint | ja | — |
| output_tokens | bigint | ja | — |
| usage | jsonb | ja | — |
| error_class | text | ja | — |
| started_at | timestamptz | nein | — |
| ended_at | timestamptz | ja | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### context_snapshots

Scope: **company**. Datenklasse: Aufträge. Constraints: snapshot ohne Credentials; Löschereignisse invalidieren Referenzen.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| company_id | uuid | nein | companies(organization_id,id) |
| job_run_id | uuid | nein | job_runs(organization_id,company_id,id) |
| source_versions | jsonb | nein | — |
| permissions_digest | char(64) | nein | — |
| prompt_digest | char(64) | nein | — |
| token_count | integer | nein | — |
| redacted_reference | text | ja | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### schedules

Scope: **company**. Datenklasse: Aufgaben. Constraints: UNIQUE(company_id,id,next_fire_at) via fire record; Berlin DST-Regel.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| company_id | uuid | nein | companies(organization_id,id) |
| task_template | jsonb | nein | — |
| cron_expression | text | nein | — |
| timezone | text | nein | — |
| next_fire_at | timestamptz | nein | — |
| enabled | boolean | nein | — |
| policy_version | integer | nein | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### schedule_fires

Scope: **company**. Datenklasse: Aufträge. Constraints: UNIQUE(schedule_id,intended_at).

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| company_id | uuid | nein | companies(organization_id,id) |
| schedule_id | uuid | nein | schedules(organization_id,company_id,id) |
| intended_at | timestamptz | nein | — |
| job_id | uuid | ja | jobs(organization_id,company_id,id) |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### approvals

Scope: **company**. Datenklasse: Berechtigungen. Constraints: state pending/approved/rejected/expired/revoked/consumed; Genehmigerrecht beim Vollzug erneut prüfen.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| company_id | uuid | nein | companies(organization_id,id) |
| job_id | uuid | ja | jobs(organization_id,company_id,id) |
| action_type | text | nein | — |
| target_account | text | nein | — |
| payload_digest | char(64) | nein | — |
| policy_version | integer | nein | — |
| max_amount_micros | bigint | ja | — |
| currency | char(3) | ja | — |
| expires_at | timestamptz | nein | — |
| state | text | nein | — |
| requester_id | uuid | ja | users.id |
| decision_by | uuid | ja | users.id |
| decided_at | timestamptz | ja | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### integrations

Scope: **company**. Datenklasse: Integrationen. Constraints: UNIQUE(company_id,provider,external_account_id); keine Token im JSON.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| company_id | uuid | nein | companies(organization_id,id) |
| provider | text | nein | — |
| external_account_id | text | nein | — |
| auth_kind | text | nein | — |
| secret_reference | text | ja | — |
| granted_scopes | jsonb | nein | — |
| capabilities | jsonb | nein | — |
| status | text | nein | — |
| last_success_at | timestamptz | ja | — |
| verified_at | timestamptz | ja | — |
| api_version | text | ja | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### oauth_transactions

Scope: **company**. Datenklasse: Integrationen. Constraints: UNIQUE(state_digest); Einmalverwendung.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| company_id | uuid | nein | companies(organization_id,id) |
| integration_id | uuid | nein | integrations(organization_id,company_id,id) |
| state_digest | char(64) | nein | — |
| pkce_secret_reference | text | ja | — |
| initiated_by | uuid | nein | users.id |
| expires_at | timestamptz | nein | — |
| used_at | timestamptz | ja | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### external_actions

Scope: **company**. Datenklasse: Integrationen. Constraints: UNIQUE(company_id,logical_operation_id); intended/submitted/confirmed/failed/unknown_outcome/reconciled.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| company_id | uuid | nein | companies(organization_id,id) |
| integration_id | uuid | nein | integrations(organization_id,company_id,id) |
| job_step_id | uuid | nein | job_steps(organization_id,company_id,id) |
| approval_id | uuid | ja | approvals(organization_id,company_id,id) |
| logical_operation_id | text | nein | — |
| operation | text | nein | — |
| target_account | text | nein | — |
| payload_digest | char(64) | nein | — |
| provider_id | text | ja | — |
| state | text | nein | — |
| response_reference | text | ja | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### inbox_events

Scope: **company**. Datenklasse: Integrationen. Constraints: UNIQUE(integration_id,event_id); payload nach Größen-/Schemafilter.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| company_id | uuid | nein | companies(organization_id,id) |
| integration_id | uuid | nein | integrations(organization_id,company_id,id) |
| event_id | text | nein | — |
| event_type | text | nein | — |
| aggregate_id | text | nein | — |
| aggregate_version | bigint | nein | — |
| payload | jsonb | nein | — |
| verified_at | timestamptz | nein | — |
| processed_at | timestamptz | ja | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### outbox_events

Scope: **company**. Datenklasse: Integrationen. Constraints: UNIQUE(event_id); index(delivered_at,available_at).

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| company_id | uuid | nein | companies(organization_id,id) |
| event_id | uuid | nein | — |
| event_type | text | nein | — |
| aggregate_id | uuid | nein | — |
| aggregate_version | bigint | nein | — |
| payload | jsonb | nein | — |
| available_at | timestamptz | nein | — |
| delivered_at | timestamptz | ja | — |
| attempts | integer | nein | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### contacts

Scope: **company**. Datenklasse: Kontakte. Constraints: email_lookup_digest HMAC mit Companysalt; keine firmenübergreifende Deduplizierung.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| company_id | uuid | nein | companies(organization_id,id) |
| kind | text | nein | — |
| display_name | text | nein | — |
| email_ciphertext | text | ja | — |
| email_lookup_digest | text | ja | — |
| phone_ciphertext | text | ja | — |
| source_id | uuid | ja | knowledge_sources(organization_id,company_id,id) |
| processing_basis | text | nein | — |
| lifecycle_state | text | nein | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### contact_permissions

Scope: **company**. Datenklasse: Kontakte. Constraints: status documented/withdrawn/unverified; Basis allein reicht nicht für Versand.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| company_id | uuid | nein | companies(organization_id,id) |
| contact_id | uuid | nein | contacts(organization_id,company_id,id) |
| channel | text | nein | — |
| purpose | text | nein | — |
| basis | text | nein | — |
| status | text | nein | — |
| evidence_reference | text | nein | — |
| captured_at | timestamptz | nein | — |
| expires_at | timestamptz | ja | — |
| withdrawn_at | timestamptz | ja | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### suppression_entries

Scope: **company**. Datenklasse: Sperrliste. Constraints: UNIQUE(company_id,channel,recipient_digest); nur erforderlicher Sperrnachweis bleibt.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| company_id | uuid | nein | companies(organization_id,id) |
| channel | text | nein | — |
| recipient_digest | text | nein | — |
| reason | text | nein | — |
| effective_at | timestamptz | nein | — |
| evidence_reference | text | ja | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### leads

Scope: **company**. Datenklasse: Leads. Constraints: UNIQUE(company_id,dedupe_key); status new/reviewed/qualified/disqualified/converted/closed.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| company_id | uuid | nein | companies(organization_id,id) |
| contact_id | uuid | nein | contacts(organization_id,company_id,id) |
| campaign_id | uuid | ja | campaigns(organization_id,company_id,id) |
| tracking_link_id | uuid | ja | tracking_links(organization_id,company_id,id) |
| status | text | nein | — |
| request | jsonb | nein | — |
| assigned_user_id | uuid | ja | users.id |
| source_kind | text | nein | — |
| dedupe_key | text | nein | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### lead_scores

Scope: **company**. Datenklasse: Leads. Constraints: score 0..100 oder null; coverage 0..1; unveränderlicher Bewertungssnapshot.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| company_id | uuid | nein | companies(organization_id,id) |
| lead_id | uuid | nein | leads(organization_id,company_id,id) |
| scoring_version | text | nein | — |
| score | smallint | ja | — |
| coverage | numeric(5,4) | nein | — |
| reasons | jsonb | nein | — |
| missing_fields | jsonb | nein | — |
| reviewed_by | uuid | ja | users.id |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### opportunities

Scope: **company**. Datenklasse: Chancen. Constraints: stage open/qualified/quote_requested/won/lost; keine Umsatzbuchung.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| company_id | uuid | nein | companies(organization_id,id) |
| lead_id | uuid | nein | leads(organization_id,company_id,id) |
| stage | text | nein | — |
| expected_value_micros | bigint | ja | — |
| currency | char(3) | ja | — |
| owner_user_id | uuid | ja | users.id |
| outcome_reason | text | ja | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### contact_activities

Scope: **company**. Datenklasse: Kontaktverlauf. Constraints: kind note/call/email/meeting/followup; Aktionen mit Versandbeleg verknüpfen.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| company_id | uuid | nein | companies(organization_id,id) |
| contact_id | uuid | nein | contacts(organization_id,company_id,id) |
| opportunity_id | uuid | ja | opportunities(organization_id,company_id,id) |
| kind | text | nein | — |
| occurred_at | timestamptz | nein | — |
| direction | text | nein | — |
| external_action_id | uuid | ja | external_actions(organization_id,company_id,id) |
| summary | text | ja | — |
| due_at | timestamptz | ja | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### commercial_references

Scope: **company**. Datenklasse: Kaufmännische Referenzen. Constraints: UNIQUE(company_id,system_key,object_type,external_id); quote/order/invoice/payment/cost; kein zweites Rechnungsbuch.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| company_id | uuid | nein | companies(organization_id,id) |
| opportunity_id | uuid | ja | opportunities(organization_id,company_id,id) |
| system_key | text | nein | — |
| external_id | text | nein | — |
| object_type | text | nein | — |
| object_version | bigint | nein | — |
| source_updated_at | timestamptz | nein | — |
| values_snapshot | jsonb | nein | — |
| test_data | boolean | nein | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### budgets

Scope: **company**. Datenklasse: Finanzen. Constraints: limit>=0; end>start; scope und Hierarchie per Constrainttrigger; zyklusfrei.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| company_id | uuid | nein | companies(organization_id,id) |
| parent_budget_id | uuid | ja | budgets(organization_id,company_id,id) |
| scope_kind | text | nein | — |
| scope_id | uuid | ja | — |
| category | text | nein | — |
| currency | char(3) | nein | — |
| limit_micros | bigint | nein | — |
| period_start | timestamptz | nein | — |
| period_end | timestamptz | nein | — |
| mode | text | nein | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### budget_reservations

Scope: **company**. Datenklasse: Finanzen. Constraints: UNIQUE(company_id,logical_operation_id); amount>=0; reserved/settled/released/unknown.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| company_id | uuid | nein | companies(organization_id,id) |
| job_step_id | uuid | nein | job_steps(organization_id,company_id,id) |
| logical_operation_id | text | nein | — |
| amount_micros | bigint | nein | — |
| currency | char(3) | nein | — |
| state | text | nein | — |
| provider_reference | text | ja | — |
| reconciled_at | timestamptz | ja | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### reservation_allocations

Scope: **company**. Datenklasse: Finanzen. Constraints: UNIQUE(reservation_id,budget_id); gleiche Währung; dient Limitprüfung, nicht Kostenaddition.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| company_id | uuid | nein | companies(organization_id,id) |
| reservation_id | uuid | nein | budget_reservations(organization_id,company_id,id) |
| budget_id | uuid | nein | budgets(organization_id,company_id,id) |
| amount_micros | bigint | nein | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### cost_events

Scope: **company**. Datenklasse: Finanzen. Constraints: UNIQUE(company_id,provider,provider_usage_key); accrued/confirmed/reversed; Gegenbuchung statt Mutation.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| company_id | uuid | nein | companies(organization_id,id) |
| job_run_id | uuid | ja | job_runs(organization_id,company_id,id) |
| campaign_id | uuid | ja | campaigns(organization_id,company_id,id) |
| reservation_id | uuid | ja | budget_reservations(organization_id,company_id,id) |
| provider | text | nein | — |
| provider_usage_key | text | nein | — |
| category | text | nein | — |
| amount_micros | bigint | nein | — |
| currency | char(3) | nein | — |
| observed_at | timestamptz | nein | — |
| state | text | nein | — |
| original_amount | numeric(20,6) | ja | — |
| original_currency | char(3) | ja | — |
| fx_rate | numeric(20,10) | ja | — |
| fx_source | text | ja | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### cost_allocations

Scope: **company**. Datenklasse: Finanzen. Constraints: UNIQUE(cost_event_id,budget_id); Budgethierarchie nicht als Gesamtausgabe mehrfach summieren.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| company_id | uuid | nein | companies(organization_id,id) |
| cost_event_id | uuid | nein | cost_events(organization_id,company_id,id) |
| budget_id | uuid | nein | budgets(organization_id,company_id,id) |
| amount_micros | bigint | nein | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### metric_observations

Scope: **company**. Datenklasse: Metriken. Constraints: UNIQUE(company_id,source_key,source_record_id,metric_key); null=unbekannt.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| company_id | uuid | nein | companies(organization_id,id) |
| campaign_id | uuid | ja | campaigns(organization_id,company_id,id) |
| channel_id | uuid | ja | company_channels(organization_id,company_id,id) |
| metric_key | text | nein | — |
| value | numeric(24,8) | ja | — |
| unit | text | nein | — |
| period_start | timestamptz | nein | — |
| period_end | timestamptz | nein | — |
| source_key | text | nein | — |
| source_record_id | text | nein | — |
| freshness | text | nein | — |
| test_data | boolean | nein | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### attribution_events

Scope: **company**. Datenklasse: Tracking. Constraints: UNIQUE(company_id,external_key); keine Fingerprints oder PII in URL.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| company_id | uuid | nein | companies(organization_id,id) |
| campaign_id | uuid | ja | campaigns(organization_id,company_id,id) |
| tracking_link_id | uuid | ja | tracking_links(organization_id,company_id,id) |
| lead_id | uuid | ja | leads(organization_id,company_id,id) |
| event_kind | text | nein | — |
| occurred_at | timestamptz | nein | — |
| evidence | jsonb | nein | — |
| consent_state | text | nein | — |
| external_key | text | nein | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### attribution_credits

Scope: **company**. Datenklasse: Attribution. Constraints: Summe Gewichte je Outcome/Modell <=1, Rest unattributed; keine Geldverdopplung.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| company_id | uuid | nein | companies(organization_id,id) |
| commercial_reference_id | uuid | nein | commercial_references(organization_id,company_id,id) |
| campaign_id | uuid | ja | campaigns(organization_id,company_id,id) |
| model_version | text | nein | — |
| weight | numeric(8,7) | nein | — |
| evidence | jsonb | nein | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### reports

Scope: **company**. Datenklasse: Berichte. Constraints: Readmodell neu berechenbar; Scope bleibt Firma.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| company_id | uuid | nein | companies(organization_id,id) |
| kind | text | nein | — |
| period_start | timestamptz | nein | — |
| period_end | timestamptz | nein | — |
| schema_version | integer | nein | — |
| content | jsonb | nein | — |
| source_versions | jsonb | nein | — |
| generated_at | timestamptz | nein | — |
| test_data | boolean | nein | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### audit_logs

Scope: **company**. Datenklasse: Audit. Constraints: INSERT-only aus Fachservice; kein Klartextkontakt, Prompt oder Token.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| company_id | uuid | nein | companies(organization_id,id) |
| actor_kind | text | nein | — |
| actor_id | text | nein | — |
| action | text | nein | — |
| subject_type | text | nein | — |
| subject_id | text | nein | — |
| outcome | text | nein | — |
| correlation_id | uuid | nein | — |
| metadata | jsonb | nein | — |
| occurred_at | timestamptz | nein | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### evaluation_runs

Scope: **company**. Datenklasse: Qualität. Constraints: Testdaten isolieren; aktive Version nur bei bestandenen Gates ändern.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| company_id | uuid | nein | companies(organization_id,id) |
| candidate_type | text | nein | — |
| candidate_reference | text | nein | — |
| dataset_version | text | nein | — |
| metrics | jsonb | nein | — |
| safety_pass | boolean | nein | — |
| approved_by | uuid | ja | users.id |
| evidence_reference | text | nein | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### service_principals

Scope: **company**. Datenklasse: Berechtigungen. Constraints: UNIQUE(token_digest); Jarvis und kaufmännischer Adapter getrennte Identitäten.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| company_id | uuid | nein | companies(organization_id,id) |
| name | text | nein | — |
| token_digest | text | nein | — |
| scopes | jsonb | nein | — |
| expires_at | timestamptz | nein | — |
| revoked_at | timestamptz | ja | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### data_lifecycle_requests

Scope: **company**. Datenklasse: Datenschutz. Constraints: export/erase/restrict; Identität und Verantwortlichkeit vor Vollzug prüfen.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| company_id | uuid | nein | companies(organization_id,id) |
| request_type | text | nein | — |
| subject_reference | text | nein | — |
| requested_by | text | nein | — |
| verified_at | timestamptz | ja | — |
| due_at | timestamptz | nein | — |
| state | text | nein | — |
| execution_evidence | jsonb | ja | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### entitlements

Scope: **company**. Datenklasse: Produktrechte. Constraints: UNIQUE(company_id,feature_key,valid_from); Pilot ohne Rechnung verwendbar.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| company_id | uuid | nein | companies(organization_id,id) |
| plan_version_id | uuid | ja | plan_versions.id |
| feature_key | text | nein | — |
| quantity_limit | bigint | ja | — |
| valid_from | timestamptz | nein | — |
| valid_until | timestamptz | ja | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### plan_versions

Scope: **global**. Datenklasse: Tarifkonfiguration. Constraints: UNIQUE(plan_code,version); draft/validated/retired; produktive Tarife erst M4.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| plan_code | text | nein | — |
| version | integer | nein | — |
| service_model | text | nein | — |
| components | jsonb | nein | — |
| status | text | nein | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### usage_meters

Scope: **company**. Datenklasse: Verbrauch. Constraints: UNIQUE(company_id,meter_key,logical_event_key); append-only; keine produktive Rechnung in M1.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| company_id | uuid | nein | companies(organization_id,id) |
| meter_key | text | nein | — |
| logical_event_key | text | nein | — |
| quantity | numeric(20,6) | nein | — |
| unit | text | nein | — |
| occurred_at | timestamptz | nein | — |
| evidence_reference | text | nein | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### idempotency_records

Scope: company. UNIQUE(organization_id,company_id,id); UNIQUE(company_id,principal_id,route_key,request_key); in_progress/completed/unknown; gleicher Key mit anderem Digest = 409. Persistente HTTP-Mutationsdedupe; 7-Tage-Pilotaufbewahrung. Publicforms verwenden festen servergebundenen Principal, Schutz/Rate-Limits zusätzlich.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| company_id | uuid | nein | companies(organization_id,id) |
| principal_id | text | nein | — |
| route_key | text | nein | — |
| request_key | text | nein | — |
| request_digest | char(64) | nein | — |
| response_reference | text | ja | — |
| state | text | nein | — |
| expires_at | timestamptz | nein | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### external_object_mappings

Scope: company. UNIQUE(company_id,integration_id,object_type,external_id); UNIQUE(company_id,integration_id,object_type,local_object_id); Objekttyp und lokale ID per Fachservice/Constrainttrigger prüfen.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| company_id | uuid | nein | companies(organization_id,id) |
| integration_id | uuid | nein | integrations(organization_id,company_id,id) |
| object_type | text | nein | — |
| local_object_id | uuid | nein | — |
| external_id | text | nein | — |
| source_of_truth | text | nein | — |
| source_version | bigint | nein | — |
| field_ownership | jsonb | nein | — |
| last_synced_at | timestamptz | ja | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### organization_budget_limits

Scope: org. UNIQUE(organization_id,id); limit_micros>=0; period_end>period_start; nur explizites organization.budget.manage darf erhöhen; keine Firmeninhalte durch Orgrolle offenlegen.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| category | text | nein | — |
| currency | char(3) | nein | — |
| limit_micros | bigint | nein | — |
| period_start | timestamptz | nein | — |
| period_end | timestamptz | nein | — |
| mode | text | nein | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### organization_reservation_allocations

Scope: company. UNIQUE(organization_budget_id,reservation_id); gleiche Buchungswährung; limitzeile und Firmenbudgets in derselben Transaktion sperren.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| company_id | uuid | nein | companies(organization_id,id) |
| organization_budget_id | uuid | nein | organization_budget_limits(organization_id,id) |
| reservation_id | uuid | nein | budget_reservations(organization_id,company_id,id) |
| amount_micros | bigint | nein | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### organization_cost_allocations

Scope: company. UNIQUE(organization_budget_id,cost_event_id); reine Limitzuordnung, keine zweite Ausgabe.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| company_id | uuid | nein | companies(organization_id,id) |
| organization_budget_id | uuid | nein | organization_budget_limits(organization_id,id) |
| cost_event_id | uuid | nein | cost_events(organization_id,company_id,id) |
| amount_micros | bigint | nein | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

### webhook_deliveries

Scope: company. UNIQUE(outbox_event_id,integration_id,attempt); pending/acknowledged/retry/dead_letter; pro Empfänger eigener Zustellstand.

| Feld | Typ | Nullable | Referenz / Vorgabe |
| --- | --- | --- | --- |
| id | uuid | nein | PK |
| organization_id | uuid | nein | organizations.id |
| company_id | uuid | nein | companies(organization_id,id) |
| outbox_event_id | uuid | nein | outbox_events(organization_id,company_id,id) |
| integration_id | uuid | nein | integrations(organization_id,company_id,id) |
| attempt | integer | nein | — |
| state | text | nein | — |
| next_attempt_at | timestamptz | ja | — |
| http_status | integer | ja | — |
| last_error_class | text | ja | — |
| acknowledged_at | timestamptz | ja | — |
| created_at | timestamptz | nein | now() |
| updated_at | timestamptz | nein | now() |
| row_version | bigint | nein | 1 |

## Datenhoheit und Lebenszyklen

| Information | Führende Quelle | Lokale Speicherung | Vorgesehener Lebenszyklus, vor Echtdaten zu bestätigen |
| --- | --- | --- | --- |
| Authentifizierung | Supabase Auth | Userprofil/Referenz | Sperrung sofort, Accountlöschung nach Prozess |
| Firmenprofil, Strategie, Kampagne | Marketing OS | Vollständig/versioniert | Vertragsdauer; danach Export/Löschplan |
| Kontakte und Einwilligungen | Je Company genau festgelegtes CRM | Minimaler Kontakt plus Nachweis | Zweckgebunden; Review inaktiver Leads nach 180 Tagen als Vorschlag |
| Angebote, Auftrag, Rechnung, Zahlung, direkte Kosten | Kaufmännisches OS | ID, Version, bestätigte Summen als Readmodell | Keine zweite rechtliche Buchhaltung; Quelle bestimmt Korrekturen |
| Providerpost und tatsächliche Auslieferung | Plattform | Externe ID, Version, Beleg/Readmodell | Synchronisation; Löschung/Deaktivierung prüfen |
| Originalmedien und freigegebene Versionen | Marketing OS Storage | Eigene Datei plus Rechte | Rechteablauf sperrt neue Veröffentlichung; Retention nach Kampagnenzweck |
| Modellprompt-/Toolpayloads | Kurzlebiger Debug-/Belegkontext | Redigierte Referenz statt standardmäßig Volltext | Pilotvorschlag 7 Tage Debug, keine Kundensecrets |
| Nutzungs-/Kosten-/Auditmetadaten | Eigene Ledger | Append-only mit wenig personenbezogenen Daten | Vorschlag 12 Monate Betrieb; gesetzliche/vertragliche Nachweise gesondert |
| Sperrlisten | Marketing OS/führendes CRM abgestimmt | Minimaler recipient_digest und Widerspruchsnachweis | Solange erforderlich, um erneute Ansprache zu verhindern |
| Backups | Betreiber | Verschlüsselte getrennte Kopien | Pilotvorschlag 30 Tage; Löschjournal bei Restore erneut anwenden |

Die Fristen sind **Produktvorschläge, keine behaupteten gesetzlichen Pflichtfristen**. Verantwortlicher bestätigt Datenklasse, Zweck und Löschfrist vor Produktivbetrieb. Personenlöschung betrifft Suchindex, ContextSnapshots, Storagevarianten, Exporte, Reports und Anbieterdateien. Aufbewahrungspflichten/Sperrnachweis separat begründen; pauschale Löschung sämtlicher Auditbelege ist nicht der Standard.

## Migrationsregeln

Expand–migrate–contract: erst additive Tabellen/Felder/Indizes, kompatible Web-/Worker-Version, geprüfter Backfill mit Checkpoint, danach alte Felder erst in späterem Release entfernen. Keine destruktive Änderung ohne Backup/Restorebeleg und konkrete Freigabe. Datenkorrekturen über versionierte Migration mit Dry-run-Zählung. Im Pilot keine automatische Migration laufender alter Workflowversionen.
