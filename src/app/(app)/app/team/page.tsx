import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import { accountMessages } from "@/i18n/messages/account";
import { appMessages } from "@/i18n/messages/app";
import { titled } from "@/i18n/metadata";
import { getLocale } from "@/i18n/server";
import { formatDate, initials } from "@/lib/utils";
import { isPro } from "@/server/account/plan";
import { getCurrentExec } from "@/server/auth";
import { getRepo } from "@/server/repo";
import { buildVendorDatabase } from "@/server/vendors/team-history";
import { TEAM_ROLES } from "@/types/domain";
import { cancelInviteAction, changeRoleAction, inviteAction, removeMemberAction } from "../account-actions";
import { Notice, PageHeader } from "../page-header";
import { ProNotice } from "../pro-notice";

export const generateMetadata = titled((m) => m.nav.team);

export default async function TeamPage({ searchParams }: { searchParams: Promise<{ error?: string; invited?: string; done?: string; joined?: string }> }) {
  const sp = await searchParams;
  const [exec, locale] = await Promise.all([getCurrentExec(), getLocale()]);
  const repo = getRepo();
  const org = await repo.getOrganization(exec.orgId);
  const pro = isPro(org);
  const [{ rows, execs }, invites] = await Promise.all([buildVendorDatabase(exec.orgId, exec.id), repo.listInvites(exec.orgId)]);
  const pitches = await repo.listPitches({ execIds: execs.map((e) => e.id) });
  const m = appMessages[locale].team;
  const t = accountMessages[locale].team;
  const admin = exec.role === "admin";
  const stats = [
    { label: m.stats.members, value: execs.length },
    { label: m.stats.offers, value: pitches.length },
    { label: m.stats.shared, value: rows.filter((r) => r.execs.length > 1).length },
  ];
  return (
    <div className="space-y-6">
      <PageHeader title={m.title(org?.name ?? exec.companyName)} description={m.description} />
      {sp.error ? <Notice tone="error">{t.errors[sp.error] ?? t.errors.gone}</Notice> : null}
      {sp.invited ? <Notice>{t.invited(sp.invited)}</Notice> : null}
      {sp.joined ? <Notice>{t.joined}</Notice> : null}
      {sp.done ? <Notice>{t.done}</Notice> : null}
      {pro ? (
        <dl className="grid grid-cols-3 divide-x divide-slate-200 rounded-xl border border-slate-200 bg-white">
          {stats.map((s) => (
            <div key={s.label} className="flex flex-col-reverse justify-end p-4">
              <dt className="text-xs text-slate-500">{s.label}</dt>
              <dd className="text-2xl font-bold tabular-nums">{s.value}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <ProNotice locale={locale} role={exec.role}>
          {t.locked}
        </ProNotice>
      )}
      <Card>
        <CardHeader>
          <CardTitle>{m.members}</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="divide-y divide-slate-100">
            {execs.map((e) => {
              const mine = pitches.filter((p) => p.execId === e.id);
              return (
                <li key={e.id} className="flex flex-wrap items-center gap-3 py-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-100 text-sm font-semibold text-brand-800">{initials(e.fullName)}</div>
                  <div className="min-w-0 flex-1 text-sm">
                    <div className="font-medium">
                      {e.fullName} {e.id === exec.id ? <span className="text-slate-500">({appMessages[locale].common.you})</span> : null}
                    </div>
                    <div className="text-slate-500">{[e.title, t.roles[e.role]].filter(Boolean).join(", ")}</div>
                  </div>
                  {pro ? (
                    <div className="flex w-full gap-1.5 pl-12 sm:w-auto sm:pl-0">
                      <Badge variant="outline">{m.offers(mine.length)}</Badge>
                      <Badge variant="success">{m.accepted(mine.filter((p) => p.status === "accepted").length)}</Badge>
                    </div>
                  ) : null}
                  {execs.length > 1 && (admin || e.id === exec.id) ? (
                    <div className="flex w-full flex-wrap gap-2 pl-8 sm:justify-end sm:pl-0">
                      {admin && e.id !== exec.id ? (
                        <form action={changeRoleAction}>
                          <input type="hidden" name="memberId" value={e.id} />
                          <input type="hidden" name="role" value={e.role === "admin" ? "member" : "admin"} />
                          <Button type="submit" variant="ghost">
                            {e.role === "admin" ? t.makeMember : t.makeAdmin}
                          </Button>
                        </form>
                      ) : null}
                      <form action={removeMemberAction}>
                        <input type="hidden" name="memberId" value={e.id} />
                        <Button type="submit" variant="ghost" className="text-rose-700">
                          {e.id === exec.id ? t.leave : t.remove}
                        </Button>
                      </form>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </CardContent>
      </Card>
      {pro && admin ? (
        <Card>
          <CardHeader>
            <CardTitle>{t.invite}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <form action={inviteAction} className="space-y-4">
              <p className="text-sm text-slate-600">{t.inviteHint}</p>
              <div className="grid gap-4 sm:grid-cols-[1fr_12rem]">
                <div>
                  <Label htmlFor="email">{t.email}</Label>
                  <Input id="email" name="email" type="email" required autoComplete="off" />
                </div>
                <div>
                  <Label htmlFor="role">{t.role}</Label>
                  <Select id="role" name="role" defaultValue="member">
                    {TEAM_ROLES.toReversed().map((r) => (
                      <option key={r} value={r}>
                        {t.roles[r]}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>
              <p className="field-hint">{t.roleHint}</p>
              <Button type="submit">{t.send}</Button>
            </form>
            {invites.length > 0 ? (
              <div>
                <h3 className="text-sm font-semibold">{t.pending}</h3>
                <ul className="mt-1 divide-y divide-slate-100 text-sm">
                  {invites.map((i) => (
                    <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                      <span className="min-w-0 break-words">
                        {i.email} <span className="text-slate-500">({t.until(formatDate(i.expiresAt, locale, exec.timezone))})</span>
                      </span>
                      <form action={cancelInviteAction}>
                        <input type="hidden" name="inviteId" value={i.id} />
                        <Button type="submit" variant="ghost">
                          {t.cancel}
                        </Button>
                      </form>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </CardContent>
        </Card>
      ) : null}
      {pro ? (
        <Link href="/app/team/vendors" className={buttonVariants({ variant: "outline" })}>
          {m.openVendors}
        </Link>
      ) : null}
    </div>
  );
}
