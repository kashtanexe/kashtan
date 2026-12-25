import type { Locale } from "@/types/domain";
import { button, cardBlock, esc, ghostButton, hello, layout, letter, type CardData, type RenderedEmail } from "./components/layout";

/** Emails to FILTR users. */
interface Base {
  locale: Locale;
  execFirstName: string;
}

export function newMatchEmail(p: Base & { card: CardData; reviewBy: string | null; acceptUrl: string; passUrls: { label: string; url: string }[] }): RenderedEmail {
  const fr = p.locale === "fr";
  const { card } = p;
  const subject = card.fastTrack
    ? fr
      ? `À étudier avant le ${p.reviewBy} : ${card.company}`
      : `To review by ${p.reviewBy}: ${card.company}`
    : fr
      ? `${card.company} correspond à ${card.score} % de vos critères`
      : `${card.company} matches ${card.score}% of your criteria`;
  const accept = fr ? "Accepter et proposer un rendez-vous" : "Accept and offer a meeting";
  const body = `<p>${esc(hello(p.execFirstName, p.locale))}</p>
<p>${esc(card.fastTrack ? (fr ? "Ce fournisseur a payé pour une lecture garantie. Sans décision de votre part, il sera remboursé." : "This vendor paid for a guaranteed review. Without a decision from you, they are refunded.") : fr ? "Une offre correspond à vos critères." : "An offer matches your criteria.")}</p>
${cardBlock(card, p.locale)}
<p style="margin:16px 0 6px 0;">${button(p.acceptUrl, accept, "#047857")}</p>
<p style="margin:10px 0 4px 0;font-size:13px;color:#64748b;">${fr ? "Ou refuser :" : "Or decline:"}</p>
<p>${p.passUrls.map((x) => ghostButton(x.url, x.label)).join("")}</p>`;
  return {
    subject,
    html: layout({ locale: p.locale, preheader: card.oneLiner, body, footer: fr ? "Ces boutons fonctionnent sans connexion pendant 14 jours. Ne transférez pas cet email." : "These buttons work without signing in for 14 days. Do not forward this email." }),
    text: [subject, card.oneLiner, ...card.tldr, `${accept}: ${p.acceptUrl}`, `${fr ? "Voir le détail" : "See the details"}: ${card.url}`].join("\n\n"),
  };
}

export function unknownSenderEmail(p: Base & { subject: string; appUrl: string }): RenderedEmail {
  return p.locale === "fr"
    ? letter({
        ...p,
        to: p.execFirstName,
        subject: `Expéditeur introuvable : « ${p.subject} »`,
        before: [`Vous avez transféré « ${p.subject} », mais nous n'avons pas pu trouver l'expéditeur d'origine. Personne n'a été contacté.`, "Transférez-le à nouveau depuis votre messagerie, sans supprimer les lignes De, Date et Objet."],
        action: { label: "Voir l'activité", url: p.appUrl },
        footer: "Envoyé par FILTR.",
      })
    : letter({
        ...p,
        to: p.execFirstName,
        subject: `Sender not found: "${p.subject}"`,
        before: [`You forwarded "${p.subject}", but we could not find the original sender. Nobody was contacted.`, "Forward it again from your mailbox, and keep the From, Date and Subject lines."],
        action: { label: "See the activity", url: p.appUrl },
        footer: "Sent by FILTR.",
      });
}

export interface DigestData extends Base {
  stats: { received: number; waiting: number; filtered: number; accepted: number; passed: number };
  cards: (CardData & { acceptUrl: string; reviewBy: string | null })[];
  filtered: { company: string; reason: string }[];
  inboxUrl: string;
  filteredUrl: string;
  settingsUrl: string;
}

export function weeklyDigestEmail(d: DigestData): RenderedEmail {
  const { stats: s, locale } = d;
  const fr = locale === "fr";
  const plural = (n: number, one: string, many: string) => `${n} ${n > 1 || (!fr && n === 0) ? many : one}`;
  const subject =
    s.waiting > 0
      ? fr
        ? `${plural(s.waiting, "offre attend", "offres attendent")} votre décision`
        : `${plural(s.waiting, "offer is", "offers are")} waiting for your decision`
      : fr
        ? "Rien à décider cette semaine"
        : "Nothing to decide this week";
  const intro = fr
    ? `Cette semaine, vous avez reçu ${plural(s.received, "offre", "offres")} de fournisseurs. FILTR en a écarté ${s.filtered}.`
    : `This week you received ${plural(s.received, "vendor offer", "vendor offers")}. FILTR filtered out ${s.filtered}.`;
  const decided = fr ? `Vos décisions : ${plural(s.accepted, "acceptée", "acceptées")}, ${plural(s.passed, "refusée", "refusées")}.` : `Your decisions: ${s.accepted} accepted, ${s.passed} declined.`;
  const accept = fr ? "Accepter et proposer un rendez-vous" : "Accept and offer a meeting";
  const by = (date: string) => (fr ? `à étudier avant le ${date}` : `review by ${date}`);

  const cards = d.cards
    .map((c) => `${cardBlock(c, locale)}<p style="margin:-4px 0 16px 2px;font-size:13px;"><a href="${esc(c.acceptUrl)}" style="color:#047857;font-weight:600;text-decoration:none;">${accept}</a>${c.reviewBy ? ` <span style="color:#b45309;">(${esc(by(c.reviewBy))})</span>` : ""}</p>`)
    .join("");
  const filtered =
    d.filtered.length > 0
      ? `<h2 style="font-size:16px;margin:24px 0 6px 0;">${fr ? "Écartées cette semaine" : "Filtered out this week"}</h2>
<ul style="margin:0 0 10px 18px;padding:0;color:#475569;font-size:14px;">${d.filtered.map((f) => `<li><strong>${esc(f.company)}</strong> : ${esc(f.reason)}</li>`).join("").replace(/<\/strong> :/g, fr ? "</strong> :" : "</strong>:")}</ul>
<p style="font-size:14px;"><a href="${esc(d.filteredUrl)}" style="color:#254beb;">${fr ? "Vérifier tout ce qui a été écarté" : "Check everything that was filtered out"}</a></p>`
      : "";
  const body = `<p>${esc(hello(d.execFirstName, locale))}</p>
<p>${esc(intro)}</p>
${d.cards.length > 0 ? `<h2 style="font-size:16px;margin:18px 0 4px 0;">${fr ? "En attente de votre décision" : "Waiting for your decision"}</h2>${cards}` : ""}
<p style="margin:20px 0;">${button(d.inboxUrl, fr ? "Ouvrir FILTR" : "Open FILTR")}</p>
${filtered}
<p style="font-size:14px;color:#475569;">${esc(decided)}</p>`;
  return {
    subject,
    html: layout({ locale, preheader: intro, body, footer: fr ? `Envoyé chaque vendredi à 8 h. Pour changer ce réglage : ${d.settingsUrl}` : `Sent every Friday at 8:00. To change this: ${d.settingsUrl}` }),
    text: [hello(d.execFirstName, locale), intro, ...d.cards.map((c) => `${c.company} (${c.score}%): ${c.oneLiner}\n${c.url}`), ...d.filtered.map((f) => `- ${f.company}: ${f.reason}`), decided, d.inboxUrl].join("\n\n"),
  };
}
