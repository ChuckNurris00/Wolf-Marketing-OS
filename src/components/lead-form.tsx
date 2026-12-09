"use client";

import { useState, useRef, useEffect } from "react";
import { PV_OPTIONS, ROOF_OPTIONS, TIMEFRAME_OPTIONS } from "@/lib/format";

const input = "w-full rounded-lg border border-[#dce3eb] bg-white px-3 py-2 text-[15px]";
const ERR: Record<string, string> = {
  name: "Bitte geben Sie Ihren Namen an.",
  email: "Bitte prüfen Sie Ihre E-Mail-Adresse.",
  privacy: "Bitte bestätigen Sie den Datenschutzhinweis.",
  rate_limited: "Gerade gehen sehr viele Anfragen ein. Bitte versuchen Sie es in einigen Minuten erneut.",
  not_found: "Diese Seite ist nicht mehr aktiv.",
  disabled: "Anfragen sind derzeit nicht möglich.",
  too_fast: "Bitte nehmen Sie sich einen Moment Zeit für das Formular.",
};

export function LeadForm({ slug, code, cta, accent, success, preview, privacyUrl }: {
  slug: string; code?: string; cta: string; accent: string; success?: string; preview?: boolean; privacyUrl?: string;
}) {
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [msg, setMsg] = useState("");
  const started = useRef<number>(0);
  useEffect(() => { started.current = Date.now(); }, []);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (preview) { setState("error"); setMsg("Vorschau: Formular ist erst nach Veröffentlichung aktiv."); return; }
    setState("sending");
    const f = new FormData(e.currentTarget);
    const payload = Object.fromEntries(f.entries());
    try {
      const res = await fetch("/api/lead", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ slug, code, elapsed_ms: Date.now() - (started.current || Date.now()), payload: {
          ...payload, privacy_ack: f.get("privacy_ack") === "on", marketing_opt_in: f.get("marketing_opt_in") === "on" } }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) { setState("done"); return; }
      setState("error"); setMsg(ERR[data.error] ?? "Die Anfrage konnte nicht gesendet werden. Bitte versuchen Sie es erneut.");
    } catch {
      setState("error"); setMsg("Keine Verbindung. Bitte versuchen Sie es erneut.");
    }
  }

  if (state === "done") {
    return <div role="status" className="rounded-lg border border-[#096b58]/30 bg-[#e3f3ef] p-4 text-[15px] text-[#096b58]">{success ?? "Vielen Dank für Ihre Anfrage!"}</div>;
  }
  return (
    <form onSubmit={submit} className="space-y-3" noValidate={false}>
      <label className="block"><span className="mb-1 block text-[14px] font-medium">Name *</span><input name="name" required maxLength={120} autoComplete="name" className={input} /></label>
      <label className="block"><span className="mb-1 block text-[14px] font-medium">E-Mail *</span><input name="email" type="email" required maxLength={200} autoComplete="email" className={input} /></label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block"><span className="mb-1 block text-[14px] font-medium">Telefon</span><input name="phone" type="tel" maxLength={40} autoComplete="tel" className={input} /></label>
        <label className="block"><span className="mb-1 block text-[14px] font-medium">PLZ</span><input name="postal_code" inputMode="numeric" pattern="[0-9]{5}" maxLength={5} autoComplete="postal-code" className={input} /></label>
      </div>
      <label className="block"><span className="mb-1 block text-[14px] font-medium">Wünschen Sie eine Beratung zur PV-Nutzung?</span>
        <select name="pv_consultation" className={input} defaultValue="">
          <option value="">Bitte wählen (freiwillig)</option>
          {PV_OPTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select></label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block"><span className="mb-1 block text-[14px] font-medium">Flachdach?</span>
          <select name="flat_roof" className={input} defaultValue="">{ROOF_OPTIONS.map(([v, l]) => <option key={l} value={v}>{l}</option>)}</select></label>
        <label className="block"><span className="mb-1 block text-[14px] font-medium">Zeitraum</span>
          <select name="timeframe" className={input} defaultValue="">{TIMEFRAME_OPTIONS.map(([v, l]) => <option key={l} value={v}>{l}</option>)}</select></label>
      </div>
      <label className="block"><span className="mb-1 block text-[14px] font-medium">Eigentümer/in des Hauses?</span>
        <select name="owner" className={input} defaultValue=""><option value="">Keine Angabe</option><option value="ja">Ja</option><option value="nein">Nein</option></select></label>
      <label className="block"><span className="mb-1 block text-[14px] font-medium">Nachricht</span><textarea name="message" rows={3} maxLength={2000} className={input} /></label>
      <div aria-hidden className="absolute left-[-9999px]"><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      <label className="flex gap-2 text-[13.5px]"><input type="checkbox" name="privacy_ack" required className="mt-1" />
        <span>Ich habe den <a href={privacyUrl ?? "#datenschutz"} className="underline">Datenschutzhinweis</a> gelesen. Meine Angaben werden zur Bearbeitung meiner Anfrage verwendet. *</span></label>
      <label className="flex gap-2 text-[13.5px]"><input type="checkbox" name="marketing_opt_in" className="mt-1" />
        <span>Optional: Ich möchte künftig Informationen per E-Mail erhalten (jederzeit widerrufbar).</span></label>
      {state === "error" && <div role="alert" className="rounded-lg border border-[#b42318]/30 bg-[#fdeceb] p-3 text-[14px] text-[#b42318]">{msg}</div>}
      <button disabled={state === "sending"} className="w-full rounded-lg px-4 py-2.5 text-[15px] font-medium text-white disabled:opacity-60" style={{ background: accent }}>
        {state === "sending" ? "Wird gesendet…" : cta}
      </button>
      <p className="text-[12px] text-[#526277]">* Pflichtfelder. Angaben zu Dach und Zeitraum sind freiwillig und helfen uns bei der Vorbereitung.</p>
    </form>
  );
}
