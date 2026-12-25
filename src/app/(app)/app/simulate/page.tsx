import Link from "next/link";
import { notFound } from "next/navigation";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/input";
import { appMessages, outcomeLabel } from "@/i18n/messages/app";
import { titled } from "@/i18n/metadata";
import { getLocale } from "@/i18n/server";
import { isDemoMode } from "@/lib/env";
import { SAMPLE_KEYS } from "@/server/intake/samples";
import { briefUrl } from "@/server/pitches/links";
import { simulateInboundAction } from "../actions";
import { PageHeader } from "../page-header";

export const generateMetadata = titled((m) => m.simulate.title);

export default async function SimulatePage({ searchParams }: { searchParams: Promise<{ sample?: string; outcome?: string; pitch?: string }> }) {
  if (!isDemoMode()) notFound();
  const sp = await searchParams;
  const locale = await getLocale();
  const m = appMessages[locale].simulate;
  return (
    <div>
      <PageHeader title={m.title} description={m.description} />
      {sp.outcome ? (
        <Card className="mb-6" role="status">
          <CardContent className="space-y-3 p-5">
            <p className="font-semibold">{outcomeLabel(sp.outcome, locale)}</p>
            <div className="flex flex-wrap gap-2">
              {sp.pitch ? (
                <>
                  <a href={briefUrl(sp.pitch)} target="_blank" rel="noreferrer" className={buttonVariants()}>
                    {m.seeQuestions}
                  </a>
                  <Link href="/app/outbox" className={buttonVariants({ variant: "outline" })}>
                    {m.seeEmail}
                  </Link>
                </>
              ) : (
                <Link href="/app/activity" className={buttonVariants({ variant: "outline" })}>
                  {m.seeLog}
                </Link>
              )}
            </div>
          </CardContent>
        </Card>
      ) : null}
      <form action={simulateInboundAction} className="space-y-6">
        <fieldset>
          <legend className="field-label">{m.pick}</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {SAMPLE_KEYS.map((key, i) => (
              <label key={key} className="flex cursor-pointer gap-3 rounded-xl border border-slate-200 bg-white p-4 has-[:checked]:border-brand-500 has-[:checked]:ring-1 has-[:checked]:ring-brand-500">
                <input type="radio" name="sample" value={key} defaultChecked={sp.sample ? sp.sample === key : i === 0} className="mt-1 accent-brand-600" />
                <span>
                  <span className="block text-sm font-medium">{m.samples[key]![0]}</span>
                  <span className="block text-sm text-slate-500">{m.samples[key]![1]}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <Card>
          <CardContent className="p-5">
            <details>
              <summary className="cursor-pointer font-medium">{m.custom}</summary>
              <p className="mt-1 text-sm text-slate-500">{m.customHint}</p>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="vendorName">{m.name}</Label>
                  <Input id="vendorName" name="vendorName" />
                </div>
                <div>
                  <Label htmlFor="vendorEmail">{m.email}</Label>
                  <Input id="vendorEmail" name="vendorEmail" type="email" />
                </div>
                <div className="sm:col-span-2">
                  <Label htmlFor="subject">{m.subject}</Label>
                  <Input id="subject" name="subject" />
                </div>
                <div className="sm:col-span-2">
                  <Label htmlFor="body">{m.body}</Label>
                  <Textarea id="body" name="body" rows={4} />
                </div>
              </div>
            </details>
          </CardContent>
        </Card>
        <Button type="submit" size="lg" className="w-full sm:w-auto">
          {m.submit}
        </Button>
      </form>
    </div>
  );
}
