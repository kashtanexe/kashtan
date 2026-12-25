import type { Locale } from "@/types/domain";

/** The page an IT administrator reads before approving the mailbox connection. */
const en = {
  title: "For IT administrators",
  intro: "Someone in your company wants to connect their mailbox to FILTR, which sorts sales emails from vendors. Here is what you would approve.",
  sections: [
    { title: "What FILTR reads", body: ["The sender, subject and headers of emails in the person's inbox, to find vendors. The text is opened only when the sender is outside your company and the person has never written to them.", "Only the text of vendor emails is kept, for 90 days."] },
    { title: "What FILTR changes", body: ["It creates a folder named FILTR and moves vendor emails into it. It has no permission to send emails, and it never deletes any."] },
    { title: "Whose mailboxes", body: ["Only the people who connect their own mailbox. The permissions are delegated: they act for the signed-in person and never open the rest of the company. In Entra ID you can require assignment to limit FILTR to chosen people."] },
  ],
  permissions: "Permissions",
  permissionList: [
    ["Microsoft: Mail.ReadWrite (delegated)", "Read the inbox and move vendor emails to the FILTR folder."],
    ["Microsoft: User.Read, offline_access", "Know which mailbox is connected, and keep working without a new sign-in."],
    ["Google: gmail.modify", "Read the inbox and add the FILTR label. Google includes sending in this permission. FILTR does not use it."],
  ],
  security: "Security",
  securityList: ["Access keys are encrypted with AES-256 before they are stored.", "Database in the European Union. Email text is analysed by Anthropic's AI in the United States, which does not train on it and keeps it for 30 days at most.", "The person can disconnect in one click. You can withdraw access at any time in Entra ID or the Google admin console."],
  noAccess: "No approval? FILTR also works without any mailbox access: people forward vendor emails to their FILTR address.",
  approve: "Approve for my company (Microsoft 365)",
  approveHint: "You sign in with an administrator account. Microsoft shows the permissions again before you confirm.",
  google: "Google Workspace: in the admin console, open Security, API controls, App access control, and mark FILTR as trusted.",
  dpa: "Data processing agreement",
  approved: "Approved. People in your company can now connect their mailbox in FILTR's settings.",
  refused: "The approval was not completed. Nothing has changed.",
};

const fr: typeof en = {
  title: "Pour les administrateurs IT",
  intro: "Une personne de votre entreprise souhaite connecter sa messagerie à FILTR, qui trie les emails commerciaux des fournisseurs. Voici ce que vous approuveriez.",
  sections: [
    { title: "Ce que FILTR lit", body: ["L'expéditeur, l'objet et les en-têtes des emails de la boîte de réception de la personne, pour repérer les fournisseurs. Le texte n'est ouvert que si l'expéditeur est extérieur à votre entreprise et que la personne ne lui a jamais écrit.", "Seul le texte des emails de fournisseurs est conservé, 90 jours."] },
    { title: "Ce que FILTR modifie", body: ["Il crée un dossier nommé FILTR et y range les emails de fournisseurs. Il n'a pas le droit d'envoyer d'email et n'en supprime jamais."] },
    { title: "Quelles messageries", body: ["Seulement celles des personnes qui connectent la leur. Les autorisations sont déléguées : elles agissent pour la personne connectée et n'ouvrent jamais le reste de l'entreprise. Dans Entra ID, vous pouvez exiger une affectation pour limiter FILTR à certaines personnes."] },
  ],
  permissions: "Autorisations",
  permissionList: [
    ["Microsoft : Mail.ReadWrite (déléguée)", "Lire la boîte de réception et ranger les emails de fournisseurs dans le dossier FILTR."],
    ["Microsoft : User.Read, offline_access", "Savoir quelle messagerie est connectée et continuer sans nouvelle connexion."],
    ["Google : gmail.modify", "Lire la boîte de réception et ajouter le libellé FILTR. Google inclut l'envoi dans cette autorisation. FILTR ne l'utilise pas."],
  ],
  security: "Sécurité",
  securityList: ["Les clés d'accès sont chiffrées en AES-256 avant d'être enregistrées.", "Base de données dans l'Union européenne. Le texte des emails est analysé par l'IA d'Anthropic aux États-Unis, qui ne s'entraîne pas dessus et le garde 30 jours au plus.", "La personne peut déconnecter en un clic. Vous pouvez retirer l'accès à tout moment dans Entra ID ou la console d'administration Google."],
  noAccess: "Pas d'accord ? FILTR fonctionne aussi sans accès à la messagerie : on transfère les emails de fournisseurs à son adresse FILTR.",
  approve: "Approuver pour mon entreprise (Microsoft 365)",
  approveHint: "Vous vous connectez avec un compte administrateur. Microsoft affiche à nouveau les autorisations avant votre confirmation.",
  google: "Google Workspace : dans la console d'administration, ouvrez Sécurité, Commandes des API, Contrôle des accès des applications, et déclarez FILTR comme application fiable.",
  dpa: "Accord de traitement des données",
  approved: "Approuvé. Les personnes de votre entreprise peuvent maintenant connecter leur messagerie dans les réglages de FILTR.",
  refused: "L'approbation n'a pas abouti. Rien n'a changé.",
};

export const itMessages: Record<Locale, typeof en> = { en, fr };
