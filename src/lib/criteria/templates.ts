import { randomId } from "@/lib/utils";
import type { Criterion, CriterionCategory, CriterionLevel, Locale } from "@/types/domain";
import { defaultQuestion } from "./question";

export const TEMPLATE_KEYS = ["ciso", "cio", "infrastructure", "network", "cloud"] as const;
export type TemplateKey = (typeof TEMPLATE_KEYS)[number];

type Row = [category: CriterionCategory, level: CriterionLevel, en: string, fr: string];

const COMMON: Row[] = [
  ["security", "must", "ISO 27001 or SOC 2 Type II certified", "Certifié ISO 27001 ou SOC 2 Type II"],
  ["security", "must", "GDPR data processing agreement available", "Accord de traitement des données RGPD disponible"],
  ["budget", "nice", "Clear yearly price, with no hidden costs", "Prix annuel clair, sans coûts cachés"],
  ["timing", "nice", "Can be in production within 6 months", "Mise en production possible en moins de 6 mois"],
];

const TEMPLATES: Record<TemplateKey, Row[]> = {
  ciso: [
    ["need", "must", "Reduces a security risk we can measure", "Réduit un risque de sécurité mesurable"],
    ["need", "nice", "Helps us comply with NIS2 or DORA", "Nous aide à respecter NIS2 ou DORA"],
    ["technical", "must", "Single sign-on with SAML or OIDC", "Authentification unique en SAML ou OIDC"],
    ["technical", "must", "Sends logs to our SIEM", "Envoie ses journaux à notre SIEM"],
    ["technical", "nice", "Can be deployed on-premises", "Déploiement sur site possible"],
    ["security", "must", "Data hosted in the European Union", "Données hébergées dans l'Union européenne"],
    ["security", "nice", "Independent penetration test less than 12 months old", "Test d'intrusion indépendant de moins de 12 mois"],
  ],
  cio: [
    ["need", "must", "Replaces or simplifies a tool we already pay for", "Remplace ou simplifie un outil que nous payons déjà"],
    ["need", "nice", "Customer reference in our industry", "Référence client dans notre secteur"],
    ["technical", "must", "Integrates with Microsoft 365", "S'intègre à Microsoft 365"],
    ["technical", "must", "Documented API", "API documentée"],
    ["technical", "nice", "Single sign-on with SAML or OIDC", "Authentification unique en SAML ou OIDC"],
    ["security", "nice", "Data hosted in the European Union", "Données hébergées dans l'Union européenne"],
    ["budget", "nice", "Savings or return shown with figures", "Économies ou retour sur investissement chiffrés"],
  ],
  infrastructure: [
    ["need", "must", "Improves availability of our critical systems", "Améliore la disponibilité de nos systèmes critiques"],
    ["technical", "must", "Compatible with our virtualised servers", "Compatible avec nos serveurs virtualisés"],
    ["technical", "must", "Can be deployed on-premises", "Déploiement sur site possible"],
    ["technical", "nice", "Automation through an API, Terraform or Ansible", "Automatisation par API, Terraform ou Ansible"],
    ["technical", "nice", "Works with our monitoring tools", "Fonctionne avec nos outils de supervision"],
    ["need", "must", "Support available 24/7", "Support disponible 24h/24 et 7j/7"],
    ["need", "nice", "French-speaking support", "Support francophone"],
  ],
  network: [
    ["need", "must", "Covers all our sites and remote users", "Couvre tous nos sites et utilisateurs distants"],
    ["technical", "must", "Central management of all sites", "Gestion centralisée de tous les sites"],
    ["technical", "must", "Zero Trust access (ZTNA)", "Accès Zero Trust (ZTNA)"],
    ["technical", "nice", "SD-WAN and security in one solution", "SD-WAN et sécurité dans une même solution"],
    ["technical", "nice", "Sends logs to our SIEM", "Envoie ses journaux à notre SIEM"],
    ["security", "nice", "Points of presence in France", "Points de présence en France"],
    ["need", "nice", "Migration site by site without downtime", "Migration site par site sans interruption"],
  ],
  cloud: [
    ["need", "must", "Reduces our cloud costs or risks", "Réduit nos coûts ou nos risques cloud"],
    ["technical", "must", "Supports AWS and Azure", "Compatible avec AWS et Azure"],
    ["technical", "nice", "Supports Google Cloud", "Compatible avec Google Cloud"],
    ["technical", "must", "Supports Kubernetes", "Compatible avec Kubernetes"],
    ["technical", "nice", "Automation through an API or Terraform", "Automatisation par API ou Terraform"],
    ["security", "must", "Data hosted in the European Union", "Données hébergées dans l'Union européenne"],
    ["security", "nice", "SecNumCloud or C5 qualified hosting", "Hébergement qualifié SecNumCloud ou C5"],
  ],
};

export function buildTemplate(key: TemplateKey, locale: Locale): Criterion[] {
  return [...TEMPLATES[key], ...COMMON].map(([category, level, en, fr]) => {
    const text = locale === "fr" ? fr : en;
    return {
      id: randomId("crt"),
      category,
      level,
      text,
      question: defaultQuestion({ category, text }, locale),
      answerType: category === "budget" ? "amount" : "yes_no",
      maxEur: null,
      sourceQuote: null,
      sourcePage: null,
    };
  });
}
