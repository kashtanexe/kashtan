import { notFound, redirect } from "next/navigation";
import { FollowUpForm, PitchForm } from "@/components/pitch-form/pitch-form";
import { Card, CardContent } from "@/components/ui/card";
import { vendorMessages } from "@/i18n/messages/vendor";
import { getLocale } from "@/i18n/server";
import { criteriaToAsk } from "@/lib/criteria/questions";
import { firstName, formatMoney, initials } from "@/lib/utils";
import { canAccessPitch } from "@/server/pitches/access";
import { getPitchView } from "@/server/pitches/views";
import { fastTrackOffered } from "@/server/payments/offered";
import { getRepo } from "@/server/repo";
import { VendorShell } from "../../vendor-shell";
import { submitBriefAction, submitFollowUpAction } from "./actions";

export const dynamic = "force-dynamic";
/** The answers are scored before the vendor sees the next page. */
export const maxDuration = 90;

export async function generateMetadata() {
  return { title: vendorMessages[await getLocale()].form.metaTitle, robots: { index: false } };
}

export default async function OfferPage({ params, searchParams }: { params: Promise<{ pitchId: string }>; searchParams: Promise<{ t?: string; cancelled?: string }> }) {
  const { pitchId } = await params;
  const sp = await searchParams;
  const token = sp.t ?? "";
  if (!canAccessPitch(pitchId, token)) notFound();
  const [view, locale] = await Promise.all([getPitchView(pitchId), getLocale()]);
  if (!view) notFound();
  const { pitch } = view;
  const followUp = pitch.status === "needs_info" ? view.answers?.followUp : null;
  if (!followUp && !["received", "challenged", "awaiting_payment"].includes(pitch.status)) redirect(`/pitch/${pitchId}/status?t=${encodeURIComponent(token)}`);

  const exec = (await getRepo().getExec(pitch.execId))!;
  const set = await getRepo().getCurrentCriteria(exec.id);
  const m = vendorMessages[locale];
  const first = firstName(exec.fullName);
  const vendorName = view.contact.name === view.contact.email.split("@")[0] ? "" : view.contact.name;

  return (
    <VendorShell>
      <div className="mb-6 flex items-center gap-4">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand-600 font-bold text-white">{initials(exec.fullName)}</div>
        <div>
          <h1 className="text-xl font-bold">{followUp ? m.followUp.title(first) : m.form.title(first)}</h1>
          <p className="text-sm text-slate-500">{[exec.title, exec.companyName].filter(Boolean).join(", ")}</p>
        </div>
      </div>
      {sp.cancelled ? <p className="mb-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">{m.form.cancelled}</p> : null}
      {followUp ? (
        <p className="mb-4 text-sm text-slate-600">{m.followUp.intro}</p>
      ) : pitch.subject ? (
        <p className="mb-4 text-sm text-slate-500">
          {m.form.about} <span className="font-medium text-slate-700">{pitch.subject}</span>
        </p>
      ) : null}
      <Card>
        <CardContent className="p-5 sm:p-8">
          {followUp ? (
            <FollowUpForm locale={locale} action={submitFollowUpAction.bind(null, pitchId, token)} items={followUp.items.map((i) => ({ id: i.criterionId, question: i.question }))} />
          ) : (
            <PitchForm
              locale={locale}
              action={submitBriefAction.bind(null, pitchId, token)}
              questions={criteriaToAsk(set?.criteria ?? []).map(({ id, question, answerType }) => ({ id, question, answerType }))}
              defaults={{ contactName: view.answers?.contactName ?? vendorName, companyName: view.answers?.companyName ?? view.vendor.name }}
              execFirstName={first}
              fastTrackPrice={fastTrackOffered(exec) ? formatMoney(exec.fastTrackPriceCents, exec.currency, locale) : null}
              charityName={exec.charityEnabled && exec.charityName ? exec.charityName : null}
            />
          )}
        </CardContent>
      </Card>
      <p className="mt-4 text-center text-xs text-slate-500">{m.form.private(first)}</p>
    </VendorShell>
  );
}
