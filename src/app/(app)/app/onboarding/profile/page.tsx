import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { appMessages } from "@/i18n/messages/app";
import { titled } from "@/i18n/metadata";
import { getLocale } from "@/i18n/server";
import { appUrl } from "@/lib/env";
import { TIMEZONES } from "@/lib/timezones";
import { getCurrentExec } from "@/server/auth";
import { getRepo } from "@/server/repo";
import { saveProfileAction } from "../../actions";
import { Notice, PageHeader } from "../../page-header";
import { onboardingDone, OnboardingSteps } from "../steps";

export const generateMetadata = titled((m) => m.onboarding.profile.title);

export default async function ProfileStep({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const sp = await searchParams;
  const [exec, locale] = await Promise.all([getCurrentExec(), getLocale()]);
  const done = onboardingDone(exec, await getRepo().getCurrentCriteria(exec.id));
  const m = appMessages[locale].onboarding.profile;
  return (
    <div>
      <OnboardingSteps active="profile" done={done} locale={locale} />
      <PageHeader title={m.title} description={m.description} />
      {sp.error === "slug" ? <Notice tone="error">{m.slugTaken}</Notice> : null}
      <Card>
        <CardContent className="p-5 sm:p-6">
          <form action={saveProfileAction} className="grid gap-5 sm:grid-cols-2">
            <div>
              <Label htmlFor="fullName">{m.fullName}</Label>
              <Input id="fullName" name="fullName" defaultValue={exec.fullName} required maxLength={80} autoComplete="name" />
            </div>
            <div>
              <Label htmlFor="title">{m.jobTitle}</Label>
              <Input id="title" name="title" defaultValue={exec.title} required maxLength={80} placeholder={m.jobPlaceholder} autoComplete="organization-title" />
            </div>
            <div>
              <Label htmlFor="companyName">{m.company}</Label>
              <Input id="companyName" name="companyName" defaultValue={exec.companyName} required maxLength={80} autoComplete="organization" />
            </div>
            <div>
              <Label htmlFor="companySize">
                {m.size} ({appMessages[locale].common.optional})
              </Label>
              <Input id="companySize" name="companySize" defaultValue={exec.companySize} maxLength={80} placeholder={m.sizePlaceholder} />
            </div>
            <div>
              <Label htmlFor="slug">{m.link}</Label>
              <Input id="slug" name="slug" defaultValue={exec.slug} maxLength={48} autoCapitalize="none" />
              <p className="field-hint break-all">
                {appUrl().replace(/^https?:\/\//, "")}/in/{exec.slug}
              </p>
            </div>
            <div>
              <Label htmlFor="timezone">{appMessages[locale].settings.timezone}</Label>
              <Select id="timezone" name="timezone" defaultValue={exec.timezone}>
                {[...new Set([exec.timezone, ...TIMEZONES])].map((tz) => (
                  <option key={tz}>{tz}</option>
                ))}
              </Select>
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="bio">
                {m.bio} ({appMessages[locale].common.optional})
              </Label>
              <Textarea id="bio" name="bio" defaultValue={exec.bio} rows={3} maxLength={400} placeholder={m.bioPlaceholder} />
            </div>
            <Button type="submit" size="lg" className="sm:col-span-2 sm:w-fit">
              {m.submit}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
