"use client";

import { useSearchParams } from "next/navigation";

export function Flash() {
  const sp = useSearchParams();
  const ok = sp.get("ok");
  const err = sp.get("err");
  if (!ok && !err) return null;
  return (
    <div role="status" className={`mb-5 rounded-[10px] border px-4 py-3 text-[14px] ${err ? "border-err/30 bg-err-soft text-err" : "border-accent/30 bg-accent-soft text-accent"}`}>
      {err ?? ok}
    </div>
  );
}
