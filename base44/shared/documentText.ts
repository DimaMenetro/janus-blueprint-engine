// A document as text that keeps its structure: headings as #, lists as -, table rows with |, the pages of a PDF marked [p. 2].
// Pure: the reading of the file formats themselves is in readJanusDocument. Nothing is summarised or shortened.

const ENTITY = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', hellip: '…', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', bull: '•', middot: '·', deg: '°', times: '×', euro: '€', copy: '©', reg: '®' };
const point = (n) => { try { return String.fromCodePoint(n); } catch (_e) { return ''; } };
const decode = (s) => String(s || '').replace(/&#x([0-9a-f]+);/gi, (_, h) => point(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => point(Number(d))).replace(/&([a-z]+);/gi, (m, n) => ENTITY[n.toLowerCase()] ?? m);
/** At most one empty line in a row, no trailing blanks. */
const tidy = (s) => s.replace(/\r\n?/g, '\n').replace(/[ \t\u00a0]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();

// ── Word ───────────────────────────────────────────────────────────
/** Which paragraph styles are headings, and of what level (from word/styles.xml, so localized and custom names work). */
export function headingStyles(stylesXml) {
  const levels = {};
  for (const m of String(stylesXml || '').matchAll(/<w:style\b[^>]*w:styleId="([^"]+)"[^>]*>([\s\S]*?)<\/w:style>/g)) {
    const name = (m[2].match(/<w:name\b[^>]*w:val="([^"]+)"/) || [])[1] || '', outline = (m[2].match(/<w:outlineLvl\b[^>]*w:val="(\d)"/) || [])[1];
    const named = (name.match(/^heading (\d)$/i) || [])[1];
    const level = named ? Number(named) : outline !== undefined ? Number(outline) + 1 : /^title$/i.test(name) ? 1 : 0;
    if (level) levels[m[1]] = Math.min(level, 6);
  }
  return levels;
}
const runText = (xml) => {
  let out = '';
  for (const m of xml.matchAll(/<w:t\b[^>]*>([\s\S]*?)<\/w:t>|<w:tab\b[^>]*\/>|<w:(?:br|cr)\b[^>]*\/>|<w:noBreakHyphen\b[^>]*\/>/g)) out += m[1] !== undefined ? decode(m[1]) : m[0].startsWith('<w:tab') ? '\t' : m[0].startsWith('<w:no') ? '-' : '\n';
  return out;
};
function paragraph(xml, levels) {
  const text = runText(xml).trim();
  if (!text) return '';
  const style = (xml.match(/<w:pStyle\b[^>]*w:val="([^"]+)"/) || [])[1], outline = (xml.match(/<w:outlineLvl\b[^>]*w:val="(\d)"/) || [])[1];
  const level = levels[style] || (outline !== undefined && Number(outline) < 9 ? Number(outline) + 1 : (String(style || '').match(/^Heading(\d)$/i) || [])[1]);
  if (level) return `${'#'.repeat(Math.min(Number(level), 6))} ${text.replace(/\s+/g, ' ')}`;
  if (/<w:numPr\b/.test(xml)) return `${'  '.repeat(Number((xml.match(/<w:ilvl\b[^>]*w:val="(\d)"/) || [])[1] || 0))}- ${text}`;
  return text;
}
/** word/document.xml as text. Paragraphs, headings, lists and tables in the order the author wrote them; deleted text of tracked changes is not in it. */
export function wordToText(documentXml, stylesXml, footnotesXml) {
  const levels = headingStyles(stylesXml), body = String(documentXml || '').replace(/<w:del\b[\s\S]*?<\/w:del>/g, ''), out = [];
  const paragraphs = (xml) => [...xml.matchAll(/<w:p\b(?:[^>]*[^/])?>[\s\S]*?<\/w:p>/g)].map((m) => paragraph(m[0], levels)).filter(Boolean);
  for (const part of body.split(/(<w:tbl>[\s\S]*?<\/w:tbl>|<w:tbl\s[^>]*>[\s\S]*?<\/w:tbl>)/)) {
    if (/^<w:tbl[\s>]/.test(part)) {
      out.push([...part.matchAll(/<w:tr\b[\s\S]*?<\/w:tr>/g)].map((row) => `| ${[...row[0].matchAll(/<w:tc\b[\s\S]*?<\/w:tc>/g)].map((cell) => paragraphs(cell[0]).join(' ').replace(/\n/g, ' ')).join(' | ')} |`).join('\n'));
    } else for (const p of paragraphs(part)) out.push(p);
  }
  const notes = [...String(footnotesXml || '').matchAll(/<w:footnote\b[^>]*w:id="(\d+)"[^>]*>([\s\S]*?)<\/w:footnote>/g)].map((m) => [m[1], runText(m[2]).trim()]).filter(([, t]) => t);
  const joined = out.reduce((text, line, i) => (i && /^\s*- /.test(line) && /^\s*- /.test(out[i - 1]) ? `${text}\n${line}` : `${text}\n\n${line}`), '');
  return tidy(joined + (notes.length ? `\n\nFootnotes:\n${notes.map(([id, t]) => `${id}. ${t}`).join('\n')}` : ''));
}

// ── Web page ───────────────────────────────────────────────────────
export function htmlToText(html) {
  const body = String(html || '').replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style|noscript|svg|head|template)\b[\s\S]*?<\/\1>/gi, '');
  return tidy(decode(body.replace(/\s+/g, ' ')
    .replace(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi, (_, n, t) => `\n\n${'#'.repeat(Number(n))} ${t.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()}\n\n`)
    .replace(/<li\b[^>]*>/gi, '\n- ').replace(/<\/tr>/gi, ' |\n').replace(/<t[dh]\b[^>]*>/gi, ' | ').replace(/<br\b[^>]*>/gi, '\n')
    .replace(/<\/?(p|div|section|article|ul|ol|table|blockquote|pre|header|footer|main|figure|figcaption|dl|dt|dd|hr)\b[^>]*>/gi, '\n\n').replace(/<[^>]+>/g, ''))
    .replace(/\n[ \t]+/g, '\n').replace(/[ \t]{2,}/g, ' '));
}

// ── PDF ────────────────────────────────────────────────────────────
/** The items of one page as lines: { text, size, gap } (`gap`: the space above, in line heights). */
function linesOf(items) {
  const lines = [];
  let line = null;
  for (const it of items) {
    if (!it.str && !it.eol) continue;
    const size = Math.round(it.size * 2) / 2, same = line && Math.abs(it.y - line.y) < Math.max(line.size, size, 1) * 0.5;
    if (!same) { if (line) lines.push(line); line = { text: '', y: it.y, size: 0, end: null, last: lines.length ? lines[lines.length - 1] : null }; }
    const space = line.end !== null && it.x - line.end > Math.max(size, 1) * 0.15 && !/\s$/.test(line.text) && !/^\s/.test(it.str);
    line.text += (space ? ' ' : '') + it.str;
    if (it.str.trim()) line.size = Math.max(line.size, size);
    line.end = it.x + it.width;
    if (it.eol) { lines.push(line); line = null; }
  }
  if (line) lines.push(line);
  return lines.map((l, i) => ({ text: l.text.replace(/\s+/g, ' ').trim(), size: l.size, gap: i ? Math.abs(lines[i - 1].y - l.y) / Math.max(l.size, 1) : 0 })).filter((l) => l.text);
}
const shape = (text) => text.replace(/\d+/g, '#').toLowerCase();
/**
 * Pages of positioned text as one document. A PDF knows no headings, only sizes: a short line set clearly larger than the body
 * is one, and its level is the rank of its size. Lines that stand at the top or the bottom of most pages are running heads and
 * page numbers, and are left out. `pages`: per page [{ str, x, y, width, size, eol }].
 */
export function pdfToText(pages) {
  const all = pages.map(linesOf), weight = {};
  all.flat().forEach((l) => { weight[l.size] = (weight[l.size] || 0) + l.text.length; });
  const body = Number(Object.entries(weight).sort((a, b) => b[1] - a[1])[0]?.[0] || 0);
  const heading = (l) => l.size >= body * 1.15 && l.text.length <= 140 && /\p{L}/u.test(l.text) && !/[.;,]$/.test(l.text);
  const sizes = [...new Set(all.flat().filter(heading).map((l) => l.size))].sort((a, b) => b - a);
  const edges = {};
  all.forEach((lines) => new Set([lines[0], lines[1], lines[lines.length - 2], lines[lines.length - 1]].filter(Boolean).map((l) => shape(l.text))).forEach((s) => { edges[s] = (edges[s] || 0) + 1; }));
  const furniture = (l, i, lines) => (i < 2 || i > lines.length - 3) && ((pages.length > 2 && edges[shape(l.text)] > pages.length * 0.5) || /^(page\s*)?\d{1,4}(\s*(of|\/)\s*\d{1,4})?$/i.test(l.text));
  let left = 0;
  const text = all.map((lines, p) => {
    let out = '', before = null;
    lines.filter((l, i) => { const drop = furniture(l, i, lines); left += drop ? 1 : 0; return !drop; }).forEach((l) => {
      const h = heading(l) ? '#'.repeat(Math.min(sizes.indexOf(l.size) + 1, 5)) : '';
      if (h && before?.h === h && l.gap < 1.8) { out += ` ${l.text}`; before = { ...before, text: l.text }; return; } // a heading set over two lines
      const starts = h || before?.h || !before || l.gap > 1.7 || /^([•▪◦‣–-]\s|\d{1,3}[.)]\s|\([a-z0-9]{1,3}\)\s)/i.test(l.text);
      const line = h ? `${h} ${l.text}` : l.text.replace(/^[•▪◦‣]\s*/, '- ');
      if (starts) out += `${out ? (l.gap > 1.7 || h || before?.h ? '\n\n' : '\n') : ''}${line}`;
      else if (/[^\s-]-$/.test(out) && /^\p{Ll}/u.test(l.text)) out = (/-\S*-$/.test(out) ? out : out.slice(0, -1)) + l.text; // a word divided at the end of a line
      else out += ` ${l.text}`;
      before = { h, text: l.text };
    });
    return pages.length > 1 ? `[p. ${p + 1}]\n\n${out}` : out;
  }).join('\n\n');
  return { text: tidy(text), left_out: left, empty: all.filter((lines) => !lines.length).length };
}