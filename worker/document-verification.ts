import JSZip from "jszip";
import { decodePDFRawStream, PDFArray, PDFDict, PDFDocument, PDFName, PDFRawStream, PDFStream, type PDFObject } from "pdf-lib";
import type { GeneratedCoverLetter } from "./cover-letter-documents";
import type { GeneratedResume } from "./resume-documents";

/**
 * Opens the finished PDF and DOCX files and reads their text back, the way an
 * employer or an ATS will. A renderer returning bytes is not proof of a good
 * file. Problems are reported as codes and counts, never as customer text.
 */
export type FileProblem = { file: "pdf" | "docx" | "preview"; code: "unreadable" | "no_pages" | "too_many_pages" | "blank_page" | "missing_text"; count: number };

export class DocumentVerificationError extends Error {
  constructor(readonly problems: FileProblem[]) {
    super(problems.map(({ file, code, count }) => `${file}:${code}:${count}`).join(","));
    this.name = "DocumentVerificationError";
  }
}

const MAX_RESUME_PAGES = 6;
const MAX_COVER_LETTER_PAGES = 2;

/** Letters and digits only: line wrapping, bullets, casing and spacing are layout, not content. */
const comparable = (value: string) => value.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");

function unicodeMap(cmap: string): { codeLength: number; text: Map<string, string> } {
  const text = new Map<string, string>();
  const decode = (hex: string) => String.fromCharCode(...(hex.match(/.{4}/g) ?? []).map((unit) => parseInt(unit, 16)));
  for (const block of cmap.matchAll(/beginbfchar([\s\S]*?)endbfchar/g)) {
    for (const [, code, value] of block[1].matchAll(/<([0-9a-f]+)>\s*<([0-9a-f]+)>/gi)) text.set(code.toLowerCase(), decode(value));
  }
  for (const block of cmap.matchAll(/beginbfrange([\s\S]*?)endbfrange/g)) {
    for (const [, from, to, value] of block[1].matchAll(/<([0-9a-f]+)>\s*<([0-9a-f]+)>\s*<([0-9a-f]+)>/gi)) {
      const start = parseInt(from, 16);
      for (let code = start; code <= parseInt(to, 16); code += 1) {
        text.set(code.toString(16).padStart(from.length, "0"), String.fromCharCode(parseInt(value, 16) + code - start));
      }
    }
  }
  return { codeLength: text.keys().next().value?.length ?? 4, text };
}

const latin1 = new TextDecoder("latin1");

function streamText(stream: PDFObject | undefined): string {
  if (stream instanceof PDFRawStream) return latin1.decode(decodePDFRawStream(stream).decode());
  if (stream instanceof PDFStream) return latin1.decode(stream.getContents());
  return "";
}

/** Text of each page, read through each font's ToUnicode table: what copy-and-paste and an ATS see. */
export async function readPdfText(bytes: Uint8Array): Promise<string[]> {
  const document = await PDFDocument.load(bytes, { updateMetadata: false });
  const maps = new Map<PDFObject, ReturnType<typeof unicodeMap>>();
  return document.getPages().map((page) => {
    const fonts = page.node.Resources()?.lookupMaybe(PDFName.of("Font"), PDFDict);
    const mapFor = (name: string) => {
      const font = fonts?.lookupMaybe(PDFName.of(name), PDFDict);
      const table = font?.lookup(PDFName.of("ToUnicode"));
      if (!table) return null;
      if (!maps.has(table)) maps.set(table, unicodeMap(streamText(table)));
      return maps.get(table)!;
    };
    const contents = page.node.Contents();
    const operators = contents instanceof PDFArray
      ? contents.asArray().map((ref) => streamText(document.context.lookup(ref))).join("\n")
      : streamText(contents);
    let font: ReturnType<typeof mapFor> = null;
    let text = "";
    for (const match of operators.matchAll(/\/([^\s/<>[\]()]+)\s+[\d.]+\s+Tf|<([0-9a-fA-F]*)>\s*Tj/g)) {
      if (match[1]) font = mapFor(match[1]);
      else if (font) {
        const codes = match[2].toLowerCase().match(new RegExp(`.{${font.codeLength}}`, "g")) ?? [];
        text += `${codes.map((code) => font!.text.get(code) ?? "\uFFFD").join("")}\n`;
      }
    }
    return text;
  });
}

const XML_ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

export async function readDocxText(bytes: Uint8Array): Promise<string> {
  const zip = await JSZip.loadAsync(bytes);
  if (!zip.file("word/document.xml")) throw new Error("Not a Word document.");
  const parts = Object.keys(zip.files).filter((name) => /^word\/(document|header\d*|footer\d*)\.xml$/.test(name));
  const xml = (await Promise.all(parts.map((name) => zip.file(name)!.async("string")))).join("\n");
  return Array.from(xml.matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>|<\/w:p>/g), (match) => match[1] ?? "\n").join("")
    .replace(/&(?:#(\d+)|#x([0-9a-f]+)|(\w+));/gi, (whole, decimal, hex, name) => decimal ? String.fromCodePoint(Number(decimal))
      : hex ? String.fromCodePoint(parseInt(hex, 16)) : XML_ENTITIES[name] ?? whole);
}

/** A paragraph that runs over a page break has the page footer or side column between its two halves. */
function contains(haystack: string, item: string): boolean {
  if (haystack.includes(item)) return true;
  let split = 0;
  while (haystack.includes(item.slice(0, split + 1))) split += 1;
  return split > 0 && haystack.includes(item.slice(split));
}

/** How many expected texts the file does not show. */
export function missingText(expected: string[], text: string): number {
  const haystack = comparable(text);
  return expected.map(comparable).filter((item) => item && !contains(haystack, item)).length;
}

async function pdfProblems(file: "pdf" | "preview", bytes: Uint8Array, expected: string[], maxPages: number): Promise<FileProblem[]> {
  let pages: string[];
  try {
    pages = await readPdfText(bytes);
  } catch {
    return [{ file, code: "unreadable", count: 1 }];
  }
  if (!pages.length) return [{ file, code: "no_pages", count: 1 }];
  const problems: FileProblem[] = [];
  if (pages.length > maxPages) problems.push({ file, code: "too_many_pages", count: pages.length });
  const blank = pages.filter((page) => !comparable(page)).length;
  if (blank) problems.push({ file, code: "blank_page", count: blank });
  const absent = missingText(expected, pages.join("\n"));
  if (absent) problems.push({ file, code: "missing_text", count: absent });
  return problems;
}

async function docxProblems(bytes: Uint8Array, expected: string[]): Promise<FileProblem[]> {
  try {
    const absent = missingText(expected, await readDocxText(bytes));
    return absent ? [{ file: "docx", code: "missing_text", count: absent }] : [];
  } catch {
    return [{ file: "docx", code: "unreadable", count: 1 }];
  }
}

function resumeText({ basics, summary, certifications, experience, education, projects }: GeneratedResume): string[] {
  return [
    basics.fullName, basics.email ?? "", basics.phone ?? "", summary,
    ...certifications.map((item) => item.name),
    ...experience.flatMap((role) => [role.jobTitle, role.employer ?? "", ...role.bullets]),
    ...education.flatMap((item) => [item.credential, item.institution]),
    ...(projects ?? []).flatMap((project) => [project.name, project.context ?? "", ...project.bullets]),
  ];
}

/**
 * The check every save path runs before replacing a customer's files. Skipped only
 * when a caller supplies its own renderers, which production never does.
 */
export async function verifyRenderedResume(
  dependencies: { createPdf?: unknown; createDocx?: unknown },
  resume: GeneratedResume,
  files: { pdf: Uint8Array; docx: Uint8Array; preview: Uint8Array },
): Promise<void> {
  if (dependencies.createPdf || dependencies.createDocx) return;
  await verifyResumeFiles(resume, files);
}

/** Both files must open and carry the same resume. The preview must open; its text is partly locked on purpose. */
export async function verifyResumeFiles(resume: GeneratedResume, files: { pdf: Uint8Array; docx: Uint8Array; preview?: Uint8Array }): Promise<void> {
  const expected = resumeText(resume);
  const problems = (await Promise.all([
    pdfProblems("pdf", files.pdf, expected, MAX_RESUME_PAGES),
    docxProblems(files.docx, expected),
    files.preview ? pdfProblems("preview", files.preview, [], MAX_RESUME_PAGES) : [],
  ])).flat();
  if (problems.length) throw new DocumentVerificationError(problems);
}

export async function verifyCoverLetterFiles(letter: GeneratedCoverLetter, files: { pdf: Uint8Array; docx: Uint8Array }): Promise<void> {
  const expected = [letter.basics.fullName, letter.salutation, ...letter.paragraphs, letter.closing];
  const problems = (await Promise.all([
    pdfProblems("pdf", files.pdf, expected, MAX_COVER_LETTER_PAGES),
    docxProblems(files.docx, expected),
  ])).flat();
  if (problems.length) throw new DocumentVerificationError(problems);
}
