import Link from "next/link";
import { FlaskConical, Inbox as InboxIcon } from "lucide-react";
import { OfferCard } from "@/components/offer-card";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { accountMessages } from "@/i18n/messages/account";
import { appMessages } from "@/i18n/messages/app";
import { titled } from "@/i18n/metadata";
import { getLocale } from "@/i18n/server";
import { isDemoMode } from "@/lib/env";
import { getCurrentExec } from "@/server/auth";
import { waitingFinds } from "@/server/mailbox/sync";
import { listPitchViews, sortForInbox } from "@/server/pitches/views";
import { colleagueCounts } from "@/server/vendors/team-history";
import { Notice, PageHeader } from "./page-header";

export const generateMetadata = titled((m) => m.nav.inbox);

export default async function InboxPage({ searchParams }: { searchParams: Promise<{ decided?: string; reset?: string }> }) {
  const sp = await searchParams;
  const [exec, locale] = await Promise.all([getCurrentExec(), getLocale()]);
  const [all, colleagues, finds] = await Promise.all([listPitchViews({ execId: exec.id }), colleagueCounts(exec), waitingFinds(exec.id)]);
  const m = appMessages[locale].inbox;
  const inbox = sortForInbox(all.filter((v) => v.pitch.status === "surfaced"));
  const weekAgo = Date.now() - 7 * 86_400_000;
  const stats = [
    { label: m.stats.week, value: all.filter((v) => new Date(v.pitch.createdAt).getTime() > weekAgo).length },
    { label: m.stats.waiting, value: all.filter((v) => v.pitch.status === "challenged" || v.pitch.status === "needs_info").length },
    { label: m.stats.filtered, value: all.filter((v) => v.pitch.status === "filtered").length },
  ];

  return (
    <div>
      <PageHeader
        title={m.title(inbox.length)}
        description={
          <>
            {m.description(exec.threshold)}{" "}
            <Link href="/app/settings/criteria" className="font-medium text-brand-700 underline">
              {m.editCriteria}
            </Link>
          </>
        }
        actions={
          isDemoMode() ? (
            <Link href="/app/simulate" className={buttonVariants({ variant: "outline" })}>
              <FlaskConical className="h-4 w-4" /> {m.simulate}
            </Link>
          ) : null
        }
      />
      {sp.decided === "passed" ? <Notice>{m.passed}</Notice> : null}
      {sp.reset ? <Notice tone="info">{m.reset}</Notice> : null}
      {exec.onboardedAt ? null : (
        <Card className="mb-6 flex flex-wrap items-center justify-between gap-4 border-brand-200 bg-brand-50 p-5">
          <div>
            <h2 className="font-semibold">{m.setup.title}</h2>
            <p className="text-sm text-slate-600">{m.setup.body}</p>
          </div>
          <Link href="/app/onboarding" className={buttonVariants()}>
            {m.setup.action}
          </Link>
        </Card>
      )}
      {finds.length > 0 ? (
        <Card className="mb-6 flex flex-wrap items-center justify-between gap-3 p-4">
          <span className="text-sm font-medium">{accountMessages[locale].finds.banner(finds.length)}</span>
          <Link href="/app/finds" className={buttonVariants({ variant: "outline" })}>
            {accountMessages[locale].finds.see}
          </Link>
        </Card>
      ) : null}
      <dl className="mb-6 grid grid-cols-3 divide-x divide-slate-200 rounded-xl border border-slate-200 bg-white">
        {stats.map((s) => (
          <div key={s.label} className="flex flex-col-reverse justify-end p-4">
            <dt className="text-xs text-slate-500">{s.label}</dt>
            <dd className="text-2xl font-bold tabular-nums">{s.value}</dd>
          </div>
        ))}
      </dl>
      {inbox.length === 0 ? (
        <Card className="flex flex-col items-center gap-2 p-10 text-center">
          <InboxIcon className="h-8 w-8 text-slate-300" />
          <div className="font-medium">{m.empty}</div>
          <p className="max-w-sm text-sm text-slate-500">{m.emptyBody}</p>
        </Card>
      ) : (
        <div className="space-y-5">
          {inbox.map((v) => (
            <OfferCard key={v.pitch.id} view={v} exec={exec} locale={locale} colleagues={colleagues.get(v.vendor.id) ?? 0} />
          ))}
        </div>
      )}
    </div>
  );
}
