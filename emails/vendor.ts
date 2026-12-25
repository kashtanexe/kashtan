import type { Locale, PassReason } from "@/types/domain";
import { letter, type RenderedEmail } from "./components/layout";

/** Every email a vendor can receive. Short, one link, in the language the vendor wrote in. */
interface Base {
  locale: Locale;
  vendorFirstName: string;
  execFirstName: string;
}

const reply = (subject: string, fallback: string) => (subject ? `Re: ${subject.replace(/^(re|tr|fw|fwd)\s*:\s*/i, "")}` : fallback);

export function challengeEmail(p: Base & { execTitle: string; companyName: string; originalSubject: string; briefUrl: string; fastTrackPrice: string | null }): RenderedEmail {
  const who = [p.execTitle, p.companyName].filter(Boolean).join(", ");
  const name = p.execFirstName + (who ? ` (${who})` : "");
  if (p.locale === "fr") {
    return letter({
      ...p,
      to: p.vendorFirstName,
      subject: reply(p.originalSubject, `Votre message à ${p.execFirstName}`),
      before: [`Merci pour votre message à ${name}. ${p.execFirstName} étudie les offres à partir de quelques questions courtes. Comptez environ 2 minutes.`],
      action: { label: "Répondre aux questions", url: p.briefUrl },
      after: [
        `Si votre offre correspond aux besoins actuels de ${p.execFirstName}, elle lui sera présentée directement.`,
        ...(p.fastTrackPrice ? [`Vous pouvez aussi choisir une lecture garantie sous 7 jours (${p.fastTrackPrice}, remboursés automatiquement si le délai n'est pas tenu).`] : []),
      ],
    });
  }
  return letter({
    ...p,
    to: p.vendorFirstName,
    subject: reply(p.originalSubject, `Your message to ${p.execFirstName}`),
    before: [`Thank you for writing to ${name}. ${p.execFirstName} reviews offers through a few short questions. It takes about 2 minutes.`],
    action: { label: "Answer the questions", url: p.briefUrl },
    after: [
      `If your offer matches what ${p.execFirstName} needs now, it will be shown to them directly.`,
      ...(p.fastTrackPrice ? [`You can also choose a guaranteed review within 7 days (${p.fastTrackPrice}, refunded automatically if the deadline is missed).`] : []),
    ],
  });
}

export function challengeReminderEmail(p: Base & { originalSubject: string; briefUrl: string }): RenderedEmail {
  return p.locale === "fr"
    ? letter({
        ...p,
        to: p.vendorFirstName,
        subject: reply(p.originalSubject, `Rappel : vos réponses pour ${p.execFirstName}`),
        before: [`${p.execFirstName} n'étudie que les offres dont les questions sont remplies. Le formulaire reste ouvert encore quelques jours.`],
        action: { label: "Répondre aux questions", url: p.briefUrl },
        after: ["C'est le seul rappel que nous enverrons."],
      })
    : letter({
        ...p,
        to: p.vendorFirstName,
        subject: reply(p.originalSubject, `Reminder: your answers for ${p.execFirstName}`),
        before: [`${p.execFirstName} only reviews offers with the questions filled in. The form stays open for a few more days.`],
        action: { label: "Answer the questions", url: p.briefUrl },
        after: ["This is the only reminder we will send."],
      });
}

export function vendorVerifyEmail(p: Base & { briefUrl: string }): RenderedEmail {
  return p.locale === "fr"
    ? letter({
        ...p,
        to: p.vendorFirstName,
        subject: `Confirmez votre adresse pour écrire à ${p.execFirstName}`,
        before: [`Ouvrez ce lien pour confirmer votre adresse et présenter votre offre à ${p.execFirstName}.`],
        action: { label: "Confirmer et commencer", url: p.briefUrl },
        after: ["Si vous n'êtes pas à l'origine de cette demande, ignorez cet email."],
      })
    : letter({
        ...p,
        to: p.vendorFirstName,
        subject: `Confirm your address to write to ${p.execFirstName}`,
        before: [`Open this link to confirm your address and present your offer to ${p.execFirstName}.`],
        action: { label: "Confirm and start", url: p.briefUrl },
        after: ["If you did not ask for this, ignore this email."],
      });
}

export function followUpEmail(p: Base & { questions: string[]; url: string }): RenderedEmail {
  const list = p.questions.map((q) => `• ${q}`).join("\n");
  const one = p.questions.length === 1;
  return p.locale === "fr"
    ? letter({
        ...p,
        to: p.vendorFirstName,
        subject: one ? `Une dernière question pour ${p.execFirstName}` : `Dernières questions pour ${p.execFirstName}`,
        before: [`Merci pour vos réponses. ${one ? "Un point important reste" : "Des points importants restent"} à préciser avant de présenter votre offre à ${p.execFirstName} :`, list],
        action: { label: "Répondre", url: p.url },
        after: ["Sans réponse sous 7 jours, votre offre ne pourra pas être présentée."],
      })
    : letter({
        ...p,
        to: p.vendorFirstName,
        subject: one ? `One last question for ${p.execFirstName}` : `Last questions for ${p.execFirstName}`,
        before: [`Thank you for your answers. ${one ? "One important point is" : "Some important points are"} still unclear before your offer can be shown to ${p.execFirstName}:`, list],
        action: { label: "Reply", url: p.url },
        after: ["Without a reply within 7 days, your offer cannot be shown."],
      });
}

export function pitchReceivedEmail(p: Base & { reviewBy: string | null; statusUrl: string }): RenderedEmail {
  const fr = p.locale === "fr";
  const before = p.reviewBy
    ? fr
      ? `Votre paiement est confirmé. ${p.execFirstName} étudiera votre offre avant le ${p.reviewBy}. Sinon, vous serez remboursé automatiquement.`
      : `Your payment is confirmed. ${p.execFirstName} will review your offer by ${p.reviewBy}. If not, you are refunded automatically.`
    : fr
      ? `Vos réponses sont bien arrivées. Si votre offre correspond aux besoins actuels de ${p.execFirstName}, elle lui sera présentée et vous recevrez sa réponse par email.`
      : `Your answers have arrived. If your offer matches what ${p.execFirstName} needs now, it will be shown to them and you will get their answer by email.`;
  return letter({
    ...p,
    to: p.vendorFirstName,
    subject: fr ? `Vos réponses pour ${p.execFirstName} sont arrivées` : `Your answers for ${p.execFirstName} have arrived`,
    before: [before],
    action: { label: fr ? "Suivre ma demande" : "Check the status", url: p.statusUrl },
  });
}

export function pitchAcceptedEmail(p: Base & { execFullName: string; bookingUrl: string }): RenderedEmail {
  const fr = p.locale === "fr";
  return letter({
    ...p,
    to: p.vendorFirstName,
    subject: fr ? `${p.execFirstName} souhaite vous rencontrer` : `${p.execFirstName} would like to meet`,
    before: [
      fr ? `Bonne nouvelle : ${p.execFullName} a étudié votre offre et souhaite un premier échange.` : `Good news: ${p.execFullName} reviewed your offer and would like a first call.`,
      ...(p.bookingUrl ? [] : [fr ? `${p.execFirstName} vous proposera un créneau par email.` : `${p.execFirstName} will suggest a time by email.`]),
    ],
    action: p.bookingUrl ? { label: fr ? "Choisir un créneau" : "Pick a time", url: p.bookingUrl, color: "#047857" } : undefined,
    after: [fr ? "Préparez les points décrits dans vos réponses : la discussion partira de là." : "Be ready to discuss the points in your answers: the call will start from there."],
  });
}

/** What the vendor reads. Softer than the label the exec picks. */
const PASS_TEXT: Record<Locale, Record<PassReason, string>> = {
  en: {
    not_priority: "This is not a priority right now.",
    have_solution: "A solution is already in place.",
    budget: "There is no budget for this right now.",
    wrong_person: "Another person or team handles this topic.",
    not_credible: "The proof provided was not specific enough.",
  },
  fr: {
    not_priority: "Ce sujet n'est pas une priorité actuellement.",
    have_solution: "Une solution est déjà en place.",
    budget: "Aucun budget n'est prévu pour ce sujet actuellement.",
    wrong_person: "Une autre personne ou équipe s'occupe de ce sujet.",
    not_credible: "Les preuves fournies n'étaient pas assez précises.",
  },
};

export function pitchPassedEmail(p: Base & { reason: PassReason }): RenderedEmail {
  const fr = p.locale === "fr";
  return letter({
    ...p,
    to: p.vendorFirstName,
    subject: fr ? `Réponse à votre offre pour ${p.execFirstName}` : `Answer to your offer for ${p.execFirstName}`,
    before: [
      fr ? `Merci d'avoir pris le temps de répondre. ${p.execFirstName} a étudié votre offre et ne souhaite pas donner suite pour le moment.` : `Thank you for taking the time to answer. ${p.execFirstName} reviewed your offer and will not go further for now.`,
      `${fr ? "Raison : " : "Reason: "}${PASS_TEXT[p.locale][p.reason]}`,
    ],
    after: [fr ? "Les besoins évoluent : vous pourrez proposer une nouvelle offre dans quelques mois." : "Needs change: you are welcome to send a new offer in a few months."],
  });
}

export function fastTrackRefundedEmail(p: Base & { amount: string }): RenderedEmail {
  const fr = p.locale === "fr";
  return letter({
    ...p,
    to: p.vendorFirstName,
    subject: fr ? `Remboursement : votre offre pour ${p.execFirstName}` : `Refunded: your offer for ${p.execFirstName}`,
    before: [
      fr
        ? `${p.execFirstName} n'a pas étudié votre offre dans les 7 jours garantis. Nous avons remboursé ${p.amount} sur votre moyen de paiement. Vous n'avez rien à faire.`
        : `${p.execFirstName} did not review your offer within the guaranteed 7 days. We refunded ${p.amount} to your payment method. You have nothing to do.`,
    ],
    after: [fr ? "Un remboursement apparaît en général sous 5 à 10 jours ouvrés." : "A refund usually appears within 5 to 10 business days."],
  });
}
