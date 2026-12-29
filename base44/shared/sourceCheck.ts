// What code can establish about a source a research model reported. Pure: no request is made here.
// A model that searches the web still invents some of the addresses it cites, and gives a real address for the wrong
// document. Both are settled here, from the page itself, before anything is built on the source.

const BLOCKED_SUFFIX = /(^|\.)(localhost|local|localdomain|internal|intranet|lan|corp|home|private|test|example|invalid|onion|arpa)$/i;
/** The address as it may be opened by the server, or why it may not. Public web pages only: no literal addresses, no other port, no credentials. */
export function usableAddress(raw, base) {
  let u;
  try { u = new URL(String(raw || '').trim(), base); } catch (_e) { return { reason: 'not a web address' }; }
  if (u.protocol === 'http:') u.protocol = 'https:';
  if (u.protocol !== 'https:') return { reason: 'not a web address' };
  if (u.username || u.password) return { reason: 'carries credentials' };
  if (u.port) return { reason: 'names a port' };
  const host = u.hostname.toLowerCase().replace(/\.$/, '');
  if (host.startsWith('[') || /^[\d.]+$/.test(host)) return { reason: 'a literal network address, not a site' };
  if (!/^([a-z0-9_-]+\.)+([a-z]{2,}|xn--[a-z0-9-]+)$/.test(host) || BLOCKED_SUFFIX.test(host)) return { reason: 'not a public site' };
  u.hash = '';
  return { url: u.href, host };
}
/** Whether an address a name resolves to lies outside the public internet. */
export function isPrivateAddress(ip) {
  const s = String(ip).toLowerCase();
  if (s.includes(':')) return s === '::' || s === '::1' || /^(fc|fd|fe[89ab]|ff)/.test(s) || /^::ffff:/.test(s) || /^64:ff9b:/.test(s) || /^2001:db8/.test(s);
  const [a, b] = s.split('.').map(Number);
  return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31)
    || (a === 192 && (b === 168 || b === 0)) || (a === 198 && (b === 18 || b === 19));
}

// The page a check should read: the abstract page of an arXiv document says what a PDF does not.
export const readableForm = (url) => url.replace(/^https:\/\/(www\.|export\.)?arxiv\.org\/(pdf|html|ps)\/([^?#]+?)(\.pdf)?$/i, 'https://arxiv.org/abs/$3');
/** A DOI stated beside the source or inside its address. */
export function doiOf(source) {
  const m = [source.doi, source.url].map((s) => { try { return decodeURIComponent(String(s || '')); } catch (_e) { return String(s || ''); } }).join(' ').match(/\b10\.\d{4,9}\/[^\s"'<>?#]+/);
  return m ? m[0].replace(/[.,;)]+$/, '').replace(/\/(full|pdf|abstract|epdf|meta)$/i, '') : '';
}

const ENTITY = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '-', mdash: '-', hellip: '...', rsquo: "'", lsquo: "'", rdquo: '"', ldquo: '"' };
const point = (n) => { try { return String.fromCodePoint(n); } catch (_e) { return ' '; } };
const plain = (s) => String(s || '').replace(/&#x([0-9a-f]+);/gi, (_, h) => point(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => point(Number(d)))
  .replace(/&([a-z]+);/gi, (m, n) => ENTITY[n.toLowerCase()] ?? m).replace(/\s+/g, ' ').trim();
/** A title as a registry or a page writes it, without its markup. */
export const titleText = (s) => plain(String(s || '').replace(/<[^>]+>/g, ' '));
const attr = (tag, name) => { const m = tag.match(new RegExp(`\\b${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i')); return m ? m[2] ?? m[3] ?? m[4] : ''; };
/** What a page says of itself: the titles it gives, the date it gives, and its text. */
export function pageFacts(html) {
  const src = String(html || ''), meta = {};
  for (const tag of src.match(/<meta\b[^>]*>/gi) || []) {
    const name = (attr(tag, 'name') || attr(tag, 'property') || attr(tag, 'itemprop')).toLowerCase(), content = plain(attr(tag, 'content'));
    if (name && content && !meta[name]) meta[name] = content;
  }
  const between = (tag) => (src.match(new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)</${tag}>`, 'gi')) || []).slice(0, 3).map((x) => plain(x.replace(/<[^>]+>/g, ' ')));
  const titles = [meta.citation_title, meta['dc.title'], meta['og:title'], meta['twitter:title'], ...between('title'), ...between('h1')].filter(Boolean);
  const dated = [meta.citation_publication_date, meta.citation_online_date, meta.citation_date, meta['article:published_time'], meta['dc.date'], meta.datepublished, meta.date,
    (src.match(/"datePublished"\s*:\s*"([^"]+)"/) || [])[1]].map(dateOf).find(Boolean);
  const text = plain(src.replace(/<(script|style|noscript|svg)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' '));
  return { titles: [...new Set(titles)], date: dated || '', text };
}
/** A date as far as it is stated: 2026, 2026-11 or 2026-11-03. */
export function dateOf(s) {
  const m = String(s || '').match(/\b((?:19|20)\d{2})(?:[-/.](\d{1,2})(?:[-/.](\d{1,2}))?)?/);
  return m ? [m[1], m[2], m[3]].filter(Boolean).map((x, i) => (i ? x.padStart(2, '0') : x)).join('-') : '';
}

const SMALL = new Set('the and for with from into via its are our not how why what when who that this these those towards toward using based under over between among about'.split(' '));
const wordsOf = (s) => (String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().match(/[\p{L}\p{N}]+/gu) || []);
const telling = (s) => wordsOf(s).filter((w) => w.length > 2 && !SMALL.has(w));
const share = (parts, has) => (parts.length ? parts.filter(has).length / parts.length : 0);
/** How much of the reported title stands in the titles the page gives itself. */
const inTitle = (claimed, titles) => Math.max(0, ...titles.map((t) => { const own = new Set(telling(t)); return share([...new Set(telling(claimed))], (w) => own.has(w)); }));
/** How much of it stands in the text as pairs of neighbouring words: a long page holds many words, not many of the pairs. */
function inText(claimed, text) {
  const w = wordsOf(claimed), pairs = w.slice(1).map((x, i) => `${w[i]} ${x}`), flat = ` ${wordsOf(text).join(' ')} `;
  return pairs.length ? share(pairs, (p) => flat.includes(` ${p} `)) : 0;
}
// Pages that stand in front of the document: a check, a login, a consent or an error page.
const DOOR = /^(just a moment|attention required|access denied|are you a robot|robot check|human verification|verify you are human|security check|please wait|sign ?in|log ?in|login|subscribe|cookie|cookies|error|page not found|not found|404|403|forbidden|redirecting|loading|untitled|home)\b/i;

/**
 * What one answered request says about a reported source.
 * `answer`: { status, type, body, final } for a page that answered; { failed: 'no_site' | 'no_answer' } for one that did not.
 *   confirmed    the page is the document named        exists     it exists, and code cannot read what it is
 *   unconfirmed  it refuses to be read, or did not answer
 *   mismatch     it is a different document            missing    it does not exist
 */
export function judge(source, answer) {
  if (answer.failed === 'no_site') return { standing: 'missing', note: 'there is no such site' };
  if (answer.failed) return { standing: 'unconfirmed', note: 'the site did not answer' };
  const { status } = answer;
  if (status === 404 || status === 410) return { standing: 'missing', note: `the site has no such page (${status})` };
  if (status < 200 || status >= 300) return { standing: 'unconfirmed', note: `the site refuses automated reading (${status})` };
  if (!/html|xml|text\/plain/i.test(answer.type || 'text/html')) return { standing: 'exists', note: `a file (${String(answer.type).split(';')[0]}): it exists, and its title was not read` };
  const facts = pageFacts(answer.body), titles = facts.titles.filter((t) => !DOOR.test(t));
  const seen = { ...(titles[0] ? { page_title: titles[0].slice(0, 300) } : {}), ...(facts.date ? { page_date: facts.date } : {}) };
  const t = inTitle(source.title, titles), x = inText(source.title, facts.text);
  if (t >= 0.6 || x >= 0.7) return { standing: 'confirmed', ...seen };
  if (!titles.length) return { standing: facts.titles.length ? 'unconfirmed' : 'exists', note: facts.titles.length ? 'the site answered with a check or login page' : 'the page exists, and its title could not be read' };
  if (t < 0.34 && x < 0.34) return { standing: 'mismatch', note: `the address leads to another document: "${titles[0].slice(0, 160)}"`, ...seen };
  return { standing: 'exists', note: `the page's own title differs: "${titles[0].slice(0, 160)}"`, ...seen };
}
/** What a registration agency's record of a DOI says about the source. `record`: { titles, date }. */
export function judgeRecord(source, record) {
  const t = inTitle(source.title, record.titles);
  const seen = { ...(record.titles[0] ? { page_title: record.titles[0].slice(0, 300) } : {}), ...(record.date ? { page_date: record.date } : {}) };
  return t >= 0.6 ? { standing: 'confirmed', note: 'confirmed through its DOI', ...seen }
    : t < 0.34 ? { standing: 'mismatch', note: `the DOI belongs to another document: "${(record.titles[0] || '').slice(0, 160)}"`, ...seen } : null;
}