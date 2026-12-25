import { AddressSetup } from "@/components/address-setup";
import { appMessages } from "@/i18n/messages/app";
import { titled } from "@/i18n/metadata";
import { getLocale } from "@/i18n/server";
import { getCurrentExec } from "@/server/auth";
import { Notice, PageHeader } from "../../page-header";
import { SettingsTabs } from "../nav";

export const generateMetadata = titled((m) => m.settings.tabs.address);

export default async function AddressSettingsPage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const sp = await searchParams;
  const [exec, locale] = await Promise.all([getCurrentExec(), getLocale()]);
  const m = appMessages[locale];
  return (
    <div>
      <PageHeader title={m.settings.title} />
      <SettingsTabs active="address" locale={locale} />
      {sp.saved ? <Notice>{m.common.saved}</Notice> : null}
      {sp.error ? <Notice tone="error">{sp.error === "alias" ? m.onboarding.address.aliasTaken : m.onboarding.address.sendersInvalid}</Notice> : null}
      <AddressSetup exec={exec} locale={locale} back="/app/settings/address" />
    </div>
  );
}
