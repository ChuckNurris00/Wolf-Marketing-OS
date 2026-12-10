"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// Navigation nach Masterauftrag §6
const items = [
  { href: "/app", label: "Command Center" },
  { href: "/app/command", label: "KI-Kommandozentrale" },
  { href: "/app/company", label: "Unternehmen" },
  { href: "/app/strategy", label: "Strategie" },
  { href: "/app/campaigns", label: "Kampagnen" },
  { href: "/app/channels", label: "Marketingkanäle" },
  { href: "/app/content", label: "Content Studio" },
  { href: "/app/media", label: "Medienbibliothek" },
  { href: "/app/sales", label: "Vertrieb und CRM" },
  { href: "/app/agents", label: "KI-Abteilungen" },
  { href: "/app/tasks", label: "Aufgaben und Automatisierungen" },
  { href: "/app/approvals", label: "Freigaben" },
  { href: "/app/costs", label: "Controlling" },
  { href: "/app/reports", label: "Berichte" },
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
            className={`rounded-lg px-3 py-1.5 text-[14px] ${active ? "bg-white/10 font-medium text-white" : "text-[#c6d1e0] hover:bg-white/5 hover:text-white"}`}>
            {i.label}
          </Link>
        );
      })}
    </nav>
  );
}
