"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { registerMedia } from "@/app/app/os-actions";
import { inputClass } from "@/components/ui";

const MAX = 50 * 1024 * 1024;

async function sha256(file: File) {
  const buf = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Direkter Upload in den privaten Bucket (Pfad beginnt mit der Firmen-ID, Storage-RLS prüft), danach Registrierung. */
export function MediaUpload({ companyId, campaigns }: { companyId: string; campaigns: { id: string; name: string }[] }) {
  const router = useRouter();
  const [state, setState] = useState<{ busy: boolean; msg?: string; err?: boolean }>({ busy: false });

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const file = fd.get("file");
    if (!(file instanceof File) || !file.size) return setState({ busy: false, msg: "Bitte eine Datei wählen", err: true });
    if (file.size > MAX) return setState({ busy: false, msg: "Datei größer als 50 MB", err: true });
    setState({ busy: true, msg: "Lade hoch …" });
    try {
      const hash = await sha256(file);
      const safe = file.name.normalize("NFKD").replace(/[^\w.\-]+/g, "_").slice(-120);
      const path = `${companyId}/${new Date().toISOString().slice(0, 10)}/${hash.slice(0, 12)}-${safe}`;
      const sb = createBrowserSupabase();
      const { error } = await sb.storage.from("media").upload(path, file, { contentType: file.type, upsert: false });
      if (error && !/exists/i.test(error.message)) throw new Error(error.message);
      const r = await registerMedia({
        path, fileName: file.name, mimeType: file.type, size: file.size, sha256: hash,
        campaignId: String(fd.get("campaign_id") ?? ""), tags: String(fd.get("tags") ?? ""),
        rightsOwner: String(fd.get("rights_owner") ?? ""), license: String(fd.get("license") ?? ""), rightsNote: String(fd.get("rights_note") ?? ""),
      });
      if (!r.ok) throw new Error(r.error);
      form.reset();
      setState({ busy: false, msg: r.duplicate ? "Hochgeladen – identische Datei war bereits in der Bibliothek" : "Hochgeladen – Rechte prüfen und freigeben" });
      router.refresh();
    } catch (err) {
      setState({ busy: false, msg: `Upload fehlgeschlagen: ${err instanceof Error ? err.message : String(err)}`, err: true });
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-3 md:grid-cols-3">
      <label className="block"><span className="mb-1 block text-[13.5px] font-medium">Datei (max. 50 MB)</span>
        <input type="file" name="file" required accept="image/png,image/jpeg,image/webp,image/gif,video/*,audio/*,application/pdf" className={inputClass} /></label>
      <label className="block"><span className="mb-1 block text-[13.5px] font-medium">Kampagne (optional)</span>
        <select name="campaign_id" className={inputClass} defaultValue=""><option value="">–</option>{campaigns.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <label className="block"><span className="mb-1 block text-[13.5px] font-medium">Schlagworte (kommagetrennt)</span><input name="tags" className={inputClass} /></label>
      <label className="block"><span className="mb-1 block text-[13.5px] font-medium">Urheber / Rechteinhaber</span><input name="rights_owner" className={inputClass} /></label>
      <label className="block"><span className="mb-1 block text-[13.5px] font-medium">Lizenz / Nutzungsrecht</span><input name="license" className={inputClass} placeholder="eigene Aufnahme, gekauft, …" /></label>
      <label className="block"><span className="mb-1 block text-[13.5px] font-medium">Hinweis (z. B. Personen abgebildet)</span><input name="rights_note" className={inputClass} /></label>
      <div className="flex items-center justify-between gap-3 md:col-span-3">
        <span className={`text-[13.5px] ${state.err ? "text-err" : "text-muted"}`} role="status">{state.msg}</span>
        <button disabled={state.busy} className="rounded-lg bg-accent px-3.5 py-2 text-[14px] font-medium text-white disabled:opacity-50">{state.busy ? "Lädt …" : "Hochladen"}</button>
      </div>
    </form>
  );
}
