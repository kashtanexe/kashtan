import Link from "next/link";
import { saveIntakeAction } from "@/app/(app)/app/actions";
import { CopyButton } from "@/components/copy-button";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/input";
import { appMessages } from "@/i18n/messages/app";
import { forwardingAddress, publicAlias } from "@/lib/email/headers";
import { appUrl, mailDomains } from "@/lib/env";
import type { ExecProfile, Locale } from "@/types/domain";

/** The three ways in, and the settings of the address. Used during setup and in Settings. */
export function AddressSetup({ exec, locale, back }: { exec: ExecProfile; locale: Locale; back: string }) {
  const m = appMessages[locale].onboarding.address;
  const link = `${appUrl()}/in/${exec.slug}`;
  const values = [
    { value: forwardingAddress(exec.aliasLocalPart, exec.aliasSecret), copy: forwardingAddress(exec.aliasLocalPart, exec.aliasSecret) },
    { value: link, copy: m.signature(link) },
    { value: publicAlias(exec.aliasLocalPart), copy: publicAlias(exec.aliasLocalPart) },
  ];
  return (
    <div className="flex flex-col gap-6">
      <Card className={exec.onboardedAt ? undefined : "opacity-60"}>
        <CardContent className="p-5 sm:p-6">
          <ol className="divide-y divide-slate-100">
            {m.channels.map((c, i) => (
              <li key={c.title} className="space-y-2 py-4 first:pt-0 last:pb-0">
                <h2 className="font-medium">{c.title}</h2>
                <p className="text-sm text-slate-600">{c.body}</p>
                <div className="flex flex-wrap items-center gap-2">
                  <code className="break-all rounded-md bg-slate-100 px-2 py-1.5 text-sm text-slate-800">{values[i]!.value}</code>
                  <CopyButton value={values[i]!.copy} label={m.copy} copiedLabel={m.copied} />
                </div>
              </li>
            ))}
          </ol>
          <Link href={`/in/${exec.slug}`} target="_blank" className={buttonVariants({ variant: "outline", className: "mt-4" })}>
            {m.preview}
          </Link>
        </CardContent>
      </Card>
      <Card className={exec.onboardedAt ? undefined : "order-first"}>
        <CardHeader>
          <CardTitle>{m.settings}</CardTitle>
        </CardHeader>
        <CardContent>
          <form action={saveIntakeAction} className="space-y-4">
            <input type="hidden" name="back" value={back} />
            <div>
              <Label htmlFor="aliasLocalPart">{m.alias}</Label>
              <div className="flex items-center gap-2 text-sm text-slate-500">
                <Input id="aliasLocalPart" name="aliasLocalPart" defaultValue={exec.aliasLocalPart} required maxLength={40} autoCapitalize="none" />@{mailDomains().inbound}
              </div>
            </div>
            <div>
              <Label htmlFor="verifiedAddresses">{m.senders}</Label>
              <Textarea id="verifiedAddresses" name="verifiedAddresses" rows={2} defaultValue={exec.verifiedAddresses.join("\n")} autoCapitalize="none" className="min-h-[64px]" />
              <p className="field-hint">{m.sendersHint}</p>
            </div>
            <Button type="submit" size={exec.onboardedAt ? "default" : "lg"}>
              {exec.onboardedAt ? appMessages[locale].common.save : m.submit}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
