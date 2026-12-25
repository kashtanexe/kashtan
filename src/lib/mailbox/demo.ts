import type { MailClient, OAuthProvider } from "./types";

/** An invented mailbox, so the connection can be tried without a real one. */
interface DemoMail {
  id: string;
  from: string;
  name: string;
  subject: string;
  text: string;
  daysAgo: number;
  bulk?: boolean;
}

const MAILS: DemoMail[] = [
  {
    id: "demo-new",
    from: "sofia.lindqvist@keystrand.example",
    name: "Sofia Lindqvist",
    subject: "Privileged access without a vault project",
    text: "Hi Claire,\n\nWe help payment companies remove standing admin rights in four weeks. Our platform is hosted in the EU and ISO 27001 certified. Would you be open to a 20 minute call next week?\n\nSofia Lindqvist, Keystrand",
    daysAgo: 0,
  },
  {
    id: "demo-1",
    from: "marc.delorme@oriveo-secure.example",
    name: "Marc Delorme",
    subject: "NIS2 et DORA : votre plan de tests",
    text: "Bonjour Claire,\n\nNous accompagnons des établissements de paiement européens sur les tests de résilience DORA et NIS2. Notre plateforme est hébergée dans l'Union européenne, certifiée ISO 27001, et s'intègre à votre SIEM. Seriez-vous disponible pour un court échange la semaine prochaine ?\n\nMarc Delorme, Oriveo",
    daysAgo: 23,
  },
  {
    id: "demo-2",
    from: "marc.delorme@oriveo-secure.example",
    name: "Marc Delorme",
    subject: "RE: NIS2 et DORA : votre plan de tests",
    text: "Bonjour Claire,\n\nJe me permets de revenir vers vous. Notre solution couvre les tests DORA de bout en bout. Un rapide échange de 15 min vous conviendrait-il ?\n\nMarc",
    daysAgo: 16,
  },
  {
    id: "demo-3",
    from: "hannah.weiss@tidelock.example",
    name: "Hannah Weiss",
    subject: "Cut SIEM cost for card issuers",
    text: "Hello Claire,\n\nOur platform reduces SIEM storage cost by 40% and integrates with Microsoft Sentinel and Splunk. A European card issuer went live in 6 weeks, case study attached. Worth a chat?\n\nHannah, Tidelock",
    daysAgo: 41,
  },
  {
    id: "demo-4",
    from: "tom@brightdesk-seating.example",
    name: "Tom Harper",
    subject: "Ergonomic chairs for your team",
    text: "Hi,\n\nOur products help teams sit better. We can save you 20% on office chairs this quarter. Can we book a 15 min call this week?\n\nTom",
    daysAgo: 8,
  },
  { id: "demo-5", from: "lucas.meyer@northwindpay.example", name: "Lucas Meyer", subject: "Budget Q1", text: "Hi Claire, can we go through our tool budget this week? 20 min is enough.", daysAgo: 3 },
  { id: "demo-6", from: "ines.robert@cartelis-bank.example", name: "Inès Robert", subject: "Security questionnaire", text: "Hi Claire, thank you for the call. Could you send the pilot results by Friday?", daysAgo: 5 },
  { id: "demo-7", from: "news@securityweekly-digest.example", name: "Security Weekly", subject: "Weekly roundup", text: "This week's newsletter. View in browser. Unsubscribe.", daysAgo: 2, bulk: true },
  { id: "demo-8", from: "billing@cloudhost.example", name: "Cloudhost", subject: "Your invoice", text: "Your invoice number 20418 is ready. Payment confirmation will follow.", daysAgo: 12 },
];

/** Demo tokens carry the moment of connection, so the "new" email always arrives after it. */
export const demo: OAuthProvider = {
  authUrl: ({ state, redirectUri }) => `${redirectUri}?${new URLSearchParams({ code: "demo", state })}`,
  exchange: async () => ({ accessToken: String(Date.now()), refreshToken: String(Date.now()) }),
  refresh: async (refreshToken) => ({ accessToken: refreshToken, refreshToken: null }),
  address: async () => "claire.dubois@northwindpay.example",
  client: (accessToken) => demoClient(Number(accessToken)),
};

function demoClient(connectedAt: number): MailClient {
  const receivedAt = (m: DemoMail) => new Date(m.daysAgo === 0 ? connectedAt + 60_000 : connectedAt - m.daysAgo * 86_400_000).toISOString();
  return {
    async listInbox({ since, until }) {
      const messages = MAILS.filter((m) => receivedAt(m) >= since && (!until || receivedAt(m) < until)).map((m) => ({
        id: m.id,
        fromEmail: m.from,
        fromName: m.name,
        subject: m.subject,
        receivedAt: receivedAt(m),
        headers: m.bulk ? [{ Name: "List-Unsubscribe", Value: "<https://example.com>" }] : [],
      }));
      return { messages, next: null };
    },
    readText: async (id) => MAILS.find((m) => m.id === id)?.text ?? "",
    sentTo: async () => ["ines.robert@cartelis-bank.example"],
    ensureFolder: async () => "demo-folder",
    move: async () => {},
  };
}
