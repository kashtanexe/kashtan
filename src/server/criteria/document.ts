import type { Locale } from "@/types/domain";

/** Vercel refuses request bodies above 4.5 MB, so larger files never reach the app. */
export const MAX_DOCUMENT_BYTES = 4 * 1024 * 1024;
export const MAX_TEXT_CHARS = 400_000;
const MAX_UNZIPPED_BYTES = 60 * 1024 * 1024;
const MAX_SCANNED_PAGES = 100;

export type DocumentError = "too_large" | "unsupported" | "unreadable" | "empty" | "scanned_too_long";

export class DocumentReadError extends Error {
  constructor(readonly code: DocumentError) {
    super(code);
  }
}

export interface DocumentPage {
  /** Null when the format has no fixed pages (Word, pasted text). */
  page: number | null;
  text: string;
}

export interface ClientDocument {
  pages: DocumentPage[];
  truncated: boolean;
  /** Set for scanned PDFs, which have no text of their own: the model reads the pages as images. */
  scannedPdf: Buffer | null;
}

export function documentFromText(text: string): ClientDocument {
  const clean = text.replace(/\u0000/g, "").trim();
  if (!clean) throw new DocumentReadError("empty");
  return limit([{ page: null, text: clean }]);
}

/** Reads a PDF, Word or text file in memory. The file itself is never stored. */
export async function readDocument(bytes: Buffer, filename: string): Promise<ClientDocument> {
  if (bytes.length === 0) throw new DocumentReadError("empty");
  if (bytes.length > MAX_DOCUMENT_BYTES) throw new DocumentReadError("too_large");

  if (bytes.subarray(0, 1024).includes("%PDF-")) return readPdf(bytes);
  if (bytes.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 0x03, 0x04]))) return readDocx(bytes);
  if (/\.(txt|md)$/i.test(filename) && !bytes.includes(0)) return documentFromText(bytes.toString("utf8"));
  throw new DocumentReadError("unsupported");
}

async function readPdf(bytes: Buffer): Promise<ClientDocument> {
  let texts: string[];
  try {
    const { extractText, getDocumentProxy } = await import("unpdf");
    const pdf = await getDocumentProxy(new Uint8Array(bytes));
    texts = (await extractText(pdf, { mergePages: false })).text;
  } catch {
    throw new DocumentReadError("unreadable");
  }
  const chars = texts.reduce((n, t) => n + t.trim().length, 0);
  if (chars < texts.length * 40) {
    if (texts.length > MAX_SCANNED_PAGES) throw new DocumentReadError("scanned_too_long");
    return { pages: [], truncated: false, scannedPdf: bytes };
  }
  return limit(texts.map((text, i) => ({ page: i + 1, text })).filter((p) => p.text.trim()));
}

async function readDocx(bytes: Buffer): Promise<ClientDocument> {
  if (unzippedSize(bytes) > MAX_UNZIPPED_BYTES) throw new DocumentReadError("unreadable");
  let text: string;
  try {
    const mammoth = await import("mammoth");
    text = (await mammoth.extractRawText({ buffer: bytes })).value;
  } catch {
    throw new DocumentReadError("unsupported"); // a zip that is not a Word file
  }
  return documentFromText(text);
}

/** Total size declared in the zip's central directory, checked before unpacking anything. */
export function unzippedSize(bytes: Buffer): number {
  const signature = Buffer.from([0x50, 0x4b, 0x01, 0x02]);
  let total = 0;
  for (let at = bytes.indexOf(signature); at !== -1 && at + 46 <= bytes.length; at = bytes.indexOf(signature, at + 46)) {
    total += bytes.readUInt32LE(at + 24);
  }
  return total;
}

function limit(pages: DocumentPage[]): ClientDocument {
  const kept: DocumentPage[] = [];
  let left = MAX_TEXT_CHARS;
  let truncated = false;
  for (const p of pages) {
    if (p.text.length > left) {
      if (left > 0) kept.push({ ...p, text: p.text.slice(0, left) });
      truncated = true;
      break;
    }
    kept.push(p);
    left -= p.text.length;
  }
  return { pages: kept, truncated, scannedPdf: null };
}

/** Rough language guess, used to phrase criteria in the client's language when none is set. */
export function guessLocale(text: string): Locale {
  const words = text.slice(0, 20_000).toLowerCase();
  const count = (re: RegExp) => (words.match(re) ?? []).length;
  return count(/\b(le|la|les|des|une|est|pour|doit|avec|sur)\b/g) > count(/\b(the|and|is|for|must|with|of|on|to)\b/g) ? "fr" : "en";
}
