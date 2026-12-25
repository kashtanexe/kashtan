import { notFound } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { vendorMessages } from "@/i18n/messages/vendor";
import { getLocale } from "@/i18n/server";
import { features } from "@/lib/env";
import { firstName, formatMoney } from "@/lib/utils";
import { canAccessPitch } from "@/server/pitches/access";
import { getRepo } from "@/server/repo";
import { VendorShell } from "../../../vendor-shell";
import { completeDemoPaymentAction } from "../actions";

/** Stands in for Stripe Checkout while Stripe is not connected. Not reachable once it is. */
export default async function TestCheckoutPage({ params, searchParams }: { params: Promise<{ pitchId: string }>; searchParams: Promise<{ session?: string; t?: string }> }) {
  const { pitchId } = await params;
  const sp = await searchParams;
  if (features.stripe() || !sp.session || !canAccessPitch(pitchId, sp.t)) notFound();
  const repo = getRepo();
  const [payment, pitch, locale] = await Promise.all([repo.getPaymentBySession(sp.session), repo.getPitch(pitchId), getLocale()]);
  if (!payment || !pitch || payment.pitchId !== pitchId) notFound();
  const exec = (await repo.getExec(pitch.execId))!;
  const m = vendorMessages[locale];
  const price = formatMoney(payment.amountCents, payment.currency, locale);
  return (
    <VendorShell>
      <Card className="mx-auto max-w-md">
        <CardContent className="space-y-5 p-6">
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">{m.checkout.notice}</p>
          <div>
            <h1 className="text-sm text-slate-500">{m.checkout.by(exec.fullName)}</h1>
            <div className="text-3xl font-bold">{price}</div>
            <p className="mt-1 text-sm text-slate-500">{m.form.fastBody(firstName(exec.fullName))}</p>
          </div>
          <form action={completeDemoPaymentAction.bind(null, pitchId, sp.session, sp.t ?? "")}>
            <Button type="submit" size="lg" className="w-full">
              {m.checkout.pay(price)}
            </Button>
          </form>
        </CardContent>
      </Card>
    </VendorShell>
  );
}
