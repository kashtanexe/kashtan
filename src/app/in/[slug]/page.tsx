import { notFound } from "next/navigation";
import { MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { vendorMessages } from "@/i18n/messages/vendor";
import { getLocale } from "@/i18n/server";
import { isDemoMode } from "@/lib/env";
import { firstName, formatMoney, initials } from "@/lib/utils";
import { fastTrackOffered } from "@/server/payments/offered";
import { getRepo } from "@/server/repo";
import { VendorShell } from "../../vendor-shell";
import { startPitchAction } from "./actions";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [exec, locale] = await Promise.all([getRepo().getExecBySlug(slug), getLocale()]);
  return exec ? { title: vendorMessages[locale].start.metaTitle(exec.fullName) } : {};
}

export default async function PublicLinkPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ sent?: string; error?: string }> }) {
  const { slug } = await params;
  const sp = await searchParams;
  const [exec, locale] = await Promise.all([getRepo().getExecBySlug(slug), getLocale()]);
  if (!exec || !exec.onboardedAt) notFound();
  const m = vendorMessages[locale].start;
  const first = firstName(exec.fullName);

  return (
    <VendorShell>
      <Card className="overflow-hidden">
        <div className="bg-brand-700 px-5 py-7 text-white sm:px-8">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/15 text-xl font-bold">{initials(exec.fullName)}</div>
            <div>
              <div className="text-xl font-bold">{exec.fullName}</div>
              <div className="text-brand-100">{[exec.title, exec.companyName].filter(Boolean).join(", ")}</div>
            </div>
          </div>
          {exec.bio ? <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-brand-50">{exec.bio}</p> : null}
        </div>
        <CardContent className="space-y-6 p-5 sm:p-8">
          {sp.sent ? (
            <div role="status" className="rounded-xl bg-emerald-50 p-6 text-center">
              <MailCheck className="mx-auto h-8 w-8 text-emerald-600" />
              <h1 className="mt-2 font-semibold">{m.checkInbox}</h1>
              <p className="mt-1 text-sm text-slate-600">{m.checkInboxBody}</p>
            </div>
          ) : (
            <form action={startPitchAction.bind(null, slug)} className="space-y-4">
              <div>
                <h1 className="text-lg font-semibold">{m.title(first)}</h1>
                <p className="mt-1 text-sm text-slate-600">{m.intro(first)}</p>
              </div>
              {sp.error ? (
                <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800">
                  {m.errors[sp.error] ?? m.errors.other}
                </p>
              ) : null}
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="name">{m.name}</Label>
                  <Input id="name" name="name" required minLength={2} maxLength={80} autoComplete="name" />
                </div>
                <div>
                  <Label htmlFor="company">{m.company}</Label>
                  <Input id="company" name="company" required minLength={2} maxLength={80} autoComplete="organization" />
                </div>
              </div>
              <div>
                <Label htmlFor="email">{m.email}</Label>
                <Input id="email" name="email" type="email" required autoComplete="email" />
              </div>
              <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
              <Button type="submit" size="lg" className="w-full">
                {m.submit}
              </Button>
              {isDemoMode() ? null : <p className="text-center text-xs text-slate-500">{m.emailNote}</p>}
            </form>
          )}
          <dl className="grid gap-4 border-t border-slate-100 pt-6 text-sm sm:grid-cols-2">
            {m.points(first).map((p) => (
              <div key={p.title}>
                <dt className="font-medium">{p.title}</dt>
                <dd className="text-slate-600">{p.body}</dd>
              </div>
            ))}
          </dl>
          {fastTrackOffered(exec) ? (
            <p className="text-sm text-slate-600">
              {m.fastTrack(formatMoney(exec.fastTrackPriceCents, exec.currency, locale))} {exec.charityEnabled && exec.charityName ? m.charity(exec.charityName) : ""}
            </p>
          ) : null}
        </CardContent>
      </Card>
    </VendorShell>
  );
}
