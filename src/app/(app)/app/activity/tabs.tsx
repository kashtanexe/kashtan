import { Tabs } from "@/components/ui/tabs";
import { appMessages } from "@/i18n/messages/app";
import type { Locale } from "@/types/domain";

export function ActivityTabs({ active, locale }: { active: "received" | "sent" | "summary"; locale: Locale }) {
  const m = appMessages[locale].activity.tabs;
  return (
    <Tabs
      active={active}
      items={[
        { key: "received", href: "/app/activity", label: m.received },
        { key: "sent", href: "/app/outbox", label: m.sent },
        { key: "summary", href: "/app/digest", label: m.summary },
      ]}
    />
  );
}
