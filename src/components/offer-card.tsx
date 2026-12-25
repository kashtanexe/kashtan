import Link from "next/link";
import { Ban, ChevronRight, Users } from "lucide-react";
import { DecisionButtons } from "@/components/decision-buttons";
import { ScoreBadge } from "@/components/score-badge";
import { SlaCountdown } from "@/components/sla-countdown";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { appMessages } from "@/i18n/messages/app";
import { pitchMessages } from "@/i18n/messages/pitch";
import { formatMoney, relativeTime } from "@/lib/utils";
import { whyFiltered } from "@/server/pitches/why-filtered";
import type { ExecProfile, Locale, PitchView } from "@/types/domain";

/** One offer at a glance: how well it matches, what it is, what it costs, and the decision. */
export function OfferCard({ view, exec, locale, colleagues = 0, detail = false }: { view: PitchView; exec: ExecProfile; locale: Locale; colleagues?: number; detail?: boolean }) {
  const { pitch, vendor, answers, score, decision } = view;
  const m = appMessages[locale].card;
  const p = pitchMessages[locale];
  const decidable = Boolean(score) && (pitch.status === "surfaced" || pitch.status === "filtered");
  const count = (level: "must" | "nice") => {
    const all = score?.verdicts.filter((v) => v.level === level) ?? [];
    return { met: all.filter((v) => v.verdict === "met").length, total: all.length };
  };
  const must = count("must");
  const nice = count("nice");
  const company = answers?.companyName ?? vendor.name;

  return (
    <Card className="overflow-hidden">
      {pitch.fastTrack && pitch.status === "surfaced" ? (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-brand-100 bg-brand-50 px-5 py-2 text-xs font-medium text-brand-800">
          {m.fastTrack}
          {pitch.slaDeadline ? <SlaCountdown deadline={pitch.slaDeadline} locale={locale} timeZone={exec.timezone} /> : null}
        </div>
      ) : null}
      <div className="space-y-4 p-5">
        <div className="flex gap-4">
          {score ? <ScoreBadge score={score.total} threshold={exec.threshold} label={m.match} /> : null}
          <div className="min-w-0 flex-1">
            <h2 className="break-words text-lg font-semibold leading-snug text-slate-900">{company}</h2>
            <p className="break-words text-sm text-slate-500">
              {answers?.contactName ?? view.contact.name}, {vendor.domain}
            </p>
            {answers ? <p className="mt-1 text-sm font-medium text-slate-700">{m.price(formatMoney(answers.priceEur * 100, "EUR", locale))}</p> : null}
          </div>
        </div>
        {answers ? <p className="text-[15px] leading-relaxed text-slate-800">{answers.oneLiner}</p> : <p className="text-sm text-slate-500">{m.waiting}</p>}
        {score && !detail ? (
          <ul className="list-disc space-y-1 pl-5 text-sm text-slate-600 marker:text-slate-300">
            {score.tldr.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        ) : null}
        <div className="flex flex-wrap gap-1.5">
          {must.total > 0 ? <Badge variant={must.met === must.total ? "success" : "warning"}>{m.must(must.met, must.total)}</Badge> : null}
          {nice.total > 0 ? <Badge>{m.nice(nice.met, nice.total)}</Badge> : null}
          {colleagues > 0 ? (
            <Badge variant="brand">
              <Users className="h-3 w-3" /> {m.colleagues(colleagues)}
            </Badge>
          ) : null}
        </div>
        {score && pitch.status === "filtered" ? (
          <ul className="space-y-1 rounded-lg bg-rose-50 p-3 text-sm text-rose-800">
            {whyFiltered(score, exec.threshold, locale).map((reason) => (
              <li key={reason} className="flex gap-2">
                <Ban className="mt-0.5 h-4 w-4 shrink-0" /> {reason}
              </li>
            ))}
          </ul>
        ) : null}
        {decidable ? (
          <DecisionButtons pitchId={pitch.id} locale={locale} hasCalendar={Boolean(exec.calendarUrl)} back={detail ? undefined : "inbox"} />
        ) : (
          <p className="text-sm text-slate-600">
            {decision?.action === "accept" ? m.accepted : decision ? m.passed(decision.reasonCode ? p.passReasons[decision.reasonCode] : m.noReason) : p.status[pitch.status]},{" "}
            {relativeTime(decision?.decidedAt ?? pitch.updatedAt, locale)}
          </p>
        )}
      </div>
      {detail ? null : (
        <Link href={`/app/pitches/${pitch.id}`} className="flex min-h-11 items-center justify-between border-t border-slate-100 px-5 text-sm font-medium text-brand-700 hover:bg-slate-50" aria-label={`${appMessages[locale].common.details}: ${company}`}>
          {appMessages[locale].common.details} <ChevronRight className="h-4 w-4" />
        </Link>
      )}
    </Card>
  );
}
