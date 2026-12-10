"use client";

import { useEffect, useState } from "react";
import { consumeOnce } from "@/app/app/os-actions";

/** Zeigt neu erzeugte Zugangsdaten genau einmal; der Server löscht sie beim Abruf. */
export function OnceSecrets({ base }: { base: string }) {
  const [once, setOnce] = useState<Record<string, string> | null>(null);
  useEffect(() => { consumeOnce().then((v) => { if (v) setOnce(v); }).catch(() => undefined); }, []);
  if (!once) return null;
  return (
    <div className="mb-5 rounded-[10px] border border-warn/30 bg-warn-soft px-4 py-3 text-[14px] text-warn">
      <strong>Nur einmal sichtbar – jetzt sicher ablegen (Passwortmanager):</strong>
      <ul className="mt-2 space-y-1 break-all font-mono text-[12.5px]">
        {once.connection_id && <li>Verbindungs-ID: {once.connection_id}</li>}
        {once.connection_id && <li>Webhook-URL für die Gegenseite: {base}/webhooks/v1/{once.connection_id}/events</li>}
        {once.webhook_secret && <li>Webhook-Secret (HMAC): {once.webhook_secret}</li>}
        {once.pull_token && <li>Pull-Token (Bearer für {base}/api/v1/events): {once.pull_token}</li>}
        {once.jarvis_token && <li>Jarvis-Token (Bearer für {base}/api/v1/jarvis/status): {once.jarvis_token}</li>}
      </ul>
    </div>
  );
}
