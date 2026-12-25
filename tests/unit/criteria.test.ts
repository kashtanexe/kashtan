import { describe, expect, it } from "vitest";
import { matchLocale } from "@/i18n/locale";
import { profileFromCriteria } from "@/lib/criteria/derive";
import { parseEuroAmount } from "@/lib/criteria/money";
import { CriteriaListSchema } from "@/lib/criteria/schema";
import { buildTemplate, TEMPLATE_KEYS } from "@/lib/criteria/templates";
import { documentFromText, MAX_DOCUMENT_BYTES, MAX_TEXT_CHARS, readDocument } from "@/server/criteria/document";
import { toCriteria } from "@/server/criteria/extract";
import { criteriaFromDocument, criteriaFromSentence } from "@/server/criteria/heuristic";

describe("euro amounts", () => {
  it.each([
    ["under €200k", 200_000],
    ["moins de 200 k€ par an", 200_000],
    ["budget maximum de 200 000 €", 200_000],
    ["EUR 1.5m", 1_500_000],
    ["1,5 M€", 1_500_000],
    ["150.000 euros", 150_000],
    ["entre 50 k€ et 80 k€", 80_000],
    ["3,000 users", null],
    ["ISO 27001", null],
  ])("%s", (text, expected) => expect(parseEuroAmount(text)).toBe(expected));
});

describe("criteria without an AI key", () => {
  it("splits a sentence and keeps the ceiling", () => {
    const list = criteriaFromSentence("I need a SASE for 3,000 users, hosted in the EU, under €200k", "en");
    expect(list.map((c) => c.text)).toEqual(["A SASE for 3,000 users", "Hosted in the EU", "Under €200k"]);
    expect(list.map((c) => c.category)).toEqual(["technical", "security", "budget"]);
    expect(list[2]!.maxEur).toBe(200_000);
    expect(list[2]!.question).not.toContain("200");
  });

  it("sorts French wording into must and nice, with page and quote", () => {
    const list = criteriaFromDocument(
      [
        { page: 1, text: "Contexte du projet et présentation générale." },
        { page: 4, text: "La solution doit être certifiée ISO 27001. Le titulaire devrait proposer un support francophone." },
      ],
      "fr",
    );
    expect(list.map((c) => [c.level, c.category, c.sourcePage])).toEqual([
      ["must", "security", 4],
      ["nice", "need", 4],
    ]);
    expect(list[0]!.sourceQuote).toBe("La solution doit être certifiée ISO 27001.");
  });

  it("never returns more than 25", () => {
    const text = Array.from({ length: 60 }, (_, i) => `- The solution must support feature number ${i}.`).join("\n");
    expect(criteriaFromDocument([{ page: null, text }], "en")).toHaveLength(25);
  });
});

describe("criteria from the model", () => {
  const item = { category: "security" as const, text: "ISO 27001", level: "must" as const, question: "Certified?", answer_type: "yes_no" as const, max_eur_per_year: null };
  const pages = [
    { page: 1, text: "Introduction" },
    { page: 2, text: "Le prestataire doit être\ncertifié ISO 27001." },
  ];
  it("corrects the page and accepts line breaks inside a quote", () => {
    const [c] = toCriteria([{ ...item, source_quote: "Le prestataire doit être certifié ISO 27001.", source_page: 1 }], "fr", pages);
    expect([c!.sourceQuote, c!.sourcePage]).toEqual(["Le prestataire doit être certifié ISO 27001.", 2]);
  });
  it("drops a quote that is not in the document", () => {
    const [c] = toCriteria([{ ...item, source_quote: "Une phrase inventée.", source_page: 2 }], "fr", pages);
    expect([c!.sourceQuote, c!.sourcePage]).toEqual([null, null]);
  });
  it("removes duplicates and fills a missing question", () => {
    const list = toCriteria([{ ...item, question: "", source_quote: null, source_page: null }, { ...item, text: "iso 27001", source_quote: null, source_page: null }], "en", null);
    expect(list).toHaveLength(1);
    expect(list[0]!.question).toContain("ISO 27001");
  });
});

describe("reading documents", () => {
  const code = (p: Promise<unknown>) => p.then(() => "ok", (e: { code?: string }) => e.code);
  it("refuses what it cannot read", async () => {
    expect(await code(readDocument(Buffer.alloc(0), "a.pdf"))).toBe("empty");
    expect(await code(readDocument(Buffer.alloc(MAX_DOCUMENT_BYTES + 1), "a.pdf"))).toBe("too_large");
    expect(await code(readDocument(Buffer.from("MZ binary"), "a.exe"))).toBe("unsupported");
    expect(await code(readDocument(Buffer.from("%PDF-1.7 broken"), "a.pdf"))).toBe("unreadable");
    expect(await code(readDocument(Buffer.from([0x50, 0x4b, 3, 4, 0, 0]), "a.docx"))).toBe("unsupported");
  });
  it("refuses a zip that unpacks to a huge size", async () => {
    const entry = Buffer.alloc(46);
    entry.set([0x50, 0x4b, 1, 2]);
    entry.writeUInt32LE(2_000_000_000, 24);
    expect(await code(readDocument(Buffer.concat([Buffer.from([0x50, 0x4b, 3, 4]), entry]), "a.docx"))).toBe("unreadable");
  });
  it("cuts very long text and says so", () => {
    const doc = documentFromText("a".repeat(MAX_TEXT_CHARS + 10));
    expect(doc.truncated).toBe(true);
    expect(doc.pages[0]!.text).toHaveLength(MAX_TEXT_CHARS);
  });
});

describe("saved criteria", () => {
  it("every template is valid in both languages", () => {
    for (const key of TEMPLATE_KEYS) for (const locale of ["en", "fr"] as const) expect(CriteriaListSchema.safeParse(buildTemplate(key, locale)).success).toBe(true);
  });
  it("needs at least one line that is not ignored", () => {
    const all = buildTemplate("ciso", "en").map((c) => ({ ...c, level: "ignore" as const }));
    expect(CriteriaListSchema.safeParse(all).success).toBe(false);
  });
  it("feeds the profile used by the filters", () => {
    const base = buildTemplate("ciso", "en")[0]!;
    const p = profileFromCriteria([
      { ...base, id: "1", category: "security", text: "Certifié ISO 27001 ou SOC 2" },
      { ...base, id: "2", category: "security", text: "Données hébergées dans l'Union européenne ou en France" },
      { ...base, id: "3", category: "security", text: "PCI DSS" },
      { ...base, id: "4", category: "budget", text: "Max", maxEur: 90_000 },
      { ...base, id: "5", category: "budget", text: "Ideal", maxEur: 50_000, level: "nice" },
    ]);
    expect(p.requiredCompliance).toEqual(["PCI DSS"]);
    expect(p.budgetMaxEur).toBe(90_000);
  });
});

describe("language choice", () => {
  it.each([
    ["fr-FR,fr;q=0.9,en;q=0.8", "fr"],
    ["en-GB,en;q=0.9,fr;q=0.8", "en"],
    ["de-DE,de;q=0.9,fr;q=0.7,en;q=0.5", "fr"],
    ["de", null],
    [undefined, null],
  ])("%s", (header, expected) => expect(matchLocale(header)).toBe(expected));
});
