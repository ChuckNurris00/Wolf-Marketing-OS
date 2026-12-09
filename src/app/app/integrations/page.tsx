import { requireCompany } from "@/lib/context";
import { serverEnv } from "@/lib/env";
import { Badge, Card, PageHeader, Table, td } from "@/components/ui";

export const metadata = { title: "Integrationen" };

export default async function Integrations() {
  await requireCompany();
  const env = serverEnv();
  const rows: { name: string; purpose: string; state: "verbunden" | "nicht verbunden" | "manuell" | "geplant"; note: string }[] = [
    { name: "Supabase (Datenbank, Auth)", purpose: "Daten, Anmeldung, Mandantentrennung", state: "verbunden", note: "Region Frankfurt (eu-central-1)" },
    { name: "Anthropic Claude API", purpose: "KI-Textentwürfe", state: env.anthropicKey ? "verbunden" : "nicht verbunden", note: env.anthropicKey ? `Modell ${env.anthropicModel}` : "API-Key fehlt – KI-Aufträge werden blockiert" },
    { name: "Cloud-Worker", purpose: "Hintergrundaufträge", state: env.workerSecret && env.serviceKey ? "verbunden" : "nicht verbunden", note: "Minütlicher Tick per Supabase pg_cron" },
    { name: "Druckerei", purpose: "Flyerdruck", state: "manuell", note: "PDF-Export, Bestellung und Kostenbeleg manuell" },
    { name: "Personal Jarvis", purpose: "Managementbericht", state: "geplant", note: "Vertrag vorbereitet, kein Endpunkt bestätigt" },
    { name: "Kaufmännisches OS", purpose: "Umsatz, Aufträge", state: "geplant", note: "Umsatz wird bis zur Anbindung nicht angezeigt" },
    { name: "Social/Ads-Plattformen", purpose: "Veröffentlichung", state: "geplant", note: "Ab Release M2, App-Reviews nötig" },
    { name: "Make", purpose: "Einzelintegrationen", state: "geplant", note: "Nur als Adapter, nicht als Zustandsmaschine" },
  ];
  const tone = { "verbunden": "ok", "nicht verbunden": "err", "manuell": "info", "geplant": "neutral" } as const;
  return (
    <>
      <PageHeader title="Integrationen" sub="Ehrlicher Verbindungsstatus – keine grünen Platzhalter" />
      <Card>
        <Table head={["System", "Zweck", "Status", "Hinweis"]}>
          {rows.map((r) => (
            <tr key={r.name}><td className={`${td} font-medium`}>{r.name}</td><td className={td}>{r.purpose}</td>
              <td className={td}><Badge tone={tone[r.state]}>{r.state}</Badge></td><td className={td}>{r.note}</td></tr>
          ))}
        </Table>
      </Card>
    </>
  );
}
