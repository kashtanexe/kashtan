import type { Locale } from "@/types/domain";

export const LEGAL_DOCS = ["privacy", "terms", "dpa", "notice"] as const;
export type LegalDoc = (typeof LEGAL_DOCS)[number];

/** Date of the last change to any of these texts. */
export const LEGAL_UPDATED = "2026-12-25T00:00:00Z";

export interface LegalText {
  title: string;
  intro: string;
  sections: { title: string; body: string[] }[];
}
interface Company {
  name: string | null;
  address: string | null;
  registration: string | null;
  director: string | null;
  email: string;
}

const SUPPLIERS = {
  en: [
    "Supabase: database and sign-in, hosted in the European Union.",
    "Vercel: runs the site, in Paris. Technical logs may be handled in the United States.",
    "Postmark (ActiveCampaign): sends and receives emails, in the United States.",
    "Anthropic: the AI that reads documents and vendor answers, in the United States. It does not train its models on this content and deletes it after 30 days at most, unless the law or an investigation into misuse requires longer.",
    "Stripe: payments, in the European Union and the United States.",
    "Microsoft or Google: only if you connect your mailbox.",
  ],
  fr: [
    "Supabase : base de données et connexion, hébergées dans l'Union européenne.",
    "Vercel : fait fonctionner le site, à Paris. Des journaux techniques peuvent être traités aux États-Unis.",
    "Postmark (ActiveCampaign) : envoi et réception des emails, aux États-Unis.",
    "Anthropic : l'IA qui lit les documents et les réponses des fournisseurs, aux États-Unis. Elle n'entraîne pas ses modèles avec ces contenus et les supprime après 30 jours au plus, sauf si la loi ou une enquête sur un abus impose plus.",
    "Stripe : paiements, dans l'Union européenne et aux États-Unis.",
    "Microsoft ou Google : seulement si vous connectez votre messagerie.",
  ],
};

const en = (c: Company & { name: string }): Record<LegalDoc, LegalText> => ({
  privacy: {
    title: "Privacy policy",
    intro: `${c.name} runs FILTR. This page says what personal data FILTR uses, why, and what you can ask. Questions: ${c.email}.`,
    sections: [
      { title: "If you use FILTR to filter vendors", body: ["We keep your name, work email, job title, company, criteria, settings, the offers you receive and your decisions. We need them to provide the service you signed up for.", "A requirements document you upload is read once to propose criteria. The file is not kept.", "Payments go through Stripe. We never see your card number."] },
      { title: "If you connect your mailbox", body: ["This is optional. FILTR reads the sender, subject and technical headers of the emails in your inbox to find those that come from vendors. It opens the text only when the sender is outside your company and you have never written to them.", "It keeps the text of vendor emails only. To recognise the people you already know, it stores a coded fingerprint of their address or company domain, not the address itself.", "FILTR moves vendor emails to a folder named FILTR. It cannot send emails from your mailbox. You can disconnect at any time, and the access is forgotten at once.", "FILTR's use of information received from Google APIs follows the Google API Services User Data Policy, including the Limited Use requirements. Mailbox data is never sold, used for advertising or used to train AI models."] },
      { title: "If you are a vendor", body: ["A person you wrote to uses FILTR to read offers. We received your name, work email and message from that person, and we keep the answers you give. We do this in the legitimate interest of that person and their company to sort the offers they receive.", "Your answers are compared with that person's criteria, with the help of an AI. The AI does not decide on a contract: the person decides, sees every offer that was filtered, and can take it back. An automatic yes exists for offers that meet every criterion.", "Colleagues in the same company may see that you wrote and what was decided. Other companies never do.", `Reply STOP to any FILTR email and we never write to you again. You can also object by writing to ${c.email}.`] },
      { title: "Who else handles the data", body: SUPPLIERS.en.concat("Transfers to the United States rely on the European Commission's Data Privacy Framework decision or its standard contractual clauses.") },
      { title: "How long we keep it", body: ["Text of vendor emails: 90 days. Copies of emails sent by FILTR: 90 days. Records of emails received and the activity log: 12 months.", "Offers, answers and decisions: until the FILTR user deletes the account.", "Addresses that said STOP: as long as needed to respect that choice."] },
      { title: "Cookies", body: ["FILTR uses only the cookies it needs: one to keep you signed in, one for your language, and one for 10 minutes while you connect a mailbox. There is no advertising or audience tracking, so there is no cookie banner."] },
      { title: "Your rights", body: [`You can ask to see, correct, move or delete your data, limit its use or object to it: ${c.email}. We answer within one month.`, "FILTR users can download or delete everything themselves under Settings, My data.", "You can also complain to your data protection authority. In France it is the CNIL, www.cnil.fr."] },
    ],
  },
  terms: {
    title: "Terms of use",
    intro: `These terms are the contract between ${c.name} and anyone who uses FILTR.`,
    sections: [
      { title: "What FILTR does", body: ["FILTR asks vendors questions on your behalf, compares their answers with your criteria and shows you the result. Results are produced with the help of an AI and can be wrong. Vendors' statements are not verified. You remain responsible for your purchasing decisions."] },
      { title: "Your account", body: ["FILTR is for professional use. Give accurate information, keep access to your email safe, and only connect mailboxes and forward emails that you are allowed to use under your company's rules."] },
      { title: "Fair use", body: ["Do not use FILTR to send unsolicited advertising, to collect data about people for another purpose, to try to break or overload the service, or to break the law. We may suspend an account that does."] },
      { title: "Pro subscription", body: ["Pro is paid monthly in advance, per person in the team, at the price shown on the pricing page, plus VAT. When someone joins or leaves during a month, the price is adjusted for the days left.", "You can cancel at any time. Pro then stays on until the end of the month already paid. We tell you at least 30 days before a price increase."] },
      { title: "Paid review for vendors", body: ["If the person you write to has switched it on, you can pay for a guaranteed review within 7 days. It guarantees that the offer is shown to that person, not a meeting or a positive answer. Without a decision in 7 days, the fee is refunded in full to the same card.", "The fee goes to FILTR, or to the charity shown on the page. It never goes to the person reviewing the offer."] },
      { title: "Availability and liability", body: ["We work to keep FILTR available and safe but cannot promise it never stops. Each party is liable for the direct damage it causes. Except where the law forbids a limit, our total liability is limited to what you paid us in the 12 months before the damage, or €100 if you paid less."] },
      { title: "Ending the contract", body: ["You can delete your account at any time under Settings, My data. We can end the contract with 30 days' notice, or at once after a serious breach."] },
      { title: "Law", body: ["French law applies. Disputes between professionals go to the courts of the place where the publisher has its registered office."] },
    ],
  },
  dpa: {
    title: "Data processing agreement",
    intro: `This agreement applies when a company uses FILTR. The company is the controller of the personal data and ${c.name} is the processor, under Article 28 of the GDPR. It is part of the terms of use.`,
    sections: [
      { title: "Subject", body: ["Purpose: receive, sort and compare vendor offers, and answer vendors.", "People concerned: the company's users and the vendors who write to them.", "Data: names, work contact details, messages, answers, decisions and, if a mailbox is connected, the sender, subject and headers of inbox emails and the text of vendor emails.", "Duration: as long as the account exists."] },
      { title: "Our commitments", body: ["We process the data only on the company's documented instructions, which are these terms and the settings chosen in the app.", "People with access are bound by confidentiality.", "We help the company answer requests from individuals, carry out impact assessments and prove compliance. We provide the information needed for an audit, once a year or after an incident.", "We report a personal data breach without undue delay, and at the latest 48 hours after becoming aware of it.", "At the end, the data is deleted when the account is deleted. The company can download it first."] },
      { title: "Security", body: ["Encrypted connections and encrypted storage. Mailbox access keys are encrypted a second time by the application.", "Access separated by company and by person, with sign-in by a single-use email link.", "Signed links for vendors, limits on repeated requests, an activity log, and automatic deletion after the periods in the privacy policy.", "Vendors' text is treated as untrusted: it cannot give instructions to the AI."] },
      { title: "Other processors", body: SUPPLIERS.en.concat("The company accepts this list. We announce a change at least 30 days ahead by email, and the company can object and end the contract.", "Transfers outside the European Union rely on an adequacy decision or standard contractual clauses.") },
      { title: "AI", body: ["The AI models used by FILTR require the provider to keep requests for up to 30 days to detect misuse. FILTR cannot switch this off. Do not upload a requirements document that your rules forbid sending to a provider in the United States: write your criteria by hand instead."] },
      { title: "Contact", body: [`Data protection questions: ${c.email}.`] },
    ],
  },
  notice: {
    title: "Legal notice",
    intro: "Who is behind this site.",
    sections: [
      { title: "Publisher", body: [c.name, c.address, c.registration, `Contact: ${c.email}`].filter((x) => x !== null) },
      ...(c.director ? [{ title: "Publication director", body: [c.director] }] : []),
      { title: "Host", body: ["Vercel Inc., 440 N Barranca Avenue #4133, Covina, CA 91723, United States, vercel.com"] },
    ],
  },
});

const fr = (c: Company & { name: string }): Record<LegalDoc, LegalText> => ({
  privacy: {
    title: "Politique de confidentialité",
    intro: `${c.name} exploite FILTR. Cette page dit quelles données personnelles FILTR utilise, pourquoi, et ce que vous pouvez demander. Questions : ${c.email}.`,
    sections: [
      { title: "Si vous utilisez FILTR pour filtrer les fournisseurs", body: ["Nous gardons votre nom, votre email professionnel, votre fonction, votre entreprise, vos critères, vos réglages, les offres reçues et vos décisions. Ils sont nécessaires au service auquel vous vous êtes inscrit.", "Un cahier des charges déposé est lu une fois pour proposer des critères. Le fichier n'est pas conservé.", "Les paiements passent par Stripe. Nous ne voyons jamais votre numéro de carte."] },
      { title: "Si vous connectez votre messagerie", body: ["C'est facultatif. FILTR lit l'expéditeur, l'objet et les en-têtes techniques des emails de votre boîte de réception pour repérer ceux des fournisseurs. Il n'ouvre le texte que si l'expéditeur est extérieur à votre entreprise et que vous ne lui avez jamais écrit.", "Il ne garde que le texte des emails de fournisseurs. Pour reconnaître les personnes que vous connaissez déjà, il enregistre une empreinte codée de leur adresse ou du domaine de leur entreprise, pas l'adresse elle-même.", "FILTR range les emails de fournisseurs dans un dossier nommé FILTR. Il ne peut pas envoyer d'email depuis votre messagerie. Vous pouvez déconnecter à tout moment, l'accès est oublié immédiatement.", "L'utilisation par FILTR des informations reçues des API Google respecte le règlement « Google API Services User Data Policy », y compris les exigences d'utilisation limitée. Les données de messagerie ne sont jamais vendues, utilisées pour la publicité ou pour entraîner des modèles d'IA."] },
      { title: "Si vous êtes un fournisseur", body: ["Une personne à qui vous avez écrit utilise FILTR pour lire les offres. Nous avons reçu de cette personne votre nom, votre email professionnel et votre message, et nous gardons vos réponses. Nous le faisons dans l'intérêt légitime de cette personne et de son entreprise à trier les offres reçues.", "Vos réponses sont comparées aux critères de cette personne, avec l'aide d'une IA. L'IA ne décide pas d'un contrat : la personne décide, voit chaque offre écartée et peut la reprendre. Un oui automatique existe pour les offres qui remplissent tous les critères.", "Les collègues de la même entreprise peuvent voir que vous avez écrit et ce qui a été décidé. Les autres entreprises, jamais.", `Répondez STOP à n'importe quel email de FILTR et nous ne vous écrirons plus jamais. Vous pouvez aussi vous opposer en écrivant à ${c.email}.`] },
      { title: "Qui d'autre traite les données", body: SUPPLIERS.fr.concat("Les transferts vers les États-Unis reposent sur la décision de la Commission européenne relative au Data Privacy Framework ou sur ses clauses contractuelles types.") },
      { title: "Combien de temps", body: ["Texte des emails de fournisseurs : 90 jours. Copies des emails envoyés par FILTR : 90 jours. Trace des emails reçus et journal d'activité : 12 mois.", "Offres, réponses et décisions : jusqu'à la suppression du compte par l'utilisateur.", "Adresses ayant répondu STOP : le temps nécessaire pour respecter ce choix."] },
      { title: "Cookies", body: ["FILTR n'utilise que les cookies nécessaires : un pour rester connecté, un pour la langue, et un pendant 10 minutes lors de la connexion d'une messagerie. Il n'y a ni publicité ni mesure d'audience, donc pas de bandeau."] },
      { title: "Vos droits", body: [`Vous pouvez demander à consulter, corriger, transférer ou supprimer vos données, à en limiter l'usage ou vous y opposer : ${c.email}. Nous répondons sous un mois.`, "Les utilisateurs de FILTR peuvent tout télécharger ou supprimer eux-mêmes dans Réglages, Mes données.", "Vous pouvez aussi saisir votre autorité de protection des données. En France, c'est la CNIL, www.cnil.fr."] },
    ],
  },
  terms: {
    title: "Conditions d'utilisation",
    intro: `Ces conditions forment le contrat entre ${c.name} et toute personne qui utilise FILTR.`,
    sections: [
      { title: "Ce que fait FILTR", body: ["FILTR pose des questions aux fournisseurs pour vous, compare leurs réponses à vos critères et vous montre le résultat. Les résultats sont produits avec l'aide d'une IA et peuvent être faux. Les déclarations des fournisseurs ne sont pas vérifiées. Vous restez responsable de vos décisions d'achat."] },
      { title: "Votre compte", body: ["FILTR est réservé à un usage professionnel. Donnez des informations exactes, protégez l'accès à votre email, et ne connectez que les messageries et ne transférez que les emails que les règles de votre entreprise vous autorisent à utiliser."] },
      { title: "Usage loyal", body: ["N'utilisez pas FILTR pour envoyer de la publicité non demandée, collecter des données sur des personnes dans un autre but, tenter de casser ou de surcharger le service, ou enfreindre la loi. Nous pouvons suspendre un compte qui le ferait."] },
      { title: "Abonnement Pro", body: ["Pro se paie d'avance chaque mois, par personne dans l'équipe, au prix affiché sur la page Tarifs, plus la TVA. Quand une personne arrive ou part en cours de mois, le prix est ajusté pour les jours restants.", "Vous pouvez résilier à tout moment. Pro reste alors actif jusqu'à la fin du mois déjà payé. Toute hausse de prix est annoncée au moins 30 jours avant."] },
      { title: "Lecture payante pour les fournisseurs", body: ["Si la personne à qui vous écrivez l'a activée, vous pouvez payer une lecture garantie sous 7 jours. Elle garantit que l'offre est montrée à cette personne, pas un rendez-vous ni une réponse positive. Sans décision sous 7 jours, la somme est remboursée en entier sur la même carte.", "La somme va à FILTR, ou à l'association indiquée sur la page. Elle ne va jamais à la personne qui lit l'offre."] },
      { title: "Disponibilité et responsabilité", body: ["Nous faisons le nécessaire pour que FILTR soit disponible et sûr, sans pouvoir promettre qu'il ne s'arrête jamais. Chaque partie répond des dommages directs qu'elle cause. Sauf si la loi interdit une limite, notre responsabilité totale est limitée à ce que vous nous avez payé dans les 12 mois précédant le dommage, ou à 100 € si vous avez payé moins."] },
      { title: "Fin du contrat", body: ["Vous pouvez supprimer votre compte à tout moment dans Réglages, Mes données. Nous pouvons mettre fin au contrat avec un préavis de 30 jours, ou immédiatement après un manquement grave."] },
      { title: "Droit applicable", body: ["Le droit français s'applique. Les litiges entre professionnels relèvent des tribunaux du siège social de l'éditeur."] },
    ],
  },
  dpa: {
    title: "Accord de traitement des données",
    intro: `Cet accord s'applique quand une entreprise utilise FILTR. L'entreprise est responsable du traitement et ${c.name} est sous-traitant, au sens de l'article 28 du RGPD. Il fait partie des conditions d'utilisation.`,
    sections: [
      { title: "Objet", body: ["But : recevoir, trier et comparer les offres des fournisseurs, et leur répondre.", "Personnes concernées : les utilisateurs de l'entreprise et les fournisseurs qui leur écrivent.", "Données : noms, coordonnées professionnelles, messages, réponses, décisions et, si une messagerie est connectée, l'expéditeur, l'objet et les en-têtes des emails reçus ainsi que le texte des emails de fournisseurs.", "Durée : tant que le compte existe."] },
      { title: "Nos engagements", body: ["Nous ne traitons les données que sur instruction documentée de l'entreprise, c'est-à-dire ces conditions et les réglages choisis dans l'application.", "Les personnes qui y ont accès sont tenues à la confidentialité.", "Nous aidons l'entreprise à répondre aux demandes des personnes, à mener ses analyses d'impact et à prouver sa conformité. Nous fournissons les informations nécessaires à un audit, une fois par an ou après un incident.", "Nous signalons une violation de données sans retard injustifié, au plus tard 48 heures après en avoir eu connaissance.", "À la fin, les données sont supprimées avec le compte. L'entreprise peut les télécharger avant."] },
      { title: "Sécurité", body: ["Connexions et stockage chiffrés. Les clés d'accès aux messageries sont chiffrées une seconde fois par l'application.", "Accès séparés par entreprise et par personne, avec connexion par lien email à usage unique.", "Liens signés pour les fournisseurs, limites sur les demandes répétées, journal d'activité et suppression automatique aux échéances de la politique de confidentialité.", "Les textes des fournisseurs sont traités comme non fiables : ils ne peuvent pas donner d'instructions à l'IA."] },
      { title: "Autres sous-traitants", body: SUPPLIERS.fr.concat("L'entreprise accepte cette liste. Tout changement est annoncé par email au moins 30 jours avant, et l'entreprise peut s'y opposer et mettre fin au contrat.", "Les transferts hors de l'Union européenne reposent sur une décision d'adéquation ou des clauses contractuelles types.") },
      { title: "IA", body: ["Les modèles d'IA utilisés par FILTR obligent leur fournisseur à garder les requêtes jusqu'à 30 jours pour détecter les abus. FILTR ne peut pas le désactiver. Ne déposez pas un cahier des charges que vos règles interdisent d'envoyer à un prestataire aux États-Unis : écrivez plutôt vos critères à la main."] },
      { title: "Contact", body: [`Questions sur la protection des données : ${c.email}.`] },
    ],
  },
  notice: {
    title: "Mentions légales",
    intro: "Qui est derrière ce site.",
    sections: [
      { title: "Éditeur", body: [c.name, c.address, c.registration, `Contact : ${c.email}`].filter((x) => x !== null) },
      ...(c.director ? [{ title: "Directeur de la publication", body: [c.director] }] : []),
      { title: "Hébergeur", body: ["Vercel Inc., 440 N Barranca Avenue #4133, Covina, CA 91723, États-Unis, vercel.com"] },
    ],
  },
});

export function legalText(doc: LegalDoc, locale: Locale, company: Company): LegalText {
  const name = company.name ?? (locale === "fr" ? "L'éditeur de ce site" : "The publisher of this site");
  return (locale === "fr" ? fr : en)({ ...company, name })[doc];
}
