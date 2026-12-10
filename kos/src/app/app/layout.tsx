import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getContext } from "@/lib/context";
import { Nav } from "@/components/nav";
import { Flash } from "@/components/flash";
import { Notice } from "@/components/ui";
import { switchCompany } from "./actions";

export const dynamic = "force-dynamic";

const ROLE_HINT: Record<string, string> = {
  "kos.write": "Bearbeiten", "kos.approve": "Freigeben", "kos.finance": "Finanzen", "kos.admin": "Verwaltung",
};

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const ctx = await getContext();
  if (!ctx.companies.length) redirect("/setup");
  const rights = Object.entries(ROLE_HINT).filter(([k]) => ctx.permissions.has(k)).map(([, v]) => v);
  return (
    <div className="flex min-h-screen">
      <aside className="no-print sticky top-0 hidden h-screen w-64 shrink-0 flex-col overflow-y-auto bg-night p-4 text-white md:flex">
        <div className="mb-5 px-2">
          <div className="text-[12px] uppercase tracking-wider text-mint">Kaufmännisches OS</div>
          <div className="mt-0.5 text-[13px] text-[#9fb0c6]">Pilotbetrieb · manuell bedienbar</div>
        </div>
        <form action={switchCompany} className="mb-5">
          <label className="mb-1 block px-1 text-[12px] text-[#9fb0c6]" htmlFor="company_id">Aktive Firma</label>
          <select id="company_id" name="company_id" defaultValue={ctx.company?.id}
            className="w-full rounded-lg border border-white/15 bg-white/5 px-2 py-2 text-[14px] text-white">
            {ctx.companies.map((c) => <option key={c.id} value={c.id} className="text-ink">{c.name}</option>)}
          </select>
          <button className="mt-2 w-full rounded-lg bg-white/10 px-2 py-1.5 text-[13px] hover:bg-white/15">Firma wechseln</button>
        </form>
        <Nav />
        <div className="mt-auto border-t border-white/10 px-2 pt-3 text-[13px] text-[#9fb0c6]">
          <div className="truncate text-white">{ctx.displayName}</div>
          <div className="truncate">{ctx.email}</div>
          <form action="/auth/signout" method="post"><button className="mt-2 underline">Abmelden</button></form>
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-line bg-panel px-4 py-2 md:hidden">
          <span className="font-semibold">Kaufmännisches OS</span>
          <form action={switchCompany} className="flex gap-2">
            <select name="company_id" defaultValue={ctx.company?.id} className="rounded-lg border border-line px-2 py-1 text-[14px]">
              {ctx.companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <button className="text-[13px] underline">Wechseln</button>
          </form>
          <nav className="flex w-full gap-3 overflow-x-auto text-[13.5px]">
            {[["/app","Cockpit"],["/app/approvals","Freigaben"],["/app/quotes","Angebote"],["/app/orders","Aufträge"],["/app/invoices","Rechnungen"],["/app/customers","Kunden"],["/app/settings","Firma"]].map(([h,l]) =>
              <a key={h} href={h} className="whitespace-nowrap text-info underline">{l}</a>)}
          </nav>
        </header>
        <div className="no-print border-b border-line bg-panel px-6 py-2 text-[13px] text-muted">
          Firma: <strong className="text-ink">{ctx.company?.name}</strong> · Ihre Rechte: {rights.length ? rights.join(", ") : "nur Lesen"}
        </div>
        <main className="mx-auto w-full max-w-6xl flex-1 p-6">
          <Suspense><Flash /></Suspense>
          {!ctx.permissions.has("kos.read") ? (
            <Notice tone="warn">Für diese Firma haben Sie keinen Zugriff auf das Kaufmännische OS. Ein Inhaber kann Ihnen unter „Team & Rechte“ eine Rolle geben.</Notice>
          ) : children}
        </main>
      </div>
    </div>
  );
}
