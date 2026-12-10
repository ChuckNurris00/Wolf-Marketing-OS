"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

/** Erfolgs-/Fehlermeldung aus ?ok= / ?err=. Erst nach dem Mounten gerendert (kein Hydration-Konflikt nach Redirects). */
export function Flash() {
  const sp = useSearchParams();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const ok = sp.get("ok");
  const err = sp.get("err");
  if (!mounted || (!ok && !err)) return null;
  return (
    <div role="status" className={`mb-5 rounded-[10px] border px-4 py-3 text-[14px] ${err ? "border-err/30 bg-err-soft text-err" : "border-accent/30 bg-accent-soft text-accent"}`}>
      {err ?? ok}
    </div>
  );
}
