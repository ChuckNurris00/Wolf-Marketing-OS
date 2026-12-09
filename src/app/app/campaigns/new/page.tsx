import { requireCompany } from "@/lib/context";
import { Button, Card, Field, Notice, PageHeader, inputClass } from "@/components/ui";
import { createCampaign } from "../../actions";
import { BriefingFields } from "../briefing-fields";

export const metadata = { title: "Neue Kampagne" };

export default async function NewCampaign() {
  const ctx = await requireCompany();
  if (!ctx.permissions.has("campaign.write")) return <Notice tone="err">Keine Berechtigung, Kampagnen anzulegen.</Notice>;
  const pilot = ctx.company.slug === "wolf-smart-energy";
  return (
    <>
      <PageHeader title="Neue Kampagne" sub={ctx.company.name} />
      <form action={createCampaign}>
        <Card title="Grunddaten" className="mb-5">
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Name"><input name="name" required className={inputClass} defaultValue={pilot ? "PV-Flachdach Daimlerstraße Sankt Augustin" : ""} /></Field>
            <Field label="Ziel"><input name="objective" className={inputClass} defaultValue={pilot ? "Qualifizierte Beratungsanfragen von Eigentümern" : ""} /></Field>
            <Field label="Start"><input name="starts_at" type="date" className={inputClass} /></Field>
            <Field label="Ende"><input name="ends_at" type="date" className={inputClass} /></Field>
          </div>
        </Card>
        <Card title="Briefing" className="mb-5">
          <BriefingFields b={pilot ? { area: "Daimlerstraße, 53757 Sankt Augustin" } : {}} audience={pilot ? "Eigentümer von Häusern mit Flachdach (Selbstauskunft)" : ""} />
        </Card>
        <Button type="submit">Kampagne anlegen</Button>
      </form>
    </>
  );
}
