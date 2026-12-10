import Link from "next/link";
import type { ReactNode } from "react";

export function Card({ title, children, actions, className = "" }: { title?: ReactNode; children: ReactNode; actions?: ReactNode; className?: string }) {
  return (
    <section className={`rounded-[10px] border border-line bg-panel p-5 shadow-[0_1px_2px_rgba(16,27,45,0.04)] ${className}`}>
      {(title || actions) && (
        <div className="mb-3 flex items-center justify-between gap-3">
          {title && <h2 className="text-[15px] font-semibold">{title}</h2>}
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

export function PageHeader({ title, sub, actions }: { title: ReactNode; sub?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-[26px] font-semibold leading-tight">{title}</h1>
        {sub && <p className="mt-1 text-muted">{sub}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

const tones = {
  neutral: "bg-bg text-muted border-line",
  ok: "bg-accent-soft text-accent border-accent/30",
  warn: "bg-warn-soft text-warn border-warn/30",
  err: "bg-err-soft text-err border-err/30",
  info: "bg-info-soft text-info border-info/30",
} as const;
export type Tone = keyof typeof tones;

export function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: Tone }) {
  return <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[12.5px] font-medium ${tones[tone]}`}>{children}</span>;
}

export function Stat({ label, value, note, tone }: { label: string; value: ReactNode; note?: ReactNode; tone?: Tone }) {
  return (
    <div className="rounded-[10px] border border-line bg-panel p-4">
      <div className="text-[13px] text-muted">{label}</div>
      <div className={`tabular mt-1 text-2xl font-semibold ${tone === "err" ? "text-err" : tone === "warn" ? "text-warn" : ""}`}>{value}</div>
      {note && <div className="mt-1 text-[12.5px] text-muted">{note}</div>}
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-[10px] border border-dashed border-line p-6 text-center">
      <div className="font-medium">{title}</div>
      {children && <div className="mt-1 text-[14px] text-muted">{children}</div>}
    </div>
  );
}

export function Notice({ tone = "info", children }: { tone?: Tone; children: ReactNode }) {
  return <div className={`rounded-[10px] border px-4 py-3 text-[14px] ${tones[tone]}`}>{children}</div>;
}

const btn = "inline-flex items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-[14px] font-medium transition disabled:opacity-50 disabled:cursor-not-allowed";
export const buttonClass = {
  primary: `${btn} bg-accent text-white hover:bg-accent/90`,
  secondary: `${btn} border border-line bg-panel text-ink hover:bg-bg`,
  danger: `${btn} border border-err/30 bg-err-soft text-err hover:bg-err-soft/70`,
  ghost: `${btn} text-ink hover:bg-bg`,
};

export function Button({ children, variant = "primary", ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof buttonClass }) {
  return <button {...rest} className={`${buttonClass[variant]} ${rest.className ?? ""}`}>{children}</button>;
}

export function LinkButton({ href, children, variant = "secondary" }: { href: string; children: ReactNode; variant?: keyof typeof buttonClass }) {
  if (href.startsWith("/api/")) return <a href={href} target="_blank" rel="noopener" className={buttonClass[variant]}>{children}</a>;
  return <Link href={href} className={buttonClass[variant]}>{children}</Link>;
}

export const inputClass = "w-full rounded-lg border border-line bg-panel px-3 py-2 text-[14.5px] placeholder:text-muted/70 focus:border-info";

export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[13.5px] font-medium">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[12.5px] text-muted">{hint}</span>}
    </label>
  );
}

export function Table({ head, children }: { head: ReactNode[]; children: ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-[14px]">
        <thead>
          <tr className="border-b border-line text-[12.5px] uppercase tracking-wide text-muted">
            {head.map((h, i) => <th key={i} className="px-3 py-2 font-medium">{h}</th>)}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">{children}</tbody>
      </table>
    </div>
  );
}
export const td = "px-3 py-2.5 align-top";

export function Tabs({ items, active }: { items: { href: string; label: string; key: string }[]; active: string }) {
  return (
    <nav className="mb-5 flex flex-wrap gap-1 border-b border-line">
      {items.map((t) => (
        <Link key={t.key} href={t.href}
          className={`-mb-px border-b-2 px-3 py-2 text-[14px] ${t.key === active ? "border-accent font-medium text-accent" : "border-transparent text-muted hover:text-ink"}`}>
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
