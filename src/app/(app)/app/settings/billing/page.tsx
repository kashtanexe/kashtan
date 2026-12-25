import { Check } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { accountMessages } from "@/i18n/messages/account";
import { appMessages } from "@/i18n/messages/app";
import { PRO_PRICE_EUR, siteMessages } from "@/i18n/messages/site";
import { titled } from "@/i18n/metadata";
import { getLocale } from "@/i18n/server";
import { features, isDemoMode } from "@/lib/env";
import { formatDate } from "@/lib/utils";
import { hasSubscription } from "@/server/account/billing";
import { isPro } from "@/server/account/plan";
import { getCurrentExec } from "@/server/auth";
import { getRepo } from "@/server/repo";
import { manageSubscriptionAction, startProAction, switchDemoPlanAction } from "../../account-actions";
import { Notice, PageHeader } from "../../page-header";
import { SettingsTabs } from "../nav";

export const generateMetadata = titled((m) => m.settings.tabs.billing);

export default async function BillingPage({ searchParams }: { searchParams: Promise<{ done?: string }> }) {
  const sp = await searchParams;
  const [exec, locale] = await Promise.all([getCurrentExec(), getLocale()]);
  const repo = getRepo();
  const [org, team] = await Promise.all([repo.getOrganization(exec.orgId), repo.listExecs(exec.orgId)]);
  const m = accountMessages[locale].billing;
  const pro = isPro(org);
  const admin = exec.role === "admin";
  const end = org?.currentPeriodEnd ? formatDate(org.currentPeriodEnd, locale, exec.timezone) : null;
  return (
    <div>
      <PageHeader title={appMessages[locale].settings.title} />
      <SettingsTabs active="billing" locale={locale} />
      {sp.done && !pro ? <Notice tone="info">{m.done}</Notice> : null}
      {org?.subscriptionStatus === "past_due" ? <Notice tone="warning">{m.late}</Notice> : null}
      <Card>
        <CardContent className="space-y-5 p-5 sm:p-6">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-semibold">{org?.name}</h2>
            <Badge variant={pro ? "brand" : "default"}>{siteMessages[locale].pricing[pro ? "pro" : "free"].name}</Badge>
          </div>
          <p className="text-slate-700">{pro ? m.pro(team.length, PRO_PRICE_EUR) : m.free}</p>
          {pro ? (
            <p className="text-sm text-slate-500">{[end ? (org?.cancelAtPeriodEnd ? m.ends(end) : m.renews(end)) : null, m.seats].filter(Boolean).join(" ")}</p>
          ) : (
            <div>
              <h3 className="text-sm font-semibold">{m.adds}</h3>
              <ul className="mt-2 space-y-2 text-sm text-slate-700">
                {siteMessages[locale].pricing.pro.features.slice(1).map((f) => (
                  <li key={f} className="flex gap-2">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> {f}
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-sm text-slate-500">{m.price(PRO_PRICE_EUR)}</p>
            </div>
          )}
          {!admin ? (
            <p className="text-sm text-slate-500">{m.adminOnly}</p>
          ) : isDemoMode() ? (
            <form action={switchDemoPlanAction} className="space-y-2">
              <input type="hidden" name="plan" value={pro ? "free" : "pro"} />
              <Button type="submit" variant={pro ? "outline" : undefined}>
                {pro ? m.demoFree : m.demoPro}
              </Button>
              <p className="text-sm text-slate-500">{m.demo}</p>
            </form>
          ) : org && hasSubscription(org) ? (
            <form action={manageSubscriptionAction}>
              <Button type="submit" variant="outline">
                {m.manage}
              </Button>
            </form>
          ) : features.subscriptions() ? (
            <form action={startProAction}>
              <Button type="submit">{m.start}</Button>
            </form>
          ) : (
            <p className="text-sm text-slate-500">{m.unavailable}</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
