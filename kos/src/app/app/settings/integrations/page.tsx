import { cookies, headers } from "next/headers";
import { requireCompany, can } from "@/lib/context";
import { createClient } from "@/lib/supabase/server";
import { Badge, Button, Card, Field, Notice, PageHeader, Table, inputClass, td } from "@/components/ui";
import { dt } from "@/lib/format";
import { createApiKey, revokeApiKey } from "../../actions";
import type { Row } from "@/lib/types";

export const metadata = { title: "Schnittstellen" };

export default async function Integrations() {
  const ctx = await requireCompany();
  const sb = await createClient();
  const admin = can(ctx, "kos.admin");
  const store = await cookies();
  const fresh = store.get("kos_new_key")?.value;
  const created = fresh ? (JSON.parse(fresh) as { connection_id: string; api_key: string; webhook_secret: string }) : null;
  const h = await headers();
  const host = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
  const [keys, inbox] = await Promise.all([
    admin ? sb.from("kos_api_keys").select("*").eq("company_id", ctx.company.id).order("created_at", { ascending: false }) : Promise.resolve({ data: [] }),
    admin ? sb.from("kos_inbox").select("event_type, outcome, test_data, received_at").eq("company_id", ctx.company.id).order("received_at", { ascending: false }).limit(10) : Promise.resolve({ data: [] }),
  ]);
  return (
    <>
      <PageHeader title="Schnittstellen" sub="Eigenständige Systeme, die über Ereignisse zusammenarbeiten (KOS-030): Marketing & Sales OS, später Personal Jarvis und Buchhaltung" />
      {!admin && <Notice tone="warn">Nur Inhaber/Administratoren verwalten Schnittstellen.</Notice>}
      {created && <div className="mb-5"><Notice tone="ok">
        <div className="font-medium">Neue Verbindung – jetzt sicher übertragen, wird nicht erneut angezeigt:</div>
        <dl className="mt-2 grid gap-1 font-mono text-[13px]">
          <div>connectionId: {created.connection_id}</div><div>API-Key (Bearer): {created.api_key}</div><div>Webhook-Secret (HMAC): {created.webhook_secret}</div>
        </dl></Notice></div>}
      <Card title="Endpunkte (Vertrag v1.0 des Marketing & Sales OS)">
        <ul className="space-y-1.5 font-mono text-[13px]">
          <li>POST {host}/webhooks/v1/&#123;connectionId&#125;/events <span className="font-sans text-muted">– eingehend, X-OS-Timestamp + X-OS-Signature (HMAC-SHA256), ±300 s</span></li>
          <li>GET {host}/api/v1/events?after=&lt;cursor&gt; <span className="font-sans text-muted">– Ereignisse abholen (Bearer)</span></li>
          <li>POST {host}/api/v1/intake <span className="font-sans text-muted">– Anfrage mit Kundendaten übergeben (Bearer)</span></li>
          <li>GET {host}/api/v1/status?external_ref=… <span className="font-sans text-muted">– Angebots-/Auftragsstatus zu einer Anfrage (Bearer)</span></li>
        </ul>
      </Card>
      {admin && <>
        <Card title="Verbindungen" className="mt-5">
          <Table head={["Bezeichnung", "Schlüssel", "Angelegt", "Zuletzt genutzt", ""]}>
            {((keys.data ?? []) as Row[]).map((k) => (
              <tr key={k.id}><td className={td}>{k.label}</td><td className={`${td} font-mono text-[13px]`}>{k.key_prefix}…</td><td className={td}>{dt(k.created_at)}</td>
                <td className={td}>{dt(k.last_used_at)}</td>
                <td className={td}>{k.revoked_at ? <Badge>gesperrt</Badge> : <form action={revokeApiKey}><input type="hidden" name="id" value={k.id} /><Button variant="ghost" className="!px-2 !py-1 text-[13px] text-err">Sperren</Button></form>}</td></tr>
            ))}
          </Table>
          <form action={createApiKey} className="mt-4 flex flex-wrap items-end gap-3">
            <Field label="Bezeichnung"><input name="label" defaultValue="Marketing & Sales OS" className={inputClass} /></Field>
            <Button>Verbindung anlegen</Button>
          </form>
        </Card>
        <Card title="Eingang (letzte Ereignisse)" className="mt-5">
          <Table head={["Typ", "Ergebnis", "Test", "Zeit"]}>
            {((inbox.data ?? []) as Row[]).map((e, i) => <tr key={i}><td className={td}>{e.event_type}</td><td className={td}>{e.outcome}</td><td className={td}>{e.test_data ? "ja" : "nein"}</td><td className={td}>{dt(e.received_at)}</td></tr>)}
          </Table>
        </Card>
      </>}
    </>
  );
}
