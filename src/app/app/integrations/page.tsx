import { requireCompany } from "@/lib/context";
import { createClient } from "@/lib/supabase/server";
import { env, serverEnv } from "@/lib/env";
import { Badge, Button, Card, Field, Notice, PageHeader, Table, inputClass, td } from "@/components/ui";
import { OnceSecrets } from "@/components/once-secrets";
import { dt } from "@/lib/format";
import { createApiToken, createConnection, createTestOpportunity, revokeApiToken, setConnectionStatus } from "../os-actions";

export const metadata = { title: "Integrationen" };

const STATUS: Record<string, [string, "ok" | "err" | "info" | "neutral" | "warn"]> = {
  connected: ["verbunden", "ok"], not_connected: ["nicht verbunden", "err"], test_adapter: ["Testadapter", "warn"],
  partial: ["teilweise", "info"], cowork_only: ["nur Cowork", "info"], planned: ["geplant", "neutral"], error: ["Fehler", "err"],
};

export default async function Integrations() {
  const ctx = await requireCompany();
  const supabase = await createClient();
  const isAdmin = ctx.permissions.has("company.admin");
  const [{ data: catalog }, { data: conns }, tokens] = await Promise.all([
    supabase.from("integration_catalog").select("*").order("label"),
    supabase.from("event_connections").select("id, label, mode, outbound_url, remote_base_url, status, last_success_at, last_error, outbox_cursor, remote_cursor, created_at").eq("company_id", ctx.company.id).order("created_at"),
    supabase.rpc("list_api_tokens", { p_org: ctx.company.organization_id }),
  ]);
  const se = serverEnv();
  // Laufzeitstatus aus der tatsächlichen Konfiguration überschreibt den Katalogstatus (keine grünen Platzhalter)
  const runtime: Record<string, [string, string]> = {
    anthropic: se.anthropicKey ? ["connected", `Modell ${se.anthropicModel}`] : ["not_connected", "ANTHROPIC_API_KEY fehlt – KI-Aufträge werden blockiert"],
    supabase: se.serviceKey ? ["connected", "Datenbank, Auth, Speicher; Worker-Schlüssel gesetzt"] : ["partial", "Datenbank aktiv; SUPABASE_SECRET_KEY für Worker fehlt"],
    commercial_os: (conns ?? []).some((c) => c.mode === "live" && c.status === "active") ? ["connected", "Live-Verbindung aktiv"] : ["test_adapter", "nur Testadapter – Live-Host des Kaufmännischen OS ausstehend"],
  };
  const tokenList = (tokens.data ?? []) as { id: string; label: string; created_at: string; last_used_at: string | null; revoked_at: string | null }[];
  const base = env.siteUrl.replace(/\/$/, "");
  return (
    <>
      <PageHeader title="Integrationen" sub="Integrationsregister mit ehrlichem Status, Schnittstelle zum Kaufmännischen OS und Jarvis-Zugang." />
      <OnceSecrets base={base} />
      <Card title="Integrationsregister" className="mt-5">
        <Table head={["System", "Funktionen", "Authentifizierung / Rechte", "Kosten / Limits", "Status"]}>
          {(catalog ?? []).map((c) => {
            const [st, note] = runtime[c.provider] ?? [c.runtime_status, c.status_note];
            return (
              <tr key={c.provider}>
                <td className={`${td} font-medium`}>{c.label}</td>
                <td className={`${td} text-[13px]`}>{(c.functions as string[]).join(", ")}</td>
                <td className={`${td} text-[13px]`}>{c.auth_method}<div className="text-muted">{c.permissions}</div></td>
                <td className={`${td} text-[13px]`}>{c.cost_model}<div className="text-muted">{c.limits}</div></td>
                <td className={td}><Badge tone={STATUS[st]?.[1] ?? "neutral"}>{STATUS[st]?.[0] ?? st}</Badge><div className="mt-1 text-[12.5px] text-muted">{note}</div></td>
              </tr>
            );
          })}
        </Table>
      </Card>

      <Card title={`Kaufmännisches OS – Verbindungen (${ctx.company.name})`} className="mt-5">
        <p className="mb-3 text-[14px] text-muted">Event-Vertrag v1.0: wir senden lead.created, lead.qualified, quote.requested; wir empfangen quote.created, order.won/lost, invoice.issued, payment.received, order.costs.updated. Signatur HMAC-SHA256, Duplikate werden erkannt.</p>
        {(conns ?? []).length ? (
          <Table head={["Verbindung", "Modus", "Ziel", "Letzter Erfolg", "Fehler", ""]}>
            {conns!.map((c) => (
              <tr key={c.id}>
                <td className={td}><strong>{c.label}</strong><div className="font-mono text-[11.5px] text-muted">{c.id}</div></td>
                <td className={td}><Badge tone={c.mode === "live" ? "ok" : "warn"}>{c.mode === "live" ? "Live" : "Testadapter"}</Badge> <Badge tone={c.status === "active" ? "info" : "neutral"}>{c.status}</Badge></td>
                <td className={`${td} text-[12.5px]`}>{c.outbound_url ?? "kein Push"}<div>{c.remote_base_url ? `Pull: ${c.remote_base_url}` : "kein Pull"}</div><div className="text-muted">Outbox-Cursor {c.outbox_cursor} · Remote-Cursor {c.remote_cursor ?? "–"}</div></td>
                <td className={`${td} tabular`}>{dt(c.last_success_at)}</td>
                <td className={`${td} text-[12.5px] text-err`}>{c.last_error ?? ""}</td>
                <td className={td}>{isAdmin && <form action={setConnectionStatus}><input type="hidden" name="id" value={c.id} /><button name="status" value={c.status === "active" ? "paused" : "active"} className="text-[13px] text-info underline">{c.status === "active" ? "pausieren" : "aktivieren"}</button></form>}</td>
              </tr>
            ))}
          </Table>
        ) : <p className="text-[14px]">Noch keine Verbindung.</p>}
        {isAdmin && (
          <div className="mt-5 grid gap-5 lg:grid-cols-2">
            <form action={createConnection} className="space-y-2 rounded-lg border border-line p-3">
              <h3 className="font-semibold">Neue Verbindung</h3>
              <Field label="Bezeichnung"><input name="label" required className={inputClass} defaultValue="Kaufmännisches OS" /></Field>
              <Field label="Modus"><select name="mode" className={inputClass}><option value="test_adapter">Testadapter (nur Testdaten)</option><option value="live">Live</option></select></Field>
              <Field label="Webhook der Gegenseite (Push, optional)" hint="https://<kos-host>/webhooks/v1/<connectionId>/events"><input name="outbound_url" type="url" pattern="https://.*" className={inputClass} /></Field>
              <Field label="Webhook-Secret der Gegenseite"><input name="outbound_secret" type="password" autoComplete="off" className={inputClass} /></Field>
              <Field label="Basis-URL der Gegenseite (Pull, optional)" hint="https://<kos-host> – wir rufen /api/v1/events?after= ab"><input name="remote_base_url" type="url" pattern="https://.*" className={inputClass} /></Field>
              <Field label="API-Key der Gegenseite (Bearer)"><input name="remote_token" type="password" autoComplete="off" className={inputClass} /></Field>
              <Button type="submit">Verbindung anlegen</Button>
              <p className="text-[12.5px] text-muted">Geheimnisse werden ausschließlich im Supabase Vault gespeichert; unser Pull-Token nur als Hash.</p>
            </form>
            <form action={createTestOpportunity} className="space-y-2 rounded-lg border border-warn/30 bg-warn-soft/40 p-3">
              <h3 className="font-semibold">Testadapter</h3>
              <p className="text-[13.5px]">Legt einen klar gekennzeichneten Testvorgang an. Dort können Sie Antworten des Kaufmännischen OS (Angebot, Auftrag, Rechnung, Zahlung, Kosten) simulieren und den gesamten Ablauf bis ins Controlling prüfen. Testdaten fließen nicht in Kennzahlen ein, außer „mit Testdaten“ ist gewählt.</p>
              <Field label="Titel"><input name="title" className={inputClass} defaultValue="Testvorgang Schnittstelle" /></Field>
              <Button type="submit" variant="secondary">Testvorgang anlegen</Button>
            </form>
          </div>
        )}
      </Card>

      <Card title="Jarvis-Schnittstelle" className="mt-5">
        <p className="mb-3 text-[14px]">Personal Jarvis ruft mit einem Token <code className="rounded bg-bg px-1">GET {base}/api/v1/jarvis/status?company=&lt;slug&gt;</code> ab: Leads, Vertrieb, Kosten, offene Freigaben, kritische Punkte und den letzten Bericht je Firma. Nur lesend.</p>
        {tokens.error ? <p className="text-[13.5px] text-muted">Tokens verwalten nur Organisations-Admins.</p> : (
          <>
            {tokenList.length > 0 && (
              <Table head={["Token", "Erstellt", "Zuletzt genutzt", "Status", ""]}>
                {tokenList.map((t) => <tr key={t.id}><td className={td}>{t.label}</td><td className={`${td} tabular`}>{dt(t.created_at)}</td><td className={`${td} tabular`}>{dt(t.last_used_at)}</td><td className={td}>{t.revoked_at ? <Badge tone="err">widerrufen</Badge> : <Badge tone="ok">aktiv</Badge>}</td><td className={td}>{!t.revoked_at && <form action={revokeApiToken}><input type="hidden" name="id" value={t.id} /><button className="text-[13px] text-err underline">widerrufen</button></form>}</td></tr>)}
              </Table>
            )}
            <form action={createApiToken} className="mt-3 flex gap-2"><input name="label" defaultValue="Personal Jarvis" className="rounded-lg border border-line px-2 py-1.5 text-[14px]" /><Button type="submit" variant="secondary">Token erstellen</Button></form>
          </>
        )}
      </Card>
    </>
  );
}
