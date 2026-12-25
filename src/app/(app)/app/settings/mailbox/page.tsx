import Link from "next/link";
import { Check } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { accountMessages } from "@/i18n/messages/account";
import { appMessages } from "@/i18n/messages/app";
import { getLocale } from "@/i18n/server";
import { availableProviders } from "@/lib/mailbox";
import { relativeTime } from "@/lib/utils";
import { hasPro } from "@/server/account/plan";
import { getCurrentExec } from "@/server/auth";
import { waitingFinds } from "@/server/mailbox/sync";
import { getRepo } from "@/server/repo";
import type { ExecProfile, Locale, MailboxConnection } from "@/types/domain";
import { checkMailboxAction, disconnectMailboxAction, setMailboxModeAction } from "../../account-actions";
import { Notice, PageHeader } from "../../page-header";
import { ProNotice } from "../../pro-notice";
import { SettingsTabs } from "../nav";

export async function generateMetadata() {
  return { title: accountMessages[await getLocale()].mailbox.title };
}

export default async function MailboxPage({ searchParams }: { searchParams: Promise<{ error?: string; connected?: string; disconnected?: string; saved?: string }> }) {
  const sp = await searchParams;
  const [exec, locale] = await Promise.all([getCurrentExec(), getLocale()]);
  const [box, pro] = await Promise.all([getRepo().getMailbox(exec.id), hasPro(exec)]);
  const m = accountMessages[locale].mailbox;
  return (
    <div>
      <PageHeader title={appMessages[locale].settings.title} />
      <SettingsTabs active="mailbox" locale={locale} />
      {sp.error ? <Notice tone="error">{m.errors[sp.error] ?? m.errors.failed}</Notice> : null}
      {sp.connected ? <Notice>{m.justConnected}</Notice> : null}
      {sp.disconnected ? <Notice tone="info">{m.justDisconnected}</Notice> : null}
      {sp.saved ? <Notice>{appMessages[locale].common.saved}</Notice> : null}
      <div className="space-y-6">
        {box ? <Connected box={box} exec={exec} locale={locale} pro={pro} /> : null}
        {pro || box ? null : <ProNotice locale={locale} role={exec.role} />}
        {box ? null : (
          <Card>
            <CardContent className="space-y-5 p-5 sm:p-6">
              <p className="text-slate-700">{m.intro}</p>
              <div>
                <h2 className="font-semibold">{m.does}</h2>
                <ul className="mt-2 space-y-2 text-sm text-slate-700">
                  {m.doesList.map((line) => (
                    <li key={line} className="flex gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> {line}
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-sm text-slate-500">{m.doesNot}</p>
              </div>
              {pro ? <ConnectButtons locale={locale} /> : null}
            </CardContent>
          </Card>
        )}
        <Card>
          <CardContent className="space-y-2 p-5 text-sm sm:p-6">
            <h2 className="font-semibold">{m.itTitle}</h2>
            <p className="text-slate-600">{m.itBody}</p>
            <Link href="/it" className="inline-flex min-h-9 items-center font-medium text-brand-700 underline">
              {m.itLink}
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function ConnectButtons({ locale }: { locale: Locale }) {
  const m = accountMessages[locale].mailbox;
  const providers = availableProviders();
  if (providers.length === 0) return <p className="text-sm text-slate-500">{m.none}</p>;
  return (
    <div className="flex flex-wrap gap-2">
      {providers.map((p) => (
        <form key={p} action={`/api/mailbox/${p}/start`} method="post">
          <Button type="submit">{m.connect[p]}</Button>
        </form>
      ))}
    </div>
  );
}

async function Connected({ box, exec, locale, pro }: { box: MailboxConnection; exec: ExecProfile; locale: Locale; pro: boolean }) {
  const m = accountMessages[locale].mailbox;
  const waiting = (await waitingFinds(exec.id)).length;
  return (
    <Card>
      <CardContent className="space-y-5 p-5 sm:p-6">
        <div>
          <h2 className="break-words font-semibold">{m.connected(box.email)}</h2>
          <p className="text-sm text-slate-500">{box.lastSyncAt ? m.lastSync(relativeTime(box.lastSyncAt, locale)) : m.neverSynced}</p>
          <p className="text-sm text-slate-500">{box.lookback.status === "done" ? m.searched(box.lookback.read) : m.searching(box.lookback.read)}</p>
        </div>
        {!pro ? <Notice tone="warning">{m.paused}</Notice> : null}
        {pro && box.status === "needs_reconnect" ? (
          <>
            <Notice tone="warning">{m.reconnect}</Notice>
            <ConnectButtons locale={locale} />
          </>
        ) : null}
        <div className="flex flex-wrap gap-2">
          {waiting > 0 ? (
            <Link href="/app/finds" className={buttonVariants()}>
              {m.seeFinds(waiting)}
            </Link>
          ) : null}
          {pro && box.status === "active" ? (
            <form action={checkMailboxAction}>
              <Button type="submit" variant="outline">
                {m.checkNow}
              </Button>
            </form>
          ) : null}
        </div>
        <form action={setMailboxModeAction} className="space-y-3 rounded-xl border border-slate-200 p-4">
          <fieldset>
            <legend className="text-sm font-medium">{m.mode}</legend>
            {(["auto", "ask_first"] as const).map((mode) => (
              <label key={mode} className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
                <input type="radio" name="mode" value={mode} defaultChecked={box.mode === mode} className="h-4 w-4 accent-brand-600" /> {m.modes[mode]}
              </label>
            ))}
          </fieldset>
          <Button type="submit" variant="outline">
            {appMessages[locale].common.save}
          </Button>
        </form>
        <form action={disconnectMailboxAction} className="flex flex-wrap items-center gap-3">
          <Button type="submit" variant="outline">
            {m.disconnect}
          </Button>
          <span className="text-sm text-slate-500">{m.disconnectHint}</span>
        </form>
      </CardContent>
    </Card>
  );
}
