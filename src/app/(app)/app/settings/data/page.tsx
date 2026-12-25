import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { accountMessages } from "@/i18n/messages/account";
import { appMessages } from "@/i18n/messages/app";
import { titled } from "@/i18n/metadata";
import { getLocale } from "@/i18n/server";
import { isDemoMode } from "@/lib/env";
import { formatDate } from "@/lib/utils";
import { getCurrentExec } from "@/server/auth";
import { getRepo } from "@/server/repo";
import { deleteAccountAction } from "../../account-actions";
import { Notice, PageHeader } from "../../page-header";
import { SettingsTabs } from "../nav";

export const generateMetadata = titled((m) => m.settings.tabs.data);

export default async function DataPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const sp = await searchParams;
  const [exec, locale] = await Promise.all([getCurrentExec(), getLocale()]);
  const m = accountMessages[locale].data;
  // Members see their own lines, administrators see the whole team.
  const log = (await getRepo().listAudit(exec.orgId)).filter((a) => exec.role === "admin" || a.execId === exec.id).slice(0, 50);
  return (
    <div>
      <PageHeader title={appMessages[locale].settings.title} />
      <SettingsTabs active="data" locale={locale} />
      {sp.error ? <Notice tone="error">{m.errors[sp.error]}</Notice> : null}
      <div className="space-y-6">
        <Card>
          <CardContent className="space-y-3 p-5 sm:p-6">
            <h2 className="font-semibold">{m.export}</h2>
            <p className="text-sm text-slate-600">{m.exportBody}</p>
            <a href="/api/account/export" download className={buttonVariants({ variant: "outline" })}>
              {m.export}
            </a>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="space-y-2 p-5 sm:p-6">
            <h2 className="font-semibold">{m.kept}</h2>
            <p className="text-sm text-slate-600">{m.keptBody}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="space-y-2 p-5 sm:p-6">
            <h2 className="font-semibold">{m.log}</h2>
            <p className="text-sm text-slate-600">{m.logBody}</p>
            {log.length === 0 ? <p className="text-sm text-slate-500">{m.logEmpty}</p> : null}
            <ul className="divide-y divide-slate-100 text-sm">
              {log.map((a) => (
                <li key={a.id} className="flex flex-wrap justify-between gap-x-4 py-2">
                  <span className="break-words">
                    {a.actor} {m.actions[a.action] ?? a.action}
                    {a.detail ? <span className="text-slate-500"> ({a.detail})</span> : null}
                  </span>
                  <span className="text-slate-500">{formatDate(a.createdAt, locale, exec.timezone)}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
        <Card className="border-rose-200">
          <CardContent className="space-y-3 p-5 sm:p-6">
            <h2 className="font-semibold text-rose-800">{m.delete}</h2>
            <p className="text-sm text-slate-600">{isDemoMode() ? m.demo : m.deleteBody}</p>
            <form action={deleteAccountAction} className="space-y-3">
              <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
                <input type="checkbox" name="confirm" required className="h-4 w-4 accent-rose-600" /> {m.confirm}
              </label>
              <Button type="submit" variant="destructive">
                {m.submit}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
