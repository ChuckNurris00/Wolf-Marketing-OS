"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
  { href: "/app", label: "Command Center" },
  { href: "/app/campaigns", label: "Kampagnen" },
  { href: "/app/approvals", label: "Freigaben" },
  { href: "/app/leads", label: "Vertrieb / Leads" },
  { href: "/app/jobs", label: "KI-Aufträge" },
  { href: "/app/costs", label: "Controlling" },
  { href: "/app/integrations", label: "Integrationen" },
  { href: "/app/settings", label: "Einstellungen" },
  { href: "/app/audit", label: "Audit-Protokoll" },
];

export function Nav() {
  const path = usePathname();
  return (
    <nav className="flex flex-col gap-0.5">
      {items.map((i) => {
        const active = i.href === "/app" ? path === "/app" : path.startsWith(i.href);
        return (
          <Link key={i.href} href={i.href}
            className={`rounded-lg px-3 py-2 text-[14px] ${active ? "bg-white/10 font-medium text-white" : "text-[#c6d1e0] hover:bg-white/5 hover:text-white"}`}>
            {i.label}
          </Link>
        );
      })}
    </nav>
  );
}
