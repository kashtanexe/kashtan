import { CriteriaBuilder } from "@/components/criteria-builder";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { appMessages } from "@/i18n/messages/app";
import { criteriaMessages } from "@/i18n/messages/criteria";
import { titled } from "@/i18n/metadata";
import { getLocale } from "@/i18n/server";
import { formatDate, formatMoney } from "@/lib/utils";
import { getCurrentExec } from "@/server/auth";
import { suggestCriteriaChanges } from "@/server/criteria/suggest-changes";
import { listPitchViews } from "@/server/pitches/views";
import { getRepo } from "@/server/repo";
import { applySuggestionAction } from "../../criteria-actions";
import { Notice, PageHeader } from "../../page-header";
import { SettingsTabs } from "../nav";

export const generateMetadata = titled((m) => m.settings.tabs.criteria);
/** Reading a long requirements document takes a while. */
export const maxDuration = 120;

export default async function CriteriaSettingsPage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const sp = await searchParams;
  const [exec, locale] = await Promise.all([getCurrentExec(), getLocale()]);
  const m = criteriaMessages[locale];
  const [versions, views] = await Promise.all([getRepo().listCriteria(exec.id), listPitchViews({ execId: exec.id })]);
  const current = versions[0] ?? null;
  const suggestions = current ? suggestCriteriaChanges(current.criteria, views) : [];
  return (
    <div>
      <PageHeader title={appMessages[locale].settings.title} />
      <SettingsTabs active="criteria" locale={locale} />
      {sp.saved ? <Notice>{m.saved}</Notice> : null}
      {sp.error ? <Notice tone="error">{m.invalid}</Notice> : null}
      {suggestions.length > 0 ? (
        <Card className="mb-6 border-brand-200 bg-brand-50">
          <CardHeader>
            <CardTitle>{m.suggestions.title}</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-3 text-sm">
              {suggestions.map((s) => (
                <li key={`${s.kind}-${s.criterionId}`} className="flex flex-wrap items-center justify-between gap-3">
                  <span className="min-w-0 flex-1 basis-60">{m.suggestions[s.kind](s.text, s.kind === "lower_ceiling" ? formatMoney(s.to * 100, "EUR", locale) : "", s.count)}</span>
                  <form action={applySuggestionAction}>
                    <input type="hidden" name="criterionId" value={s.criterionId} />
                    <input type="hidden" name="kind" value={s.kind} />
                    <Button type="submit">{m.suggestions.apply}</Button>
                  </form>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ) : null}
      <CriteriaBuilder key={current?.version ?? 0} locale={locale} initial={current?.criteria ?? []} initialSource={current?.source ?? "manual"} dealbreakers={current?.dealbreakers ?? []} back="/app/settings/criteria" />
      {versions.length > 1 ? (
        <Card className="mt-8">
          <CardHeader>
            <CardTitle>{m.history}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {versions.slice(0, 10).map((v, i) => (
              <div key={v.id} className="flex flex-wrap items-center gap-2">
                <span>{formatDate(v.createdAt, locale, exec.timezone)}</span>
                <span className="text-slate-500">{m.versionLine(v.criteria.length, m.sources[v.source])}</span>
                {i === 0 ? <Badge variant="success">{m.current}</Badge> : null}
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
