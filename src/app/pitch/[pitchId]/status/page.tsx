import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, Circle } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { vendorMessages } from "@/i18n/messages/vendor";
import { getLocale } from "@/i18n/server";
import { isDemoMode } from "@/lib/env";
import { firstName, formatDate } from "@/lib/utils";
import { canAccessPitch } from "@/server/pitches/access";
import { getPitchView } from "@/server/pitches/views";
import { getRepo } from "@/server/repo";
import type { PitchStatus } from "@/types/domain";
import { VendorShell } from "../../../vendor-shell";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  return { title: vendorMessages[await getLocale()].status.metaTitle, robots: { index: false } };
}

const CHECKED: PitchStatus[] = ["surfaced", "filtered", "accepted", "passed", "refunded", "expired"];
const DECIDED: PitchStatus[] = ["accepted", "passed", "refunded", "expired"];

/** What the vendor may know. Never the score, the criteria or their level. */
export default async function StatusPage({ params, searchParams }: { params: Promise<{ pitchId: string }>; searchParams: Promise<{ t?: string; sent?: string }> }) {
  const { pitchId } = await params;
  const sp = await searchParams;
  if (!canAccessPitch(pitchId, sp.t)) notFound();
  const [view, locale] = await Promise.all([getPitchView(pitchId), getLocale()]);
  if (!view) notFound();
  const exec = (await getRepo().getExec(view.pitch.execId))!;
  const m = vendorMessages[locale].status;
  const { status, fastTrack, slaDeadline } = view.pitch;
  const first = firstName(exec.fullName);
  const headline =
    status in m.headline
      ? m.headline[status as "accepted"](first)
      : fastTrack && slaDeadline
        ? m.headline.waitingUntil(first, formatDate(slaDeadline, locale, exec.timezone))
        : m.headline.waiting(first);
  const steps = [
    { label: m.steps.received, done: Boolean(view.answers) },
    { label: m.steps.checked, done: CHECKED.includes(status) },
    { label: m.steps.decided(first), done: DECIDED.includes(status) },
  ];

  return (
    <VendorShell>
      <h1 className="text-2xl font-bold">{sp.sent ? m.received : m.title(exec.fullName)}</h1>
      {sp.sent ? <p className="mt-1 text-slate-500">{m.receivedBody}</p> : null}
      <Card className="mt-6">
        <CardContent className="space-y-6 p-5 sm:p-8">
          <p className="text-lg font-medium leading-snug">{headline}</p>
          <ol className="space-y-3">
            {steps.map((s) => (
              <li key={s.label} className="flex items-center gap-3 text-sm">
                {s.done ? <CheckCircle2 className="h-5 w-5 text-emerald-600" /> : <Circle className="h-5 w-5 text-slate-300" />}
                <span className={s.done ? "text-slate-900" : "text-slate-500"}>{s.label}</span>
              </li>
            ))}
          </ol>
          {view.answers ? (
            <div className="rounded-lg bg-slate-50 p-4 text-sm text-slate-600">
              <div className="font-medium text-slate-800">{m.yourOffer}</div>
              <p className="mt-1">{view.answers.oneLiner}</p>
            </div>
          ) : null}
        </CardContent>
      </Card>
      {isDemoMode() ? (
        <p className="mt-6 text-center text-sm">
          <Link className="font-medium text-brand-700 underline" href={`/app/pitches/${pitchId}`}>
            {m.seeCard}
          </Link>
        </p>
      ) : null}
    </VendorShell>
  );
}
