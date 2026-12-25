import type Stripe from "stripe";
import { appUrl, features, getEnv } from "@/lib/env";
import { logger } from "@/lib/logger";
import { getStripe } from "@/lib/stripe";
import { getRepo } from "@/server/repo";
import type { ExecProfile, Organization } from "@/types/domain";

/** Stripe retries failed cards for a while: Pro stays on during that time. */
const PAID_STATUSES = new Set(["active", "trialing", "past_due"]);
const ENDED_STATUSES = new Set(["none", "canceled", "incomplete_expired"]);

export const hasSubscription = (org: Organization): boolean => Boolean(org.stripeSubscriptionId) && !ENDED_STATUSES.has(org.subscriptionStatus);

const billingPage = () => `${appUrl()}/app/settings/billing`;

export async function createSubscriptionCheckout(exec: ExecProfile, org: Organization): Promise<string> {
  const stripe = getStripe();
  const seats = (await getRepo().listExecs(org.id)).length;
  let customer = org.stripeCustomerId;
  if (!customer) {
    customer = (await stripe.customers.create({ email: exec.email, name: org.name, metadata: { orgId: org.id } }, { idempotencyKey: `customer-${org.id}` })).id;
    await getRepo().updateOrganization(org.id, { stripeCustomerId: customer });
  }
  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    customer,
    customer_update: { name: "auto", address: "auto" },
    locale: exec.locale,
    line_items: [{ price: getEnv().STRIPE_PRO_PRICE_ID!, quantity: seats }],
    tax_id_collection: { enabled: true },
    billing_address_collection: "required",
    allow_promotion_codes: true,
    subscription_data: { metadata: { orgId: org.id } },
    success_url: `${billingPage()}?done=1`,
    cancel_url: billingPage(),
  });
  return session.url!;
}

/** Stripe's own page for invoices, card and cancellation. */
export async function createPortalSession(org: Organization, locale: ExecProfile["locale"]): Promise<string> {
  const session = await getStripe().billingPortal.sessions.create({ customer: org.stripeCustomerId!, locale, return_url: billingPage() });
  return session.url;
}

/** One paid seat per person. Called when someone joins or leaves. */
export async function syncSeats(orgId: string): Promise<void> {
  const repo = getRepo();
  const org = await repo.getOrganization(orgId);
  if (!org || !hasSubscription(org) || !features.stripe()) return;
  const quantity = Math.max(1, (await repo.listExecs(orgId)).length);
  try {
    const item = (await getStripe().subscriptions.retrieve(org.stripeSubscriptionId!)).items.data[0];
    if (item && item.quantity !== quantity) await getStripe().subscriptionItems.update(item.id, { quantity, proration_behavior: "create_prorations" });
  } catch (err) {
    logger.error("seat update failed", { orgId, quantity, err: String(err) });
  }
}

/** Reads the subscription again from Stripe, so late or repeated events cannot bring back an old state. */
export async function applySubscription(subscriptionId: string): Promise<void> {
  const repo = getRepo();
  const sub: Stripe.Subscription = await getStripe().subscriptions.retrieve(subscriptionId);
  const customer = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
  const org = await repo.getOrganizationByStripeCustomer(customer);
  if (!org) {
    logger.warn("subscription of an unknown customer", { subscriptionId });
    return;
  }
  // The end of an old subscription must not switch off a newer one.
  if (org.stripeSubscriptionId && org.stripeSubscriptionId !== sub.id && !PAID_STATUSES.has(sub.status)) return;
  const periodEnd = sub.items.data[0]?.current_period_end;
  await repo.updateOrganization(org.id, {
    plan: PAID_STATUSES.has(sub.status) ? "pro" : "free",
    stripeSubscriptionId: sub.id,
    subscriptionStatus: sub.status,
    currentPeriodEnd: periodEnd ? new Date(periodEnd * 1000).toISOString() : null,
    cancelAtPeriodEnd: sub.cancel_at_period_end || Boolean(sub.cancel_at),
  });
}
