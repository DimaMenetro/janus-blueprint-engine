import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { internalError } from '../../shared/errorResponse.ts';
import { usableAddress, isPrivateAddress, readableForm, doiOf, judge, judgeRecord, dateOf, titleText } from '../../shared/sourceCheck.ts';

// Opens the web addresses a Refresh research stage reported and says what each one is (shared/sourceCheck.ts). No model
// is called, nothing is written, and no text of a page is returned: only whether it is the document that was named,
// its own title and its own date.
// It opens addresses somebody else wrote, so it is narrow on purpose: operators only; public https sites only; the name
// must resolve to the public internet; every redirect is checked again; no credentials are sent; little is read.
// The limit below is for a page that does not answer. It has nothing to do with inference: such a page is "unconfirmed".
const MAX_SOURCES = 60;
const AT_ONCE = 6;
const MAX_HOPS = 5;
const MAX_BYTES = 400000;
const ANSWER_WITHIN_MS = 12000;
const HEADERS = { 'User-Agent': 'Mozilla/5.0 (compatible; JanusSourceCheck/1.0)', Accept: 'text/html,application/xhtml+xml,application/pdf;q=0.8,*/*;q=0.5', 'Accept-Language': 'en' };
const within = () => AbortSignal.timeout(ANSWER_WITHIN_MS);

/** Whether a name exists and points at the public internet: 'public' | 'private' | 'none' | 'unknown'. */
async function resolves(host, known) {
  if (!known.has(host)) known.set(host, (async () => {
    try {
      const ask = async (type) => (await fetch(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(host)}&type=${type}`, { headers: { Accept: 'application/dns-json' }, signal: within() })).json();
      const [a, aaaa] = await Promise.all([ask('A'), ask('AAAA')]);
      if (a.Status === 3) return 'none';
      const found = [...(a.Answer || []).filter((r) => r.type === 1), ...(aaaa.Answer || []).filter((r) => r.type === 28)].map((r) => r.data);
      return !found.length ? 'none' : found.some(isPrivateAddress) ? 'private' : 'public';
    } catch (_e) {
      return 'unknown';
    }
  })());
  return known.get(host);
}

async function readSome(response) {
  if (!response.body) return '';
  const reader = response.body.getReader(), decoder = new TextDecoder();
  let text = '', size = 0;
  while (size < MAX_BYTES) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    size += value.byteLength;
    text += decoder.decode(value, { stream: true });
  }
  await reader.cancel().catch(() => {});
  return text;
}

/** Follow one address to its page. Every hop is held to the same rules as the first. */
async function open(address, known) {
  let next = usableAddress(address);
  for (let hop = 0; hop <= MAX_HOPS; hop += 1) {
    if (next.reason) return hop ? { failed: 'no_answer' } : { unusable: next.reason };
    const where = await resolves(next.host, known);
    if (where === 'none') return { failed: 'no_site' };
    if (where !== 'public') return where === 'private' ? { unusable: 'not a public site' } : { failed: 'no_answer' };
    let response;
    try {
      response = await fetch(next.url, { headers: HEADERS, redirect: 'manual', signal: within() });
      const to = response.headers.get('location');
      if (response.status >= 300 && response.status < 400 && to) { await response.body?.cancel().catch(() => {}); next = usableAddress(to, next.url); continue; }
      const type = response.headers.get('content-type') || '';
      const body = response.ok && /html|xml|text\/plain/i.test(type || 'text/html') ? await readSome(response) : (await response.body?.cancel().catch(() => {}), '');
      return { status: response.status, type, body };
    } catch (_e) {
      return { failed: 'no_answer' };
    }
  }
  return { failed: 'no_answer' };
}

/** What the DOI registries record: for publishers that let no program read their pages. `null` when they know nothing. */
async function registered(doi) {
  const id = encodeURIComponent(doi).replace(/%2F/gi, '/');
  try {
    const cross = await fetch(`https://api.crossref.org/works/${id}`, { headers: HEADERS, signal: within() });
    if (cross.ok) {
      const m = (await cross.json())?.message, title = titleText(m?.title?.[0]), subtitle = titleText(m?.subtitle?.[0]);
      return { titles: [title, ...(subtitle ? [`${title}: ${subtitle}`] : [])].filter(Boolean), date: dateOf((m?.issued?.['date-parts']?.[0] || []).join('-')) };
    }
    const cite = await fetch(`https://api.datacite.org/dois/${id}`, { headers: HEADERS, signal: within() });
    if (cite.ok) {
      const a = (await cite.json())?.data?.attributes;
      return { titles: (a?.titles || []).map((t) => titleText(t.title)).filter(Boolean), date: String(a?.publicationYear || '') };
    }
  } catch (_e) {
    return null;
  }
  return null;
}

async function check(source, known) {
  const answer = await open(readableForm(source.url), known);
  if (answer.unusable) return { url: source.url, standing: 'unusable', note: answer.unusable };
  const seen = judge(source, answer), doi = doiOf(source);
  if (seen.standing === 'confirmed' || !doi) return { url: source.url, ...seen };
  const record = await registered(doi);
  return { url: source.url, ...((record && judgeRecord(source, record)) || seen) };
}

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Janus execution is limited to operators' }, { status: 403 });
    const { sources } = (await req.json().catch(() => null)) || {};
    if (!Array.isArray(sources) || sources.some((s) => typeof s?.url !== 'string' || typeof s?.title !== 'string')) return Response.json({ error: 'sources is a list of { url, title, doi }' }, { status: 400 });
    if (sources.length > MAX_SOURCES) return Response.json({ error: `at most ${MAX_SOURCES} sources at once` }, { status: 413 });

    const known = new Map(), results = new Array(sources.length);
    let taken = 0;
    const worker = async () => { while (taken < sources.length) { const i = taken++; results[i] = await check({ url: sources[i].url, title: sources[i].title, doi: typeof sources[i].doi === 'string' ? sources[i].doi : '' }, known); } };
    await Promise.all(Array.from({ length: Math.min(AT_ONCE, sources.length) }, worker));
    return Response.json({ checked_at: new Date().toISOString(), results });
  } catch (error) {
    return internalError('checkJanusSources', error);
  }
}