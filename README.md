# FILTR

FILTR sits between a busy IT decision maker and the vendors who write to them. Each vendor gets a few questions built from the client's own criteria. FILTR compares the answers with those criteria, and the client sees only the offers that match.

1. **Criteria.** The client uploads an existing requirements document (cahier des charges), writes one sentence, or picks a ready-made list. Each line becomes *Must have*, *Nice to have* or *Ignore*.
2. **Vendor emails arrive** by forwarding, a personal FILTR address, a public link, or a connected Outlook or Gmail mailbox. Connecting a mailbox also finds the vendor emails of the last 90 days that never got an answer.
3. **The vendor answers** a two-minute form. One follow-up is sent if a must have stays unclear.
4. **AI judges each criterion** and quotes its proof. The score itself is computed by code (`src/server/scoring/total.ts`), so the same verdicts always give the same score.
5. **The client accepts or declines** in one tap, in the app or from the email. A summary arrives on Friday morning.

Every screen and email exists in French and English.

## Run it

Node.js 20.11 or later.

```bash
npm install
npm run dev                  # http://localhost:3000, in demo mode, no key needed
DEMO_LOCALE=fr npm run dev   # the same with French example data
```

| Command | What it does |
|---|---|
| `npm test` | Unit tests |
| `npm run build && npm run e2e` | The client's and the vendor's journeys in a real browser, in both languages. Needs `npx playwright install chromium` once, or `CHROMIUM_PATH` |
| `npm run eval` | Scoring examples, including vendors who try to trick the AI. Uses Claude when `ANTHROPIC_API_KEY` is set (this costs money), otherwise the rules |
| `npm run typecheck` | Type check |
| `npm run seed:generate`, `npm run fixtures:generate` | Regenerate the example data and the test emails |

## Demo mode and live mode

Without the three Supabase keys, FILTR runs in **demo mode**: example data, no login, no email sent, simulated payments. Setting only `ANTHROPIC_API_KEY` adds the real AI to the demo.

- The example data is shared by all visitors of a demo deployment. On Vercel it lives in each instance's temporary folder, so changes can disappear.
- Once Supabase is connected, the site is live and has no demo. To keep a public demo, deploy the same repository a second time without keys.

## Go live

Copy the names from [`.env.example`](.env.example). `GET /api/health` shows which services are active.

**Vercel.** Import the repository. The scheduled jobs in `vercel.json` run every 5 minutes and every hour, which needs the Pro plan. Set `NEXT_PUBLIC_APP_URL`, `TOKEN_SECRET` and `CRON_SECRET`.

**Supabase.** Create a project in the EU. Run `npx supabase link --project-ref <ref>` and `npx supabase db push`. Do not load `supabase/seed.sql`: it is example data. In Auth, set the site URL and allow `https://<app>/auth/callback`. Set up your own SMTP sender, because the built-in one is limited to a few emails per hour.

**Postmark.** Create the message streams `challenges` and `digests`. Verify `MAIL_FROM_DOMAIN`, and point the MX record of `INBOUND_DOMAIN` to `inbound.postmarkapp.com`. Webhooks:
- inbound: `https://USER:PASSWORD@<app>/api/webhooks/inbound-email`
- bounces, spam complaints and subscription changes: `https://USER:PASSWORD@<app>/api/webhooks/email-events`

Keep Postmark's spam checks on for the inbound server. FILTR reads their result (`X-Spam-Tests`) to know that a forward really comes from the client, and refuses the forward without it.

**Anthropic.** Set `ANTHROPIC_API_KEY`. Claude Opus 5.6 needs 30-day data retention on the account, and the data processing page says so. If Claude refuses or fails, a fallback model or the rules answer instead.

**Stripe.** Create a monthly price per seat and set `STRIPE_PRO_PRICE_ID`. If it is not €49, change `PRO_PRICE_EUR` in `src/i18n/messages/site.ts`. Turn on the customer portal. Webhook `https://<app>/api/webhooks/stripe` with these events: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.expired`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `charge.refunded`.

**Outlook.** In Microsoft Entra, register a multi-tenant app with the redirect address `https://<app>/api/mailbox/outlook/callback` and the delegated permissions `Mail.ReadWrite`, `User.Read` and `offline_access`. Most client companies need one approval from their administrator; the page `/it` is written for them.

**Gmail.** In Google Cloud, enable the Gmail API and create a web client with the redirect address `https://<app>/api/mailbox/gmail/callback` and the scope `gmail.modify`. Google classes this scope as restricted: a public app needs Google's verification and a yearly security assessment. Until then, only listed test users can connect.

**Legal pages.** Fill in the `COMPANY_*` variables and `CONTACT_EMAIL`, and have a lawyer read `/legal/*` before the first client.

## Where things are

```
src/app/(marketing)     website, legal pages, page for IT teams
src/app/(app)/app       the client's side
src/app/in, src/app/pitch   the vendor's side
src/app/a               one-click buttons from emails
src/app/api             webhooks, scheduled jobs, mailbox sign-in, data export
src/server              the logic, without any screen: intake, criteria, scoring, pitches,
                        mailbox, payments, digest, account, repo (demo and Supabase)
src/i18n                French and English texts
emails                  email templates
supabase/migrations     database
tests                   unit, e2e, eval
```

The states of an offer are in `src/server/pitches/state-machine.ts`.

## Safety

- FILTR writes to a vendor only if the forward really comes from the client, and at most once every 30 days per vendor and client. It never answers robots, newsletters or people who opted out.
- What vendors write is treated as data. Attempts to instruct the AI are detected and shown to the client.
- Mailbox access is encrypted, FILTR stores only the emails it takes for vendor offers, and disconnecting forgets the access.
- Vendors never see the client's budget or which criteria are must haves.
- Signed-in users can read only their own data in the database. Every change goes through the server.
