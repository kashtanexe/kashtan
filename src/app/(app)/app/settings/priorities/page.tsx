import { CriteriaBuilder } from "@/components/criteria-builder";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { criteriaMessages } from "@/i18n/messages/criteria";
import { getLocale } from "@/i18n/server";
import { formatDate } from "@/lib/utils";
import { getCurrentExec } from "@/server/auth";
import { getRepo } from "@/server/repo";
import { Notice, PageHeader } from "../../page-header";
import { SettingsTabs } from "../nav";

export const metadata = { title: "Criteria" };
/** Reading a long requirements document takes a while. */
export const maxDuration = 120;

export default async function CriteriaSettingsPage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const sp = await searchParams;
  const [exec, locale] = await Promise.all([getCurrentExec(), getLocale()]);
  const m = criteriaMessages[locale];
  const versions = await getRepo().listPriorities(exec.id);
  const current = versions[0] ?? null;
  return (
    <div>
      <PageHeader title={m.title} />
      <SettingsTabs active="/app/settings/priorities" />
      {sp.saved ? <Notice>{m.saved}</Notice> : null}
      {sp.error ? <Notice tone="error">{m.invalid}</Notice> : null}
      <CriteriaBuilder key={current?.version ?? 0} locale={locale} initial={current?.criteria ?? []} initialSource={current?.criteriaSource ?? "manual"} dealbreakers={current?.dealbreakers ?? []} back="/app/settings/priorities" />
      {versions.length > 1 ? (
        <Card className="mt-8">
          <CardHeader>
            <CardTitle>{m.history}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {versions.slice(0, 10).map((v, i) => (
              <div key={v.id} className="flex flex-wrap items-center gap-2">
                <span>{formatDate(v.createdAt, exec.timezone)}</span>
                <span className="text-slate-500">{m.versionLine(v.criteria.length || v.priorities.length, m.sources[v.criteriaSource])}</span>
                {i === 0 ? <Badge variant="success">{m.current}</Badge> : null}
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
