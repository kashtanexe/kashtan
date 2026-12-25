import { parseEuroAmount } from "@/lib/criteria/money";
import { defaultQuestion } from "@/lib/criteria/question";
import { MAX_EXTRACTED_CRITERIA } from "@/lib/criteria/schema";
import { randomId } from "@/lib/utils";
import type { Criterion, CriterionCategory, CriterionLevel, Locale } from "@/types/domain";
import type { DocumentPage } from "./document";

const NICE = /\b(devrait|devraient|souhait\w*|id[ée]alement|appr[ée]ci[ée]\w*|optionnel\w*|facultati\w*|de pr[ée]f[ée]rence|un plus|should|ideally|preferabl[ye]|preferred|desirable|optional|nice[ -]to[ -]have|would like)/i;
const MUST = /\b(doit|doivent|devra|devront|obligatoire\w*|exig[ée]\w*|imp[ée]rati\w*|requis\w*|n[ée]cessaire\w*|must|shall|required|mandatory|needs? to|have to)/i;

const CATEGORY: [CriterionCategory, RegExp][] = [
  ["budget", /\b(budget\w*|prix|co[ûu]ts?|tarif\w*|price|pricing|costs?)\b|€|\beuros?\b/i],
  ["security", /\b(iso[\s-]?27001|soc\s?2|rgpd|gdpr|nis\s?2|dora|hds|secnumcloud|certifi\w*|chiffr\w*|encrypt\w*|h[ée]berg\w*|hosted|hosting|donn[ée]es personnelles|personal data|pentest|penetration)\b/i],
  ["timing", /\b(d[ée]lais?|calendrier|planning|[ée]ch[ée]ance|mise en (production|service)|deadline|go[- ]live|timeline|semaines?|weeks?|trimestre|quarter|avant (le|fin)|by (january|february|march|april|may|june|july|august|september|october|november|december|q[1-4]))\b/i],
  ["technical", /\b(api|sso|saml|oidc|siem|vpn|ztna|sase|sd-?wan|edr|xdr|mfa|on-?prem\w*|sur site|int[ée]gr\w*|integrat\w*|compatib\w*|protocol\w*|interfac\w*|kubernetes|azure|aws|active directory|entra)\b/i],
];

const categoryOf = (s: string): CriterionCategory => CATEGORY.find(([, re]) => re.test(s))?.[0] ?? "need";
/** "devrait" also starts with "dev", so wishes are tested before obligations. */
const levelOf = (s: string): CriterionLevel | null => (NICE.test(s) ? "nice" : MUST.test(s) ? "must" : null);

function make(text: string, level: CriterionLevel, locale: Locale, quote: string | null, page: number | null): Criterion {
  const category = categoryOf(text);
  const short = text.length > 200 ? `${text.slice(0, 197).trimEnd()}…` : text;
  return {
    id: randomId("crt"),
    category,
    text: short,
    level,
    question: defaultQuestion({ category, text: short }, locale),
    answerType: category === "budget" ? "amount" : "yes_no",
    maxEur: category === "budget" ? parseEuroAmount(text) : null,
    sourceQuote: quote?.slice(0, 600) ?? null,
    sourcePage: page,
  };
}

/** Works without an AI key: keeps sentences worded as obligations or wishes. */
export function criteriaFromDocument(pages: DocumentPage[], locale: Locale): Criterion[] {
  const found: Criterion[] = [];
  const seen = new Set<string>();
  for (const { page, text } of pages) {
    const sentences = text
      .split(/\n{2,}|\n(?=\s*(?:[-•*–▪]|\d+[.)]|[A-Z]))|(?<=[.;!?])\s+/)
      .map((s) => s.replace(/\s+/g, " ").replace(/^\s*(?:[-•*–▪]|\d+(?:\.\d+)*[.)]?)\s+/, "").trim());
    for (const sentence of sentences) {
      if (sentence.length < 12 || sentence.length > 600) continue;
      const level = levelOf(sentence);
      const key = sentence.toLowerCase();
      if (!level || seen.has(key)) continue;
      seen.add(key);
      found.push(make(sentence, level, locale, sentence, page));
    }
  }
  const musts = found.filter((c) => c.level === "must");
  const keep = new Set([...musts, ...found.filter((c) => c.level === "nice")].slice(0, MAX_EXTRACTED_CRITERIA));
  return found.filter((c) => keep.has(c));
}

/** "I need a SASE for 3,000 users, hosted in the EU, under €200k" → one criterion per part. */
export function criteriaFromSentence(sentence: string, locale: Locale): Criterion[] {
  return sentence
    .split(/[;\n]|,(?!\d)|(?<=\D)\.(?:\s|$)/)
    .map((s) =>
      s
        .replace(/\s+/g, " ")
        .replace(/^\s*(and|et|with|avec)\s+/i, "")
        .replace(/^\s*(i|we)\s+(need|want|am looking for|are looking for)\s+/i, "")
        .replace(/^\s*(j['’]ai besoin|nous avons besoin|on a besoin|je cherche|nous cherchons|on cherche|il me faut|il nous faut)\s+(d['’]|de\s+)?/i, "")
        .trim(),
    )
    .filter((s) => s.length >= 3)
    .slice(0, MAX_EXTRACTED_CRITERIA)
    .map((s) => make(s.charAt(0).toUpperCase() + s.slice(1), levelOf(s) ?? "must", locale, null, null));
}
