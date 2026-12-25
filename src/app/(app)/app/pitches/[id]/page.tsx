import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CheckCircle2, CircleDashed, CircleDot, ExternalLink, HelpCircle, XCircle } from "lucide-react";
import { OfferCard } from "@/components/offer-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { appMessages } from "@/i18n/messages/app";
import { criteriaMessages } from "@/i18n/messages/criteria";
import { pitchMessages } from "@/i18n/messages/pitch";
import { vendorMessages } from "@/i18n/messages/vendor";
import { titled } from "@/i18n/metadata";
import { getLocale } from "@/i18n/server";
import { isDemoMode } from "@/lib/env";
import { formatDate, formatMoney } from "@/lib/utils";
import { getCurrentExec } from "@/server/auth";
import { getPitchView } from "@/server/pitches/views";
import { colleaguesPitchedBy } from "@/server/vendors/team-history";
import type { Verdict } from "@/types/domain";
import { fastForwardSlaAction, promoteAction } from "../../actions";
import { Notice } from "../../page-header";

export const generateMetadata = titled((m) => m.offer.title);

const VERDICT_ICON: Record<Verdict, { icon: typeof CheckCircle2; tone: string }> = {
  met: { icon: CheckCircle2, tone: "text-emerald-600" },
  partly: { icon: CircleDashed, tone: "text-amber-600" },
  not_met: { icon: XCircle, tone: "text-rose-600" },
  unproven: { icon: HelpCircle, tone: "text-slate-400" },
};

export default async function OfferDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ decided?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const [exec, locale] = await Promise.all([getCurrentExec(), getLocale()]);
  const view = await getPitchView(id);
  if (!view || view.pitch.execId !== exec.id) notFound();
  const { pitch, score, answers, decision, payment, contact, vendor } = view;
  const colleagues = await colleaguesPitchedBy(vendor.id, exec);
  const m = appMessages[locale].offer;
  const p = pitchMessages[locale];
  const levels = criteriaMessages[locale].levels;
  const choices = vendorMessages[locale].form.choices;
  const at = (iso: string) => formatDate(iso, locale, exec.timezone);
  const vendorName = answers?.contactName ?? contact.name;

  const events = [
    { at: pitch.createdAt, label: m.events[pitch.source] },
    pitch.challengedAt && pitch.source !== "link" ? { at: pitch.challengedAt, label: m.events.asked(contact.email) } : null,
    pitch.submittedAt ? { at: pitch.submittedAt, label: m.events.answered } : null,
    answers?.followUp ? { at: answers.followUp.askedAt, label: m.events.followUp } : null,
    answers?.followUp?.answeredAt ? { at: answers.followUp.answeredAt, label: m.events.followUpAnswered } : null,
    payment?.paidAt ? { at: payment.paidAt, label: m.events.paid(formatMoney(payment.amountCents, payment.currency, locale)) } : null,
    score ? { at: score.createdAt, label: m.events.scored(score.total) } : null,
    decision ? { at: decision.decidedAt, label: decision.action === "accept" ? m.events.accepted : m.events.passed } : null,
    payment?.refundedAt ? { at: payment.refundedAt, label: m.events.refunded } : null,
  ]
    .filter((e) => e !== null)
    .sort((a, b) => a.at.localeCompare(b.at));

  return (
    <div className="space-y-6">
      <Link href="/app" className="inline-flex min-h-9 items-center gap-1 text-sm text-slate-600 hover:text-slate-900">
        <ArrowLeft className="h-4 w-4" /> {appMessages[locale].common.back}
      </Link>
      {sp.decided === "accepted" ? (
        <Notice>
          {exec.calendarUrl ? m.acceptedNotice(vendorName) : m.acceptedNoCalendar(vendorName)}{" "}
          <Link href="/app/outbox" className="font-medium underline">
            {m.seeEmail}
          </Link>
        </Notice>
      ) : null}
      {sp.decided === "passed" ? <Notice>{appMessages[locale].inbox.passed}</Notice> : null}

      <OfferCard view={view} exec={exec} locale={locale} colleagues={colleagues.length} detail />
      {pitch.status === "filtered" ? (
        <form action={promoteAction}>
          <input type="hidden" name="pitchId" value={pitch.id} />
          <Button variant="outline" type="submit">
            {appMessages[locale].filtered.promote}
          </Button>
        </form>
      ) : null}

      {score ? (
        <Card>
          <CardHeader>
            <CardTitle>{m.criteria}</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="divide-y divide-slate-100">
              {score.verdicts.map((v) => {
                const { icon: Icon, tone } = VERDICT_ICON[v.verdict];
                return (
                  <li key={v.criterionId} className="flex gap-3 py-3">
                    <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${tone}`} aria-hidden />
                    <div className="min-w-0 text-sm">
                      <div className="font-medium text-slate-900">{v.text}</div>
                      <div className="text-slate-500">
                        {p.verdicts[v.verdict]}, {levels[v.level].toLowerCase()}
                      </div>
                      {v.evidence ? (
                        <blockquote className="mt-1 text-slate-600">
                          {locale === "fr" ? "«\u00a0" : "“"}
                          {v.evidence}
                          {locale === "fr" ? "\u00a0»" : "”"}
                        </blockquote>
                      ) : v.verdict === "unproven" ? (
                        <p className="mt-1 text-slate-500">{m.noEvidence}</p>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
            <p className="border-t border-slate-100 pt-3 text-xs text-slate-500">
              {m.how(score.total)} {score.scorer === "claude" ? m.byAi : m.byRules}. {appMessages[locale].card.selfDeclared}
            </p>
          </CardContent>
        </Card>
      ) : null}

      {answers ? (
        <Card>
          <CardHeader>
            <CardTitle>{m.answers}</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="space-y-4 text-sm">
              {answers.answers.map((a) => (
                <div key={a.criterionId}>
                  <dt className="text-slate-500">{a.question}</dt>
                  <dd className="mt-0.5 text-slate-900">{[a.choice ? choices[a.choice] : null, a.text].filter(Boolean).join(". ")}</dd>
                </div>
              ))}
              <div>
                <dt className="text-slate-500">{m.proof}</dt>
                <dd className="mt-0.5 text-slate-900">
                  {answers.proofText}
                  {answers.proofUrl ? (
                    <a href={answers.proofUrl} target="_blank" rel="noopener noreferrer nofollow" className="mt-1 flex items-center gap-1 break-all text-brand-700 underline">
                      {answers.proofUrl} <ExternalLink className="h-3 w-3 shrink-0" />
                    </a>
                  ) : null}
                </dd>
              </div>
              {answers.followUp?.items.map((i) => (
                <div key={i.criterionId}>
                  <dt className="text-slate-500">
                    {m.followUp}: {i.question}
                  </dt>
                  <dd className="mt-0.5 text-slate-900">{i.reply || m.followUpWaiting}</dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>
      ) : null}

      {pitch.originalSnippet ? (
        <Card>
          <CardContent className="p-5">
            <details>
              <summary className="cursor-pointer font-semibold">{m.original}</summary>
              <div className="mt-3 text-sm font-medium text-slate-800">{pitch.subject}</div>
              <p className="mt-2 whitespace-pre-line break-words text-sm text-slate-600">{pitch.originalSnippet}</p>
            </details>
          </CardContent>
        </Card>
      ) : null}

      {payment ? (
        <Card>
          <CardHeader>
            <CardTitle>{m.payment.title}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-slate-600">
            <div className="flex flex-wrap items-center gap-2">
              {formatMoney(payment.amountCents, payment.currency, locale)}
              <Badge variant={payment.status === "paid" ? "success" : "warning"}>{m.payment[payment.status]}</Badge>
              {payment.provider === "demo" ? <span className="text-xs text-slate-500">{m.payment.test}</span> : null}
            </div>
            {payment.slaDeadline && payment.status === "paid" ? <p>{m.payment.due(at(payment.slaDeadline))}</p> : null}
            <p className="text-xs text-slate-500">{m.payment.note}</p>
            {isDemoMode() && payment.status === "paid" && pitch.status === "surfaced" ? (
              <form action={fastForwardSlaAction}>
                <input type="hidden" name="pitchId" value={pitch.id} />
                <Button variant="outline" type="submit">
                  {m.payment.skip}
                </Button>
              </form>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>{m.timeline}</CardTitle>
        </CardHeader>
        <CardContent>
          <ol className="space-y-3">
            {events.map((e) => (
              <li key={e.label} className="flex gap-2 text-sm">
                <CircleDot className="mt-0.5 h-4 w-4 shrink-0 text-brand-500" />
                <div className="min-w-0">
                  <div className="break-words text-slate-700">{e.label}</div>
                  <div className="text-xs text-slate-500">{at(e.at)}</div>
                </div>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>

      {colleagues.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>{m.colleagues}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {colleagues.map((c) => (
              <div key={c.name} className="flex items-center justify-between gap-3">
                {c.name} <Badge variant="outline">{p.status[c.status]}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
