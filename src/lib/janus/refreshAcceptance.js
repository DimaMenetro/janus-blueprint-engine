/**
 * JANUS RESEARCH ACCEPTANCE — a research answer is accepted entry by entry (pure, no I/O).
 * A search costs more than any other call and cannot be repeated to the same result. So what an answer got right is KEPT
 * across the attempts of its revision: a retry searches only for what is still missing, on top of it. An entry that cannot
 * be used (no source, a word outside an allowed set, a reference to nothing) is left out and named, and buys another call
 * only when something mandatory is missing without it. Read back from the recorded answers, like a refinement's kept
 * operations, so an interrupted session continues from the same place.
 */
import { JANUS_SCHEMA, normalizeValue, validateProperty } from "@/components/janus/janusSchema";
import { RESEARCH_PARTS, entryFaults, researchRecords, searchesWeb, RF } from "@/lib/janus/refreshPipeline";

const arr = (v) => (Array.isArray(v) ? v : []);
const text = (x) => { const s = typeof x === "string" ? x : JSON.stringify(x); return s.length > 400 ? `${s.slice(0, 400)}…` : s; };

/**
 * One answer on top of what earlier answers of this revision established (`prior`: the artifact so far).
 * Returns { artifact, refused }: `refused` names the entries of THIS answer that could not be used, for the retry.
 */
export function acceptResearch(stageKey, answer, inputs, prior = null) {
  const schema = JANUS_SCHEMA.properties[stageKey].properties, records = stageKey === RF.leads ? researchRecords(inputs) : null;
  const parts = Object.keys(RESEARCH_PARTS).filter(p => schema[p]), refused = [];
  const out = {};
  parts.forEach(part => {
    const held = new Map(arr(prior?.[part]).map(x => [RESEARCH_PARTS[part](x), x]));
    arr(answer?.[part]).forEach(raw => {
      const x = normalizeValue(raw, schema[part].items);
      const faults = [...validateProperty(x, schema[part].items, part), ...entryFaults(part, x, records)];
      if (faults.length) refused.push({ part, entry: text(raw), reason: faults.join("; ") });
      else held.set(RESEARCH_PARTS[part](x), x); // a later line on the same thing replaces the earlier one
    });
    out[part] = [...held.values()];
  });
  if (schema.left_open) out.left_open = [...new Set([...arr(prior?.left_open), ...arr(answer?.left_open).filter(x => typeof x === "string" && x.trim())])];
  const not_accepted = [...arr(prior?.not_accepted), ...refused]; // stays on the record: nothing a search returned disappears unsaid
  return { artifact: { ...out, ...(not_accepted.length ? { not_accepted } : {}) }, refused: refused.map(r => `${r.part} entry not accepted (${r.reason}): ${r.entry}`) };
}

export const acceptsByEntry = (stageKey) => searchesWeb(stageKey);
/** What a retry is told it need not search for again: one line per kept entry, as untrusted records. */
export const keptResearch = (stageKey, artifact) => Object.keys(RESEARCH_PARTS).flatMap(part => arr(artifact?.[part]).map(x => ({
  kind: `kept ${part === "findings" ? "finding" : part === "leads" ? "lead" : part}`, title: part === "coverage" ? `${x.subdomain}: ${x.outcome}` : part === "findings" ? x.finding : x.lead || x.finding,
  subdomains: x.subdomain ? [x.subdomain] : [], origin: arr(x.sources).map(s => s.url).join(" ") || undefined })));