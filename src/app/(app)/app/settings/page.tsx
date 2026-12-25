import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { appMessages } from "@/i18n/messages/app";
import { titled } from "@/i18n/metadata";
import { getLocale } from "@/i18n/server";
import { TIMEZONES } from "@/lib/timezones";
import { getCurrentExec } from "@/server/auth";
import { listPitchViews } from "@/server/pitches/views";
import { suggestThreshold } from "@/server/scoring/threshold";
import { saveSettingsAction } from "../actions";
import { Notice, PageHeader } from "../page-header";
import { SettingsTabs } from "./nav";

export const generateMetadata = titled((m) => m.settings.title);

/** Fewer scored offers than this say nothing useful about the right limit. */
const MIN_HISTORY = 8;

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const sp = await searchParams;
  const [exec, locale] = await Promise.all([getCurrentExec(), getLocale()]);
  const scored = (await listPitchViews({ execId: exec.id })).filter((v) => v.score);
  const first = Math.min(...scored.map((v) => new Date(v.pitch.createdAt).getTime()));
  const weeks = Math.max(1, Math.round((Date.now() - first) / (7 * 86_400_000)));
  const m = appMessages[locale].settings;
  return (
    <div>
      <PageHeader title={m.title} />
      <SettingsTabs active="general" locale={locale} />
      {sp.saved ? <Notice>{appMessages[locale].common.saved}</Notice> : null}
      {sp.error === "calendar" ? <Notice tone="error">{m.calendarError}</Notice> : null}
      <Card>
        <CardContent className="p-5 sm:p-6">
          <form action={saveSettingsAction} className="space-y-6">
            <div>
              <Label htmlFor="threshold">{m.threshold}</Label>
              <div className="flex items-center gap-2">
                <Input id="threshold" name="threshold" type="number" inputMode="numeric" min={40} max={99} defaultValue={exec.threshold} className="w-24" /> %
              </div>
              <p className="field-hint">{scored.length >= MIN_HISTORY ? m.thresholdHint(suggestThreshold(scored.map((v) => v.score!.total), weeks, 2)) : m.thresholdHintNew}</p>
            </div>
            <div>
              <Label htmlFor="calendarUrl">{m.calendar}</Label>
              <Input id="calendarUrl" name="calendarUrl" type="url" defaultValue={exec.calendarUrl} placeholder="https://" />
              <p className="field-hint">{m.calendarHint}</p>
            </div>
            <div className="grid gap-6 sm:grid-cols-2">
              <div>
                <Label htmlFor="timezone">{m.timezone}</Label>
                <Select id="timezone" name="timezone" defaultValue={exec.timezone}>
                  {[...new Set([exec.timezone, ...TIMEZONES])].map((tz) => (
                    <option key={tz}>{tz}</option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="locale">{m.language}</Label>
                <Select id="locale" name="locale" defaultValue={exec.locale}>
                  <option value="fr">Français</option>
                  <option value="en">English</option>
                </Select>
              </div>
            </div>
            <div className="space-y-4 rounded-xl border border-slate-200 p-4">
              <Switch name="autoUnlock" defaultChecked={exec.autoUnlock} label={m.autoUnlock} description={m.autoUnlockHint} />
              <div className="flex items-center gap-2">
                <Label htmlFor="autoUnlockDailyCap" className="mb-0">
                  {m.cap}
                </Label>
                <Input id="autoUnlockDailyCap" name="autoUnlockDailyCap" type="number" inputMode="numeric" min={1} max={10} defaultValue={exec.autoUnlockDailyCap} className="w-20" />
              </div>
            </div>
            <Button type="submit">{appMessages[locale].common.save}</Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
