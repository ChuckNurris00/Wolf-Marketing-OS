"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const groups: { label: string; items: { href: string; label: string }[] }[] = [
  { label: "", items: [{ href: "/app", label: "Cockpit" }, { href: "/app/approvals", label: "Freigabecenter" }] },
  { label: "Prozess", items: [
    { href: "/app/calculations", label: "Kalkulationen" },
    { href: "/app/quotes", label: "Angebote" },
    { href: "/app/orders", label: "Aufträge & Nachweise" },
    { href: "/app/invoices", label: "Rechnungen & Zahlungen" },
  ] },
  { label: "Stammdaten", items: [
    { href: "/app/customers", label: "Kunden" },
    { href: "/app/items", label: "Leistungen & Preise" },
  ] },
  { label: "Verwaltung", items: [
    { href: "/app/settings", label: "Firma & Steuern" },
    { href: "/app/settings/team", label: "Team & Rechte" },
    { href: "/app/settings/integrations", label: "Schnittstellen" },
    { href: "/app/audit", label: "Protokoll" },
  ] },
];

export function Nav() {
  const path = usePathname();
  const all = groups.flatMap((g) => g.items.map((i) => i.href));
  const activeHref = all.filter((h) => (h === "/app" ? path === "/app" : path === h || path.startsWith(h + "/"))).sort((a, b) => b.length - a.length)[0];
  return (
    <nav className="flex flex-col gap-3">
      {groups.map((g, gi) => (
        <div key={gi} className="flex flex-col gap-0.5">
          {g.label && <div className="px-3 pb-1 text-[11.5px] uppercase tracking-wider text-[#7f91aa]">{g.label}</div>}
          {g.items.map((i) => (
            <Link key={i.href} href={i.href}
              className={`rounded-lg px-3 py-2 text-[14px] ${i.href === activeHref ? "bg-white/10 font-medium text-white" : "text-[#c6d1e0] hover:bg-white/5 hover:text-white"}`}>
              {i.label}
            </Link>
          ))}
        </div>
      ))}
    </nav>
  );
}
