import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Kaufmännisches OS", template: "%s · Kaufmännisches OS" },
  description: "Mandantenfähiges kaufmännisches Betriebssystem: Kalkulation, Angebote, Aufträge, Leistungsnachweise, Rechnungen",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="de" className="h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
