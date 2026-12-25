import { Tabs } from "@/components/ui/tabs";
import { appMessages } from "@/i18n/messages/app";
import type { Locale } from "@/types/domain";

const HREF = { general: "/app/settings", criteria: "/app/settings/criteria", address: "/app/settings/address", mailbox: "/app/settings/mailbox", fastTrack: "/app/settings/fast-track", billing: "/app/settings/billing", data: "/app/settings/data" } as const;

export function SettingsTabs({ active, locale }: { active: keyof typeof HREF; locale: Locale }) {
  const m = appMessages[locale].settings.tabs;
  return <Tabs active={active} items={(Object.keys(HREF) as (keyof typeof HREF)[]).map((key) => ({ key, href: HREF[key], label: m[key] }))} />;
}
