/**
 * ANY RECORD AS READABLE MARKDOWN (pure). A layout that lists the fields it knows drops the ones it does not: that is how the
 * mechanisms, hypotheses and formal models of the later contracts never reached an export. This writer is the other way
 * round. It is given a record and writes all of it: texts as paragraphs, lists as bullets, every object under what names it.
 */
export const labelOf = (key) => String(key).replace(/_/g, " ").replace(/^\w/, c => c.toUpperCase());
export const filled = (v) => (Array.isArray(v) ? v.some(filled) : v && typeof v === "object" ? Object.values(v).some(filled) : v !== null && v !== undefined && v !== "");
const isRecord = (v) => !!v && typeof v === "object" && !Array.isArray(v);
/** A list short enough to read in one line: ids, step numbers, one word each. */
const inline = (v) => Array.isArray(v) && v.every(x => !isRecord(x) && !Array.isArray(x) && String(x).length <= 40) && v.join(", ").length <= 160;
const simple = (v) => (Array.isArray(v) ? inline(v) : !isRecord(v));
/** A text inside a list keeps its lines, set in under the entry they belong to. */
const said = (v, pad) => (Array.isArray(v) ? v.filter(filled).join(", ") : String(v)).split("\n").join(`\n${pad}  `);

const NAMES = ["id", "step", "name", "title", "substep"];
const named = (key, v, depth) => { const pad = "  ".repeat(depth); return simple(v) ? `${pad}- **${labelOf(key)}:** ${said(v, pad)}\n` : `${pad}- **${labelOf(key)}**\n${bullets(v, depth + 1)}`; };
function entry(x, depth) {
  const pad = "  ".repeat(depth), head = NAMES.filter(k => filled(x[k]) && simple(x[k])).map(k => said(x[k], pad)).join(" · ");
  const rest = Object.entries(x).filter(([k, v]) => filled(v) && !(NAMES.includes(k) && simple(v)));
  if (head) return `${pad}- **${head}**\n${rest.map(([k, v]) => named(k, v, depth + 1)).join("")}`;
  // Nothing names it: its first field opens the entry and the others stand under it.
  const [first, ...others] = rest;
  return first ? `${named(first[0], first[1], depth)}${others.map(([k, v]) => named(k, v, depth + 1)).join("")}` : "";
}
/** A value as list items, `depth` levels in. */
export function bullets(value, depth = 0) {
  const pad = "  ".repeat(depth);
  if (!filled(value)) return "";
  if (Array.isArray(value)) return value.filter(filled).map(v => (isRecord(v) ? entry(v, depth) : Array.isArray(v) ? bullets(v, depth) : `${pad}- ${said(v, pad)}\n`)).join("");
  return isRecord(value) ? Object.entries(value).filter(([, v]) => filled(v)).map(([k, v]) => named(k, v, depth)).join("") : `${pad}- ${said(value, pad)}\n`;
}
/** One field under its name: a text as a paragraph, anything else as a list. `number`: a list whose places are cited (corpus:1). */
export function field(key, value, { number = false } = {}) {
  if (!filled(value)) return "";
  if (!isRecord(value) && !Array.isArray(value)) return `**${labelOf(key)}:** ${value}\n\n`;
  return `**${labelOf(key)}**\n\n${number && value.every(v => !isRecord(v)) ? value.map((v, i) => `${i + 1}. ${said(v, " ")}\n`).join("") : bullets(value)}\n`;
}
/** Every field of a record, in the order given first and then in its own. */
export function fields(record, { first = [], skip = [], number = [] } = {}) {
  const keys = [...first.filter(k => k in (record || {})), ...Object.keys(record || {}).filter(k => !first.includes(k))].filter(k => !skip.includes(k));
  return keys.map(k => field(k, record[k], { number: number.includes(k) })).join("");
}