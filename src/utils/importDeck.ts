import type { DocumentPickerAsset } from "expo-document-picker";
import { File } from "expo-file-system";
import JSZip from "jszip";
import { Platform } from "react-native";

// Reads flashcards out of a Word (.docx) file for "Import Study Deck".
//
// Format: one card per line (paragraph): the term, a dash with a space on each
// side, then the definition. "1. Variable - A symbol for a value"
//   - Only the FIRST spaced dash splits, so dashes later in the definition stay.
//   - Hyphens inside words (T-cell, self-esteem) have no spaces, so they never split.
//   - Word turns " - " into " – " or " — " as you type, so all three count.
//   - A typed number ("1." / "12)") or bullet at the start is removed; Word's
//     own numbered/bulleted lists aren't part of the text, so numbers are optional.
//   - Blank lines are ignored. Other lines without a term and definition
//     (titles, headings, notes) are skipped and counted so the user is told.

export type ImportedCard = { term: string; answer: string };

// A line that wasn't a "term - definition" card. `line` counts the document's
// lines with text (blank lines aren't counted), starting at 1.
export type SkippedLine = { line: number; text: string };

export type ImportResult = {
  cards: ImportedCard[];
  skipped: number; // how many lines with text weren't a "term - definition" card
  skippedLines: SkippedLine[]; // those lines, in document order
};

export const DOCX_MIME =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export const READ_ERROR = "We couldn’t read this file. Please upload a DOCX file.";
export const NO_CARDS_ERROR =
  "We couldn’t find any flashcards in this file. Put each one on its own line as: Term - Definition";

// Big enough for any real study deck; stops a huge document from freezing the app.
export const MAX_CARDS = 500;
// Study notes are usually well under 1 MB. Bigger files (or ones built to
// unpack into something huge) are turned away before or while reading.
const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_TEXT_CHARS = 20 * 1024 * 1024; // the document's text, once unpacked
export const TOO_BIG_ERROR = "This file is too big. Please upload a DOCX file under 10 MB.";

// On phones the picker copies the file into this app's private cache so it can
// be read. Delete that copy once it's read, so it doesn't linger on the phone.
// (On the web nothing is copied; the file only stays in the browser's memory.)
function deleteCachedCopy(asset: DocumentPickerAsset) {
  if (Platform.OS === "web") return;
  try {
    const copy = new File(asset.uri);
    if (copy.exists) copy.delete();
  } catch {
    // Already gone, or not ours to delete; the phone clears its cache anyway.
  }
}

// Separator: a dash (hyphen, en dash, em dash, minus) with whitespace on both sides.
const SEPARATOR = /\s+[-‐–—−]\s+/;
// A typed list number or bullet at the start of a line: "1. ", "12) ", "• ", "- ".
const LIST_MARKER = /^(?:\d+\s*[.)]|[•●▪◦*-])\s+/;

// The file's raw bytes. On phones the picker gives a file location to read;
// on the web it gives the file itself.
async function readBytes(asset: DocumentPickerAsset): Promise<ArrayBuffer | Uint8Array> {
  if (Platform.OS === "web") {
    if (!asset.file) throw new Error(READ_ERROR);
    return asset.file.arrayBuffer();
  }
  return new File(asset.uri).bytes();
}

// "&amp;" → "&" and so on, for text taken out of Word's XML.
function decodeXml(text: string) {
  return text.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (match, code: string) => {
    const named: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
    if (code[0] !== "#") return named[code.toLowerCase()] ?? match;
    const number = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
    return Number.isFinite(number) ? String.fromCodePoint(number) : match;
  });
}

// Every paragraph's text, in order. A .docx is a zip; the text lives in
// word/document.xml, with one <w:p> per paragraph and the words in <w:t>.
// Tabs and Shift+Enter line breaks inside a paragraph become spaces.
// Deleted text from tracked changes (<w:delText>) is left out.
function paragraphsFromXml(xml: string) {
  const paragraphs: string[] = [];
  for (const paragraph of xml.match(/<w:p[\s>][\s\S]*?<\/w:p>/g) ?? []) {
    let text = "";
    for (const piece of paragraph.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>|<w:tab\/>|<w:(?:br|cr)\b[^>]*\/>/g)) {
      text += piece[1] !== undefined ? decodeXml(piece[1]) : " ";
    }
    paragraphs.push(text);
  }
  return paragraphs;
}

// Turns lines of text into cards (see the format at the top of this file).
export function cardsFromLines(lines: string[]): ImportResult {
  const cards: ImportedCard[] = [];
  const skippedLines: SkippedLine[] = [];
  let lineNumber = 0;
  for (const rawLine of lines) {
    // Non-breaking spaces and runs of spaces become single spaces.
    const line = rawLine.replace(/[   ]/g, " ").replace(/\s+/g, " ").trim();
    if (line === "") continue;
    lineNumber += 1;
    const withoutMarker = line.replace(LIST_MARKER, "");
    const separator = withoutMarker.match(SEPARATOR);
    if (!separator || separator.index === undefined) {
      skippedLines.push({ line: lineNumber, text: line });
      continue;
    }
    const term = withoutMarker.slice(0, separator.index).trim();
    const answer = withoutMarker.slice(separator.index + separator[0].length).trim();
    if (term === "" || answer === "") {
      skippedLines.push({ line: lineNumber, text: line });
      continue;
    }
    cards.push({ term, answer });
  }
  return { cards, skipped: skippedLines.length, skippedLines };
}

// Reads a picked .docx file. Throws an Error with a message to show the user.
// The cached copy of the file is deleted afterwards, whether reading worked or not.
export async function importDocx(asset: DocumentPickerAsset): Promise<ImportResult> {
  try {
    return await readDocx(asset);
  } finally {
    deleteCachedCopy(asset);
  }
}

async function readDocx(asset: DocumentPickerAsset): Promise<ImportResult> {
  if (!asset.name.toLowerCase().endsWith(".docx")) throw new Error(READ_ERROR);
  if (asset.size !== undefined && asset.size > MAX_FILE_BYTES) throw new Error(TOO_BIG_ERROR);

  let xml: string;
  try {
    const bytes = await readBytes(asset);
    // In case the picker didn't report the size
    if (bytes.byteLength > MAX_FILE_BYTES) throw new Error(TOO_BIG_ERROR);
    const zip = await JSZip.loadAsync(bytes);
    const document = zip.file("word/document.xml");
    if (!document) throw new Error(READ_ERROR);
    xml = await document.async("string");
  } catch (error) {
    if (error instanceof Error && error.message === TOO_BIG_ERROR) throw error;
    // Not a real .docx (a renamed file, a password-protected one, or damaged).
    throw new Error(READ_ERROR);
  }
  if (xml.length > MAX_TEXT_CHARS) throw new Error(TOO_BIG_ERROR);

  const result = cardsFromLines(paragraphsFromXml(xml));
  if (result.cards.length === 0) throw new Error(NO_CARDS_ERROR);
  if (result.cards.length > MAX_CARDS) {
    throw new Error(
      `This file has ${result.cards.length} flashcards. Please import ${MAX_CARDS} or fewer at a time.`,
    );
  }
  return result;
}
