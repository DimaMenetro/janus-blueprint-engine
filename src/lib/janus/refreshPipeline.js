/**
 * JANUS LIVE REFRESH — the Zero-Day Patch as a chain of durable stages (pure, no I/O). CP-002 §7, plan §13.3.
 *
 *   refresh:direction           reads the operator's material and decides what must be looked up for THIS problem: for each of
 *                               the 25 subdomains, how it bears on it, what to ask, what finding would change the answer;
 *   refresh:research:<domain>   four calls with live web search. Each answers its own subdomains' questions;
 *   refresh:leads               one more: pursues what the four could not settle, and looks for the strongest evidence
 *                               against what they found;
 *   refresh:sources             CODE. Every reported address is opened (checkJanusSources). What does not exist, or is another
 *                               document, is thrown out. What survives becomes the evidence, E1 … En;
 *   refresh                     assimilation: 25 updates, the most consequential developments, the premises they contradict,
 *                               each citing evidence. The four domains read this.
 *
 * WHY IT IS BUILT THIS WAY.
 *  - The problem directs the research; the subdomains give it breadth. An earlier retrieval asked the same 25 questions of
 *    every problem. Here a question that is about a field in general is refused (`aboutTheFieldOnly`).
 *  - A model that searches the web still invents 3 to 13 percent of the addresses it cites. So a citation is a claim, and code
 *    settles it before anything is built on it. Code settles that the document exists and is the one named; whether it says
 *    what was reported is weighed by the stages that read it, and is never claimed to have been checked.
 *  - Omission is the error nobody sees. So every subdomain is accounted for: found something, or found nothing strong.
 *  - A run that was asked to be current and could not be is stopped here. It is never continued on training data in silence.
 * Only a staged run with Refresh on has these stages. With Refresh off, `refresh` alone states the knowledge boundary.
 */
import { DOMAIN_ORDER, DOMAINS, allSubdomains, subdomainIds, subdomainLabel } from "@/lib/janus/protocolRegistry";

export const RF = { direction: "refresh:direction", leads: "refresh:leads", sources: "refresh:sources", final: "refresh" };
export const researchKey = (domain) => `refresh:research:${domain}`;
export const RESEARCH_KEYS = DOMAIN_ORDER.map(researchKey);
/** The domain a research stage works for, or null. */
export const researchDomain = (stageKey) => DOMAIN_ORDER.find(d => researchKey(d) === stageKey) || null;
/** The stages that search the web: the four researchers and the investigator. */
export const searchesWeb = (stageKey) => stageKey === RF.leads || !!researchDomain(stageKey);
/** Everything before `refresh` itself, in order. */
export const REFRESH_SUBSTAGE_KEYS = [RF.direction, ...RESEARCH_KEYS, RF.leads, RF.sources];
export const REFRESH_STAGE_LABELS = {
  [RF.direction]: "Refresh · Research direction", ...Object.fromEntries(DOMAIN_ORDER.map(d => [researchKey(d), `Refresh · Research, ${DOMAINS[d].label}`])),
  [RF.leads]: "Refresh · Leads and counter-evidence", [RF.sources]: "Refresh · Source check",
};
/** CP-002: the correct result when nothing trustworthy and current was found. */
export const NOTHING_STRONG = "no sufficiently strong current update established";

// ── Schemas ────────────────────────────────────────────────────────
const str = { type: "string" };
const strs = { type: "array", items: str };
const oneOf = (...values) => ({ type: "string", enum: values });
const obj = (properties, required = []) => ({ type: "object", properties, required });
const list = (properties, required) => ({ type: "array", items: obj(properties, required) });
const byCode = (schema) => ({ ...schema, by_code: true });
const ALL = allSubdomains().map(s => s.id);
const SOURCE = { title: str, url: str, publisher: str, published: str, kind: oneOf("peer_reviewed", "preprint", "standard", "regulation", "official", "dataset", "report", "news", "other"), doi: str, says: str };
const finding = (ids, extra = {}) => list({ subdomain: oneOf(...ids), finding: str, relation: oneOf("supports", "contradicts", "extends", "opens"), bearing: str, strength: oneOf("strong", "moderate", "weak"),
  sources: list(SOURCE, ["title", "url", "says"]), ...extra }, ["subdomain", "finding", "relation", "bearing", "strength", "sources"]);
// Entries of an answer that could not be accepted, with the reason (refreshAcceptance). Written by code.
const NOT_ACCEPTED = byCode(list({ part: str, entry: str, reason: str }));
export const REFRESH_SCHEMAS = {
  [RF.direction]: obj({
    problem: str, premises: list({ id: str, premise: str, if_false: str }, ["premise", "if_false"]),
    directions: list({ subdomain: oneOf(...ALL), bearing: str, questions: strs, would_change: str, weight: oneOf("decisive", "useful", "peripheral") }, ["subdomain", "bearing", "questions", "would_change", "weight"]),
  }, ["problem", "premises", "directions"]),
  ...Object.fromEntries(DOMAIN_ORDER.map(d => [researchKey(d), obj({
    coverage: list({ subdomain: oneOf(...subdomainIds(d)), outcome: oneOf("found", "nothing_strong"), searched: strs, note: str }, ["subdomain", "outcome", "searched"]),
    findings: finding(subdomainIds(d)), leads: list({ lead: str, why: str, subdomain: str }, ["lead", "why"]), not_accepted: NOT_ACCEPTED,
  }, ["coverage", "findings", "leads"])])),
  [RF.leads]: obj({
    tests: list({ finding: str, result: oneOf("held", "weakened", "overturned"), because: str }, ["finding", "result", "because"]),
    pursued: list({ lead: str, result: str }, ["lead", "result"]),
    findings: finding(ALL, { about: str }), left_open: strs, not_accepted: NOT_ACCEPTED,
  }, ["tests", "pursued", "findings"]),
  [RF.sources]: obj({
    checked_at: str,
    evidence: list({ id: str, subdomain: str, finding: str, relation: str, bearing: str, strength: str, found_by: str, about: str, tested: obj({ result: str, because: str }),
      sources: list({ ...SOURCE, standing: oneOf("confirmed", "exists", "unconfirmed"), note: str, page_title: str, page_date: str }) }, ["id", "subdomain", "finding", "sources"]),
    excluded: list({ title: str, url: str, subdomain: str, standing: str, note: str }), lost: list({ finding: str, subdomain: str }),
    coverage: list({ subdomain: str, outcome: str, searched: strs, note: str, evidence: strs }), left_open: strs, tally: { type: "object" },
  }, ["checked_at", "evidence", "excluded", "coverage"]),
};
/** What Refresh ON adds to the `refresh` artifact (janusSchema holds the rest). `sources`: the evidence it cites, by code. */
export const LIVE_REFRESH_FIELDS = {
  subdomain_updates: { type: "object", properties: Object.fromEntries(ALL.map(id => [id, str])) },
  key_developments: strs, challenges: list({ premise: str, evidence: strs, consequence: str }, ["premise", "evidence", "consequence"]),
  set_aside: list({ evidence: str, reason: str }, ["evidence", "reason"]), sources: { by_code: true },
};

// ── Reading ────────────────────────────────────────────────────────
const arr = (v) => (Array.isArray(v) ? v : []);
const said = (s) => typeof s === "string" && /[\p{L}\p{N}]/u.test(s);
const norm = (s) => String(s ?? "").trim().toLowerCase().replace(/\s+/g, " ");
const repeated = (xs) => [...new Set(xs.filter((x, i) => xs.indexOf(x) !== i))];
const brief = (s, n = 80) => (String(s ?? "").length > n ? `${String(s).slice(0, n)}…` : String(s ?? ""));
const words = (s) => String(s ?? "").toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) || [];
const FIELD_TALK = new Set(("the and for with from into about what which how are was were does did have has any its their this that these those there new newest recent recently latest current currently emerging "
  + "state art development developments advance advances advancement advancements progress trend trends breakthrough breakthroughs research paper papers study studies literature publication publications framework "
  + "frameworks standard standards update updates news field area topic domain year years most important key major significant").split(" "));
/** A question that names nothing but the field it is about: it would be asked of any problem. */
export const aboutTheFieldOnly = (question, subdomain) => {
  const field = new Set(words(subdomainLabel(subdomain)));
  return !words(question).some(w => !FIELD_TALK.has(w) && !field.has(w) && !/^\d+$/.test(w));
};
/** Every finding of the four research stages, then every lead they left, each under the id the next stage cites (N1 …). */
export function researchRecords(inputs = {}) {
  const of = (field) => DOMAIN_ORDER.flatMap(by => arr(inputs[researchKey(by)]?.[field]).map(x => ({ by, ...x })));
  const findings = of("findings"), leads = of("leads");
  return { findings: findings.map((f, i) => ({ nid: `N${i + 1}`, ...f })), leads: leads.map((l, i) => ({ nid: `N${findings.length + i + 1}`, ...l })) };
}
/** Everything reported as a finding, in the order the evidence is numbered. */
const reported = (inputs) => [...researchRecords(inputs).findings, ...arr(inputs[RF.leads]?.findings).map(f => ({ by: "leads", ...f }))];
/** One reported source: the same address under two titles is two claims, and each is checked. */
export const sourceKey = (s) => `${s?.url || ""}\n${s?.title || ""}`;
/** The sources to open, each claim once: { url, title, doi }. */
export function reportedSources(inputs) {
  const all = reported(inputs).flatMap(f => arr(f.sources)).filter(s => said(s?.url));
  return [...new Map(all.map(s => [sourceKey(s), { url: s.url, title: s.title || "", doi: s.doi || "" }])).values()];
}

/**
 * ADMISSION (code). `checks`: { url, title, standing, note, page_title, page_date } for each reported source.
 *   confirmed    the page exists and is the document that was named;   exists   it exists, and code cannot read what it is;
 *   unconfirmed  the site refuses automated reading, or did not answer: kept, marked, and never enough by itself;
 *   missing | mismatch | unusable   thrown out, with the reason.
 * A finding that loses all its sources is lost with them. Every subdomain keeps its line, whatever became of its findings.
 */
const ADMITTED = ["confirmed", "exists", "unconfirmed"];
export function admitEvidence(inputs, checks, checkedAt) {
  const known = Object.fromEntries(arr(checks).map(c => [sourceKey(c), c]));
  const excluded = [], lost = [], kept = [];
  reported(inputs).forEach(f => {
    const sources = arr(f.sources).filter(s => {
      const c = known[sourceKey(s)] || { standing: "unusable", note: "no address was given" };
      if (ADMITTED.includes(c.standing)) return true;
      excluded.push({ title: s?.title || "", url: s?.url || "", subdomain: f.subdomain, standing: c.standing, note: c.note || "" });
      return false;
    }).map(s => { const c = known[sourceKey(s)]; return { ...s, standing: c.standing, ...(c.note ? { note: c.note } : {}), ...(c.page_title ? { page_title: c.page_title } : {}), ...(c.page_date ? { page_date: c.page_date } : {}) }; });
    if (sources.length) kept.push({ ...f, sources }); else lost.push({ finding: f.finding, subdomain: f.subdomain });
  });
  const idOf = Object.fromEntries(kept.map((f, i) => [f.nid || `leads:${i}`, `E${i + 1}`]));
  const tests = Object.fromEntries(arr(inputs[RF.leads]?.tests).map(t => [t.finding, { result: t.result, because: t.because }]));
  const evidence = kept.map(({ nid, by, about, ...f }, i) => ({ id: `E${i + 1}`, ...f, found_by: by,
    ...(about && idOf[about] ? { about: idOf[about] } : {}), ...(tests[nid] ? { tested: tests[nid] } : {}) }));
  const standings = evidence.flatMap(e => e.sources.map(s => s.standing));
  const count = (s) => standings.filter(x => x === s).length;
  return {
    checked_at: checkedAt, evidence, excluded, lost,
    coverage: DOMAIN_ORDER.flatMap(d => arr(inputs[researchKey(d)]?.coverage)).map(c => ({ ...c, evidence: evidence.filter(e => e.subdomain === c.subdomain).map(e => e.id) })),
    left_open: arr(inputs[RF.leads]?.left_open),
    tally: { findings: reported(inputs).length, admitted: evidence.length, sources: standings.length + excluded.length,
      confirmed: count("confirmed"), exists: count("exists"), unconfirmed: count("unconfirmed"), excluded: excluded.length },
  };
}
/** Whether a record rests on at least one source code found to exist. */
export const isFirm = (e) => arr(e?.sources).some(s => s.standing === "confirmed" || s.standing === "exists");
export const citedIn = (text) => [...new Set((String(text ?? "").match(/\bE\d+\b/g) || []))];
export const isNothing = (text) => norm(text).replace(/^["']+/, "").replace(/[."']+$/, "") === NOTHING_STRONG;

/**
 * The evidence an assimilated Refresh cites, written onto it by code: with it, the artifact carries its own provenance,
 * and a later stage reads the finding and its sources beside the sentence that rests on them.
 */
export function withCitedEvidence(refresh, sources) {
  const texts = [...Object.values(refresh?.subdomain_updates || {}), ...arr(refresh?.key_developments), ...arr(refresh?.challenges).flatMap(c => arr(c?.evidence))];
  const cited = new Set(texts.flatMap(citedIn));
  return { ...refresh, sources: arr(sources?.evidence).filter(e => cited.has(e.id)).map(e => ({ ...e, retrieved_at: sources.checked_at })) };
}

// ── Integrity ──────────────────────────────────────────────────────
/** The lists of a research answer, each accepted entry by entry (refreshAcceptance), and what names an entry of each. */
export const RESEARCH_PARTS = {
  coverage: (c) => c?.subdomain, findings: (f) => norm(f?.finding), leads: (l) => norm(l?.lead), tests: (t) => t?.finding, pursued: (p) => p?.lead,
};
/** What is wrong with ONE entry beyond its field types. `records`: researchRecords, for the investigator's references. */
export function entryFaults(part, x, records) {
  const out = [], given = records ? { finding: records.findings.map(r => r.nid), lead: records.leads.map(r => r.nid) } : { finding: [], lead: [] };
  const known = (id, among, what) => { if (given.finding.length + given.lead.length && !among.includes(id)) out.push(`names ${JSON.stringify(id ?? null)}, which is not ${what} it was given`); };
  if (part === "coverage") {
    if (!arr(x?.searched).some(said)) out.push("lists no search made for it");
    if (x?.outcome === "nothing_strong" && !said(x?.note)) out.push("says nothing strong was found, without saying what was looked for and what was missing");
  }
  if (part === "findings") {
    ["finding", "bearing"].filter(k => !said(x?.[k])).forEach(k => out.push(`${k} is missing`));
    if (!arr(x?.sources).length) out.push("names no source: what has no source that can be opened is not a finding");
    if (arr(x?.sources).some(s => !said(s?.title) || !/^https?:\/\/\S+$/i.test(String(s?.url ?? "").trim()))) out.push("a source needs the page's title and its full web address");
    if (said(x?.about)) known(x.about, [...given.finding, ...given.lead], "a record");
  }
  if (part === "leads" && !said(x?.lead)) out.push("says nothing");
  if (part === "tests") known(x?.finding, given.finding, "a finding");
  if (part === "pursued") known(x?.lead, given.lead, "a lead");
  return out;
}
const partErrors = (a, parts, records) => parts.flatMap(part => arr(a?.[part]).flatMap((x, i) => entryFaults(part, x, records).map(f => `${part}[${i}] (${brief(RESEARCH_PARTS[part](x))}): ${f}`)));

const RULES = {
  [RF.direction]: (a) => {
    const e = [], given = arr(a?.directions), by = Object.fromEntries(given.map(d => [d?.subdomain, d]));
    if (!said(a?.problem)) e.push("problem: missing. The researchers do not see the operator's material: state the problem so it stands alone");
    if (!arr(a?.premises).some(p => said(p?.premise))) e.push("premises empty: name what the answer takes for granted and research could overturn");
    allSubdomains().filter(s => !by[s.id]).forEach(s => e.push(`directions: ${s.id} (${s.name}) has none. Every subdomain bears on the problem somehow: say how, and ask one precise question where it bears little`));
    repeated(given.map(d => d?.subdomain)).forEach(id => e.push(`directions: ${id} is directed more than once`));
    given.forEach(d => {
      if (!said(d?.bearing)) e.push(`${d?.subdomain}.bearing: missing`);
      if (!arr(d?.questions).some(said)) e.push(`${d?.subdomain}.questions empty`);
      arr(d?.questions).filter(q => said(q) && aboutTheFieldOnly(q, d.subdomain)).forEach(q => e.push(`${d.subdomain}: "${q}" asks about the field, not about this problem. Name what in the problem it is for`));
    });
    repeated(given.flatMap(d => arr(d?.questions)).map(norm).filter(Boolean)).forEach(q => e.push(`the same question is asked twice ("${brief(q)}"): each expertise asks its own`));
    return e;
  },
  [RF.leads]: (a, inputs) => {
    const records = researchRecords(inputs), e = partErrors(a, ["tests", "pursued", "findings"], records);
    if (records.findings.length && !arr(a?.tests).length) e.push("tests empty: put the findings that would change the answer most to the test, and say for each whether it held, was weakened or was overturned");
    return e;
  },
  [RF.sources]: (a) => (arr(a?.evidence).some(isFirm) ? [] : [`no reported source could be confirmed to exist (${a?.tally?.sources ?? 0} reported, ${a?.tally?.excluded ?? 0} thrown out). There is no evidence to read, and the run is not continued as if it were current. Re-run the research`]),
  [RF.final]: (a, inputs) => {
    const e = [], records = arr(inputs?.[RF.sources]?.evidence), by = Object.fromEntries(records.map(r => [r.id, r]));
    if (!said(a?.limitations)) e.push("limitations: missing");
    const rests = (text, at) => {
      const ids = citedIn(text), strangers = ids.filter(id => !by[id]);
      strangers.forEach(id => e.push(`${at} cites ${id}, which is not an evidence record`));
      if (ids.length && !strangers.length && !ids.some(id => isFirm(by[id]))) e.push(`${at} rests only on sources whose existence could not be confirmed (${ids.join(", ")}). They may support a firm record, never stand alone`);
      return ids;
    };
    const aside = new Set(arr(a?.set_aside).filter(s => said(s?.reason)).map(s => s.evidence));
    ALL.forEach(id => {
      const text = a?.subdomain_updates?.[id];
      if (!said(text)) { e.push(`subdomain_updates.${id}: missing. When the evidence establishes nothing strong enough, write exactly "${NOTHING_STRONG}"`); return; }
      if (isNothing(text)) {
        const unused = records.filter(r => r.subdomain === id && isFirm(r) && !aside.has(r.id)).map(r => r.id);
        if (unused.length) e.push(`subdomain_updates.${id}: reports no update, but ${unused.join(", ")} ${unused.length === 1 ? "was" : "were"} found for it. Use it, or say in set_aside why it is not strong enough`);
      } else if (!rests(text, `subdomain_updates.${id}`).length) e.push(`subdomain_updates.${id}: cites no evidence. Cite the record it rests on, for example [E3], or write exactly "${NOTHING_STRONG}"`);
    });
    const due = Math.min(3, records.filter(isFirm).length), key = arr(a?.key_developments).filter(said);
    if (key.length < due) e.push(`key_developments: name the ${due} most consequential for this problem`);
    key.forEach((k, i) => { if (!rests(k, `key_developments[${i}]`).length) e.push(`key_developments[${i}]: cites no evidence`); });
    if (!Array.isArray(a?.challenges)) e.push("challenges missing (an empty list is valid only when no evidence contradicts a premise; absence is not)");
    arr(a?.challenges).forEach((c, i) => { if (!rests(arr(c?.evidence).join(" "), `challenges[${i}]`).length) e.push(`challenges[${i}]: cites no evidence`); });
    return e;
  },
  ...Object.fromEntries(DOMAIN_ORDER.map(d => [researchKey(d), (a) => {
    const e = [], line = Object.fromEntries(arr(a?.coverage).map(c => [c?.subdomain, c])), found = new Set(arr(a?.findings).map(f => f?.subdomain));
    subdomainIds(d).forEach(id => {
      if (!line[id]) e.push(`coverage: ${id} is not accounted for. Search for it, list the searches, and say whether you found something strong`);
      else if (line[id].outcome === "found" && !found.has(id)) e.push(`coverage ${id}: says found, but no finding with a source is reported for it`);
    });
    return [...e, ...partErrors(a, ["coverage", "findings", "leads"])];
  }])),
};
/** The integrity rules of a live Refresh stage; [] for a stage or a run they do not concern. */
export const refreshIntegrity = (stageKey, output, inputs = {}, config = {}) => (stageKey === RF.final && !config?.refreshEnabled ? [] : RULES[stageKey] ? RULES[stageKey](output, inputs || {}) : []);