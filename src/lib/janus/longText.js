/**
 * LONG TEXT ON SCREEN (pure). A specification of 200,000 characters is one string to Janus and a book to its reader. These
 * functions say where its sections begin, and cut it into the pieces it is drawn in, so that only what is near the screen is
 * built. Nothing here changes the text: the pieces joined in order are the text.
 */
import { isHeadingLine, headingTitle } from "@/lib/janus/material";

const FENCE = /^\s*(```|~~~)/;
const PIECE = 6000;

/** Every heading in order: { title, level, offset }. `offset`: where its line begins in the text. */
export function sectionsIn(text) {
  const out = [];
  let offset = 0, fenced = false;
  for (const line of String(text ?? "").split("\n")) {
    const l = line.trim();
    if (FENCE.test(line)) fenced = !fenced;
    else if (!fenced && isHeadingLine(l)) out.push({ title: headingTitle(l), level: /^#+/.exec(l)?.[0].length || 2, offset });
    offset += line.length + 1;
  }
  return out;
}

/** The text in pieces: { offset, text }. A piece begins at every heading and, in a long section, at an empty line; never inside a code block. */
export function piecesOf(text, size = PIECE) {
  const pieces = [], lines = String(text ?? "").split("\n");
  let from = 0, at = 0, offset = 0, length = 0, fenced = false;
  const cut = () => {
    const piece = lines.slice(from, at).join("\n") + (at < lines.length ? "\n" : "");
    if (at > from && piece) pieces.push({ offset, text: piece });
    offset += length; from = at; length = 0;
  };
  lines.forEach((line, i) => {
    at = i;
    if (!fenced && (isHeadingLine(line.trim()) || (length >= size && !line.trim()))) cut();
    if (FENCE.test(line)) fenced = !fenced;
    length += line.length + 1;
  });
  at = lines.length;
  cut();
  return pieces;
}

const ROW = /^\s*\|.*\|\s*$/, RULE = /^\s*\|(\s*:?-{2,}:?\s*\|)+\s*$/, PAGE = /^\[p\. (\d+)\]$/;
// "\|" inside a cell is a bar of its text. (No lookbehind: older iOS browsers refuse the whole script over one.)
const cellsOf = (row) => row.trim().replace(/^\||\|$/g, "").replace(/\\\|/g, "\u0001").split("|").map(c => c.trim().split("\u0001").join("|"));
/** One piece as what it is drawn from: { md } | { page } | { head, rows } (a table, with or without a heading row). */
export function blocksOf(text) {
  const blocks = [], lines = text.split("\n");
  let md = [], fenced = false;
  const flush = () => { if (md.some(l => l.trim())) blocks.push({ md: md.join("\n") }); md = []; };
  for (let i = 0; i < lines.length; i += 1) {
    if (FENCE.test(lines[i])) fenced = !fenced;
    const page = !fenced && PAGE.exec(lines[i].trim());
    if (page) { flush(); blocks.push({ page: Number(page[1]) }); continue; }
    if (!fenced && ROW.test(lines[i]) && ROW.test(lines[i + 1] || "")) {
      flush();
      const rows = [];
      while (i < lines.length && ROW.test(lines[i])) { rows.push(lines[i]); i += 1; }
      i -= 1;
      const ruled = RULE.test(rows[1]);
      blocks.push({ head: ruled ? cellsOf(rows[0]) : null, rows: rows.slice(ruled ? 2 : 0).filter(r => !RULE.test(r)).map(cellsOf) });
      continue;
    }
    md.push(lines[i]);
  }
  flush();
  return blocks;
}

/** Every place `needle` stands in the text, ignoring case: offsets, at most `limit` of them. */
export function findAll(text, needle, limit = 2000) {
  const hits = [], hay = String(text ?? "").toLowerCase(), wanted = String(needle ?? "").toLowerCase();
  for (let at = wanted ? hay.indexOf(wanted) : -1; at >= 0 && hits.length < limit; at = hay.indexOf(wanted, at + wanted.length)) hits.push(at);
  return hits;
}