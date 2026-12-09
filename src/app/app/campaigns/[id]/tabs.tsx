import { Tabs } from "@/components/ui";

export function CampaignTabs({ id, active }: { id: string; active: string }) {
  return (
    <Tabs active={active} items={[
      { key: "overview", label: "Übersicht & Briefing", href: `/app/campaigns/${id}` },
      { key: "content", label: "Content & Freigaben", href: `/app/campaigns/${id}/content` },
      { key: "tracking", label: "QR & Tracking", href: `/app/campaigns/${id}/tracking` },
      { key: "leads", label: "Leads", href: `/app/leads?campaign=${id}` },
      { key: "report", label: "Auswertung", href: `/app/campaigns/${id}/report` },
    ]} />
  );
}
