import { COMPLIANCE_OPTIONS, type Compliance, type Criterion, type ExecPriorities } from "@/types/domain";

const COMPLIANCE_PATTERNS: Record<Compliance, RegExp> = {
  "SOC 2 Type II": /\bsoc\s?2\b/i,
  "ISO 27001": /\biso(\s?\/\s?iec)?[\s-]?27001\b/i,
  "GDPR DPA": /\b(gdpr|rgpd)\b/i,
  "EU data residency": /(hosted|hosting|residency|h[ée]berg|stock[ée]).*(\beu\b|\bue\b|europe|france)/i,
  "DORA-ready": /\bdora\b/i,
  NIS2: /\bnis\s?2\b/i,
  "PCI DSS": /\bpci[\s-]?dss\b/i,
  HIPAA: /\bhipaa\b/i,
};

type LegacyFields = Pick<ExecPriorities, "priorities" | "budgetMinEur" | "budgetMaxEur" | "requiredCompliance">;

/** The older profile fields, computed from the criteria so both always say the same thing. */
export function profileFromCriteria(criteria: Criterion[]): LegacyFields {
  const active = criteria.filter((c) => c.level !== "ignore");
  const rank = (c: Criterion) => (c.category === "need" ? 0 : 2) + (c.level === "must" ? 0 : 1);
  const priorities = active
    .filter((c) => c.category === "need" || c.category === "technical")
    .sort((a, b) => rank(a) - rank(b))
    .slice(0, 8)
    .map((c) => c.text);

  const ceilings = active.filter((c) => c.category === "budget" && c.level === "must" && c.maxEur).map((c) => c.maxEur!);

  // "ISO 27001 or SOC 2" accepts either one, so it cannot become two required items.
  const required = active.filter((c) => c.level === "must" && c.category === "security" && !/\b(or|ou)\b/i.test(c.text));
  const requiredCompliance = COMPLIANCE_OPTIONS.filter((o) => required.some((c) => COMPLIANCE_PATTERNS[o].test(c.text)));

  return { priorities, budgetMinEur: 0, budgetMaxEur: ceilings.length > 0 ? Math.min(...ceilings) : 0, requiredCompliance };
}
