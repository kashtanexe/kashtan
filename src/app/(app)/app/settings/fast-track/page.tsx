import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { appMessages } from "@/i18n/messages/app";
import { titled } from "@/i18n/metadata";
import { getLocale } from "@/i18n/server";
import { features, isDemoMode } from "@/lib/env";
import { formatMoney } from "@/lib/utils";
import { getCurrentExec } from "@/server/auth";
import { listPitchViews } from "@/server/pitches/views";
import { saveFastTrackAction } from "../../actions";
import { Notice, PageHeader } from "../../page-header";
import { SettingsTabs } from "../nav";

export const generateMetadata = titled((m) => m.settings.tabs.fastTrack);

export default async function PaidReviewSettingsPage({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const sp = await searchParams;
  const [exec, locale] = await Promise.all([getCurrentExec(), getLocale()]);
  const payments = (await listPitchViews({ execId: exec.id, fastTrack: true })).flatMap((v) => (v.payment ? [v.payment] : []));
  const paid = payments.filter((p) => p.status === "paid");
  const m = appMessages[locale].settings;
  const stats = [
    { label: m.fastTrack.count, value: payments.length },
    { label: m.fastTrack.paid, value: formatMoney(paid.reduce((sum, p) => sum + p.amountCents, 0), exec.currency, locale) },
    { label: m.fastTrack.refunded, value: payments.filter((p) => p.status === "refunded").length },
  ];
  return (
    <div>
      <PageHeader title={m.title} />
      <SettingsTabs active="fastTrack" locale={locale} />
      {sp.saved ? <Notice>{appMessages[locale].common.saved}</Notice> : null}
      {payments.length > 0 ? (
        <dl className="mb-6 grid grid-cols-3 divide-x divide-slate-200 rounded-xl border border-slate-200 bg-white">
          {stats.map((s) => (
            <div key={s.label} className="flex flex-col-reverse justify-end p-4">
              <dt className="text-xs text-slate-500">{s.label}</dt>
              <dd className="text-xl font-bold tabular-nums">{s.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      <Card>
        <CardContent className="p-5 sm:p-6">
          <form action={saveFastTrackAction} className="space-y-6">
            <Switch name="fastTrackEnabled" defaultChecked={exec.fastTrackEnabled} label={m.fastTrack.enable} description={m.fastTrack.enableHint} />
            <div>
              <Label htmlFor="price">{m.fastTrack.price}</Label>
              <Input id="price" name="price" type="number" inputMode="numeric" min={10} max={500} defaultValue={exec.fastTrackPriceCents / 100} className="w-28" />
              {features.stripe() ? null : <p className="field-hint">{isDemoMode() ? m.fastTrack.simulated : m.fastTrack.notConnected}</p>}
            </div>
            <div className="space-y-4 rounded-xl border border-slate-200 p-4">
              <Switch name="charityEnabled" defaultChecked={exec.charityEnabled} label={m.fastTrack.charity} description={m.fastTrack.charityHint} />
              <div>
                <Label htmlFor="charityName">{m.fastTrack.charityName}</Label>
                <Input id="charityName" name="charityName" defaultValue={exec.charityName} maxLength={80} />
              </div>
            </div>
            <p className="text-sm text-slate-500">{m.fastTrack.note}</p>
            <Button type="submit">{appMessages[locale].common.save}</Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
