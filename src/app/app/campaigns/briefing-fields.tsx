import { Field, inputClass } from "@/components/ui";

type B = Record<string, string | undefined>;

/** Briefingfelder gemaess Pilotanforderung. Unbekanntes bleibt leer und wird als offen angezeigt. */
export function BriefingFields({ b = {}, audience = "" }: { b?: B; audience?: string }) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Field label="Zielgebiet" hint="z. B. Daimlerstraße, Sankt Augustin – keine Personenlisten">
        <input name="area" defaultValue={b.area} className={inputClass} />
      </Field>
      <Field label="Zielgruppe"><input name="audience" defaultValue={audience} className={inputClass} placeholder="z. B. Eigentümer von Häusern mit Flachdach" /></Field>
      <Field label="Verifiziertes Angebot" hint="Nur bestätigte Leistungen, keine Preis-/Ertragszusagen">
        <textarea name="offer" defaultValue={b.offer} rows={2} className={inputClass} />
      </Field>
      <Field label="Gewünschte Handlung"><input name="target_action" defaultValue={b.target_action ?? "Beratung zur möglichen PV-Nutzung eines Flachdachs anfragen"} className={inputClass} /></Field>
      <Field label="Auflage / Verteilmenge" hint="Unbekannt? Leer lassen."><input name="quantity" defaultValue={b.quantity} className={inputClass} /></Field>
      <Field label="Verteilteam"><input name="distribution_team" defaultValue={b.distribution_team} className={inputClass} /></Field>
      <Field label="Freigabe verantwortlich"><input name="approval_owner" defaultValue={b.approval_owner} className={inputClass} /></Field>
      <Field label="Erlaubte Aussagen & Quellen"><textarea name="allowed_claims" defaultValue={b.allowed_claims} rows={2} className={inputClass} /></Field>
      <div className="md:col-span-2">
        <Field label="Offene Fragen"><textarea name="open_questions" defaultValue={b.open_questions ?? "Haushaltszahl und Dachbestand nicht geprüft; Auflage, Budget und Zeitraum offen."} rows={2} className={inputClass} /></Field>
      </div>
    </div>
  );
}
