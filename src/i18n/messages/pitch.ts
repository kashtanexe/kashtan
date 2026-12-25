import type { FilterReason, Locale, PassReason, PitchSource, PitchStatus, Verdict } from "@/types/domain";

/** Words shared by the app, the emails and the one-click pages. */
const en = {
  status: {
    received: "Received",
    challenged: "Waiting for the vendor",
    brief_submitted: "Answers received",
    awaiting_payment: "Waiting for payment",
    scoring: "Being checked",
    needs_info: "Follow-up question sent",
    surfaced: "To decide",
    filtered: "Filtered out",
    accepted: "Accepted",
    passed: "Declined",
    expired: "No answer",
    refunded: "Refunded",
  } as Record<PitchStatus, string>,
  passReasons: {
    not_priority: "Not a priority now",
    have_solution: "Already have a solution",
    budget: "No budget",
    wrong_person: "Wrong person",
    not_credible: "Not convinced by the proof",
  } as Record<PassReason, string>,
  verdicts: { met: "Met", partly: "Partly met", not_met: "Not met", unproven: "Not proven" } as Record<Verdict, string>,
  sources: { forward: "Forwarded by you", alias: "Sent to your FILTR address", link: "From your public link", mailbox: "Found in your mailbox" } as Record<PitchSource, string>,
  filterReason: (r: FilterReason) =>
    r.kind === "injection" ? "The vendor's text tries to manipulate the AI" : r.kind === "dealbreaker" ? `Contains the word "${r.word}"` : `Must have not met: ${r.text}`,
  belowThreshold: (total: number, threshold: number) => `${total}% match, below your ${threshold}% limit`,
  unclear: (text: string) => `Must have not proven: ${text}`,
};

const fr: typeof en = {
  status: {
    received: "Reçue",
    challenged: "En attente du fournisseur",
    brief_submitted: "Réponses reçues",
    awaiting_payment: "En attente du paiement",
    scoring: "Vérification en cours",
    needs_info: "Question complémentaire envoyée",
    surfaced: "À décider",
    filtered: "Écartée",
    accepted: "Acceptée",
    passed: "Refusée",
    expired: "Sans réponse",
    refunded: "Remboursée",
  },
  passReasons: {
    not_priority: "Pas une priorité actuellement",
    have_solution: "Déjà équipé",
    budget: "Pas de budget",
    wrong_person: "Mauvais interlocuteur",
    not_credible: "Preuves peu convaincantes",
  },
  verdicts: { met: "Rempli", partly: "En partie rempli", not_met: "Non rempli", unproven: "Non prouvé" },
  sources: { forward: "Transférée par vous", alias: "Reçue sur votre adresse FILTR", link: "Depuis votre lien public", mailbox: "Trouvée dans votre messagerie" },
  filterReason: (r) =>
    r.kind === "injection" ? "Le texte du fournisseur tente de manipuler l'IA" : r.kind === "dealbreaker" ? `Contient le mot « ${r.word} »` : `Indispensable non rempli : ${r.text}`,
  belowThreshold: (total, threshold) => `${total} % de correspondance, sous votre limite de ${threshold} %`,
  unclear: (text) => `Indispensable non prouvé : ${text}`,
};

export const pitchMessages: Record<Locale, typeof en> = { en, fr };
