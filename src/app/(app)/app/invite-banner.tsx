import { Button } from "@/components/ui/button";
import { accountMessages } from "@/i18n/messages/account";
import { pendingInvites } from "@/server/account/team";
import type { ExecProfile, Locale } from "@/types/domain";
import { acceptInviteAction, declineInviteAction } from "./account-actions";

export async function InviteBanner({ exec, locale }: { exec: ExecProfile; locale: Locale }) {
  const invites = await pendingInvites(exec);
  const m = accountMessages[locale].team;
  return invites.map(({ invite, org }) => (
    <div key={invite.id} className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-brand-200 bg-brand-50 p-5">
      <div>
        <h2 className="font-semibold">{m.banner(org.name)}</h2>
        <p className="text-sm text-slate-600">{m.bannerBody}</p>
      </div>
      <div className="flex gap-2">
        <form action={acceptInviteAction}>
          <input type="hidden" name="inviteId" value={invite.id} />
          <Button type="submit">{m.join}</Button>
        </form>
        <form action={declineInviteAction}>
          <input type="hidden" name="inviteId" value={invite.id} />
          <Button type="submit" variant="outline">
            {m.decline}
          </Button>
        </form>
      </div>
    </div>
  ));
}
