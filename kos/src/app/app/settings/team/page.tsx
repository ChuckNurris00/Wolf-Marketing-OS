import { requireCompany, can } from "@/lib/context";
import { createClient } from "@/lib/supabase/server";
import { Button, Card, Field, Notice, PageHeader, Table, inputClass, td } from "@/components/ui";
import { grantAccess, revokeAccess } from "../../actions";
import type { Row } from "@/lib/types";

export const metadata = { title: "Team & Rechte" };
const ROLES: [string, string][] = [
  ["admin", "Administrator – alles außer Organisation"],
  ["operations", "Auftragsabwicklung – Kunden, Kalkulation, Angebote, Aufträge, Nachweise"],
  ["accounting", "Buchhaltung – Rechnungen, Zahlungen, Stornos"],
  ["reviewer", "Freigabe-Prüfer – Freigaben und Abnahmen entscheiden"],
  ["viewer", "Lesend"],
];

export default async function Team() {
  const ctx = await requireCompany();
  const sb = await createClient();
  const { data } = await sb.from("company_memberships").select("id, user_id, status, roles(code, label), users(display_name)")
    .eq("company_id", ctx.company.id).order("created_at");
  const admin = can(ctx, "company.admin");
  return (
    <>
      <PageHeader title="Team & Rechte" sub="Wer darf in dieser Firma was. Gilt gemeinsam für Kaufmännisches OS und Marketing & Sales OS (gleiches Konto)." />
      <div className="mb-5"><Notice>Der letzte aktive Inhaber einer Firma kann nicht entfernt werden, damit das System nie handlungsunfähig wird (KOS-006). Rechte erweitert nur ein Mensch mit Verwaltungsrecht, nie die KI.</Notice></div>
      <Card>
        <Table head={["Person", "Rolle", "Status", ""]}>
          {((data ?? []) as Row[]).map((m) => (
            <tr key={m.id}><td className={td}>{m.users?.display_name}</td><td className={td}>{m.roles?.label}</td><td className={td}>{m.status}</td>
              <td className={td}>{admin && m.user_id !== ctx.userId && m.status === "active" && m.roles?.code !== "owner" &&
                <form action={revokeAccess}><input type="hidden" name="user_id" value={m.user_id} /><Button variant="ghost" className="!px-2 !py-1 text-[13px] text-err">Entziehen</Button></form>}</td></tr>
          ))}
        </Table>
      </Card>
      {admin && <Card title="Zugriff erteilen" className="mt-5">
        <form action={grantAccess} className="grid gap-3 md:grid-cols-3">
          <Field label="E-Mail (Person muss registriert sein)"><input name="email" type="email" required className={inputClass} /></Field>
          <Field label="Rolle"><select name="role" className={inputClass}>{ROLES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
          <div className="flex items-end"><Button>Erteilen</Button></div>
        </form>
      </Card>}
    </>
  );
}
