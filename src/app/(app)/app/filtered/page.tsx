import Link from "next/link";
import { ScoreBadge } from "@/components/score-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { appMessages } from "@/i18n/messages/app";
import { titled } from "@/i18n/metadata";
import { getLocale } from "@/i18n/server";
import { relativeTime } from "@/lib/utils";
import { getCurrentExec } from "@/server/auth";
import { listPitchViews } from "@/server/pitches/views";
import { whyFiltered } from "@/server/pitches/why-filtered";
import { promoteAction } from "../actions";
import { PageHeader } from "../page-header";

export const generateMetadata = titled((m) => m.nav.filtered);

export default async function FilteredPage() {
  const [exec, locale] = await Promise.all([getCurrentExec(), getLocale()]);
  const views = await listPitchViews({ execId: exec.id, statuses: ["filtered"] });
  const m = appMessages[locale].filtered;
  return (
    <div>
      <PageHeader title={m.title} description={m.description} />
      <Card className="divide-y divide-slate-100">
        {views.length === 0 ? <p className="p-8 text-center text-sm text-slate-500">{m.empty}</p> : null}
        {views.map((v) => (
          <div key={v.pitch.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start">
            <div className="flex min-w-0 flex-1 gap-3">
              <ScoreBadge score={v.score?.total ?? 0} threshold={exec.threshold} size="sm" />
              <div className="min-w-0">
                <Link href={`/app/pitches/${v.pitch.id}`} className="font-medium text-slate-900 underline-offset-2 hover:underline">
                  {v.answers?.companyName ?? v.vendor.name}
                </Link>
                <span className="ml-2 text-xs text-slate-500">{relativeTime(v.pitch.createdAt, locale)}</span>
                <p className="text-sm text-slate-600">{v.answers?.oneLiner}</p>
                {v.score ? (
                  <ul className="mt-1 text-sm text-rose-700">
                    {whyFiltered(v.score, exec.threshold, locale).map((reason) => (
                      <li key={reason}>{reason}</li>
                    ))}
                  </ul>
                ) : null}
              </div>
            </div>
            <form action={promoteAction} className="shrink-0">
              <input type="hidden" name="pitchId" value={v.pitch.id} />
              <Button variant="outline" type="submit" className="w-full sm:w-auto">
                {m.promote}
              </Button>
            </form>
          </div>
        ))}
      </Card>
    </div>
  );
}
