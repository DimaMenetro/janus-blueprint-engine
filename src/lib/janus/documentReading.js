/**
 * READING AN ATTACHED FILE. Text formats are read here, in the browser; Word, PDF and web pages by the readJanusDocument
 * function, which keeps their headings, lists and tables. No model is involved and the file itself is not kept: a run holds
 * the text and the file's fingerprint (sha256), so that what was read can be matched with the original later.
 * A file that cannot be read completely is refused with the reason. It is never attached as something it is not.
 */
import { readDocumentFile } from "@/lib/janus/stageRunner";

/** What the function accepts in one request (measured 2026-12-30: 11.9 MB arrives). */
export const MAX_DOCUMENT_BYTES = 12000000;
const AS_TEXT = ["md", "markdown", "txt", "text", "json", "csv", "tsv", "yaml", "yml", "tex", "xml"];
const BY_SERVER = ["docx", "pdf", "html", "htm"];
export const ACCEPTED_FILES = [...AS_TEXT, ...BY_SERVER].map(e => `.${e}`).join(",");
export const FORMATS_SAID = "Word, PDF, HTML, Markdown or plain text";
export const LARGEST_SAID = `${MAX_DOCUMENT_BYTES / 1000000} MB`;

const lastPart = (name) => (/\.([^.\s]+)$/.exec(String(name)) || [])[1]?.toLowerCase() || "";
/** The kind of file its name says, one word for the formats that have two. */
export const extensionOf = (name) => ({ markdown: "md", htm: "html", text: "txt", yml: "yaml" })[lastPart(name)] || lastPart(name);
export const bytesSaid = (bytes) => (!Number.isFinite(bytes) ? "" : bytes >= 1000000 ? `${(bytes / 1000000).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1000))} KB`);
export const wordsIn = (text) => (String(text ?? "").match(/[^\s|#*_>-][^\s]*/g) || []).length;

/** Why a file is not accepted, before it is opened; null when it may be read. */
export function refusalOf({ name, size }) {
  const ext = lastPart(name);
  if (["doc", "rtf", "odt", "pages"].includes(ext)) return `${name}: this format cannot be read. Save it as Word (.docx) or PDF and attach that.`;
  if (![...AS_TEXT, ...BY_SERVER].includes(ext)) return `${name}: only ${FORMATS_SAID} can be read.`;
  if (size > MAX_DOCUMENT_BYTES) return `${name}: ${bytesSaid(size)} is over the limit of ${LARGEST_SAID}.`;
  return size === 0 ? `${name}: the file is empty.` : null;
}

const base64Of = (bytes) => { let s = ""; for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768)); return btoa(s); };
const sha256Of = async (bytes) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))].map(b => b.toString(16).padStart(2, "0")).join("");
/** Bytes as text in the encoding they are in. What is not UTF-8 is read as Western European text, and that is said. */
export function decodeText(bytes) {
  const mark = `${bytes[0]},${bytes[1]}`, utf16 = { "255,254": "utf-16le", "254,255": "utf-16be" }[mark];
  if (utf16) return { text: new TextDecoder(utf16).decode(bytes), notes: [] };
  try { return { text: new TextDecoder("utf-8", { fatal: true }).decode(bytes), notes: [] }; } catch {
    return { text: new TextDecoder("windows-1252").decode(bytes), notes: ["Not UTF-8: read as Western European text. Check its special characters"] };
  }
}

/** One file as a document: { name, media_type, bytes, sha256, text, method, pages?, notes }. Rejects with what the operator can do. */
export async function readDocument(file, { read = readDocumentFile } = {}) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const about = { name: file.name, media_type: file.type || "", bytes: bytes.length, sha256: await sha256Of(bytes) };
  if (BY_SERVER.includes(lastPart(file.name))) {
    const { text, method, pages, notes } = await read(base64Of(bytes));
    return { ...about, text, method, ...(pages ? { pages } : {}), notes: notes || [] };
  }
  const { text, notes } = decodeText(bytes);
  if (text.includes("\u0000")) throw new Error("This file is not text, whatever its name says.");
  if (!text.trim()) throw new Error("This file holds no text.");
  return { ...about, text: text.replace(/\r\n?/g, "\n"), method: "text", notes };
}