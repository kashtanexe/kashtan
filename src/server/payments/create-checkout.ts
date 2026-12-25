import { vendorMessages } from "@/i18n/messages/vendor";
import { features, isDemoMode } from "@/lib/env";
import { getStripe } from "@/lib/stripe";
import { signToken } from "@/lib/tokens";
import { firstName, randomId } from "@/lib/utils";
import { briefUrl, statusUrl } from "@/server/pitches/links";
import { getRepo } from "@/server/repo";
import { markPaymentPaid } from "./handle-stripe-event";

/**
 * Create a Fast-Track checkout. With Stripe keys: a real Checkout Session.
 * In demo mode: a pending payment and a simulated checkout page.
 */
export async function createFastTrackCheckout(pitchId: string): Promise<{ url: string }> {
  const repo = getRepo();
  const pitch = await repo.getPitch(pitchId);
  if (!pitch) throw new Error("Pitch not found");
  const exec = (await repo.getExec(pitch.execId))!;
  const contact = await repo.getContact(pitch.contactId);
  const m = vendorMessages[pitch.locale];

  if (features.stripe()) {
    const session = await getStripe().checkout.sessions.create({
      mode: "payment",
      locale: pitch.locale,
      customer_email: contact?.email,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: exec.currency.toLowerCase(),
            unit_amount: exec.fastTrackPriceCents,
            product_data: {
              name: m.checkout.by(exec.fullName),
              description: m.form.fastBody(firstName(exec.fullName)),
            },
          },
        },
      ],
      payment_intent_data: { metadata: { pitchId } },
      metadata: { pitchId, charity: String(exec.charityEnabled) },
      success_url: `${statusUrl(pitchId)}&sent=1`,
      cancel_url: `${briefUrl(pitchId)}&cancelled=1`,
    });
    await repo.createPayment({
      pitchId,
      provider: "stripe",
      checkoutSessionId: session.id,
      paymentIntentId: null,
      amountCents: exec.fastTrackPriceCents,
      currency: exec.currency,
      status: "pending",
      charity: exec.charityEnabled,
      slaDeadline: null,
      refundId: null,
      paidAt: null,
      refundedAt: null,
    });
    return { url: session.url! };
  }

  if (!isDemoMode()) throw new Error("Payments are not connected");
  const sessionId = randomId("cs_demo");
  await repo.createPayment({
    pitchId,
    provider: "demo",
    checkoutSessionId: sessionId,
    paymentIntentId: null,
    amountCents: exec.fastTrackPriceCents,
    currency: exec.currency,
    status: "pending",
    charity: exec.charityEnabled,
    slaDeadline: null,
    refundId: null,
    paidAt: null,
    refundedAt: null,
  });
  const token = signToken({ p: "pitch", s: pitchId });
  return { url: `/pitch/${pitchId}/checkout?session=${sessionId}&t=${encodeURIComponent(token)}` };
}

/** Demo checkout "Pay" button. */
export async function completeDemoCheckout(sessionId: string) {
  if (!isDemoMode()) throw new Error("Demo only");
  return markPaymentPaid(sessionId, `pi_demo_${sessionId.slice(-8)}`);
}
