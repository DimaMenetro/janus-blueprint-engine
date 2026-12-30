/**
 * WHAT A RUN HOLDS, READ FOR A PERSON (pure). One reading for every surface that hands the result on: Results, the print
 * view, the exports. It computes nothing new about quality: standing, verdicts and substrate come from qualification.js.
 */
import { PAIRS, PATTERNS, pairLabel, modelLabel } from "@/lib/janus/protocolRegistry";
import { STORAGE_MODEL } from "@/lib/janus/stageModel";
import { deriveQualification, substrateOf } from "@/lib/janus/qualification";
import { usageTotals } from "@/lib/janus/substrateText";

const arr = (v) => (Array.isArray(v) ? v : []);
export const AI_NOTICE = "Written by AI models under the Janus protocol.";

/** Every call a run made that settled, and what the transport reported as usage, summed as it was named. */
export function callsOf(view) {
  const made = Object.values(view.attempts || {}).flat().filter(a => a.outcome !== "not_started" && a.outcome !== "in_flight");
  return { made: made.length, failed: made.filter(a => a.outcome !== "succeeded").length, usage: usageTotals(made.map(a => a.model_call)) };
}
/**
 * The models that wrote what the run holds now: each active version's model as it was fixed, with what the provider said
 * answered. One line per model and standing: { model, effective, standing, note, stages }. Empty for a historical run.
 */
export function authorsOf(view) {
  const rows = new Map();
  Object.values(view.stageInfo || {}).map(i => i.active).forEach(rev => {
    const s = substrateOf(view, rev);
    if (!s || s.standing === "computed") return;
    const key = `${s.requested || ""}|${s.call?.effective_model || ""}|${s.standing}`;
    if (!rows.has(key)) rows.set(key, { model: s.requested ? modelLabel(s.requested) : "Model not recorded", requested: s.requested || null, effective: s.call?.effective_model || null, standing: s.standing, note: s.note, stages: [] });
    rows.get(key).stages.push(rev.stage_key);
  });
  return [...rows.values()];
}

/**
 * HOW THE RESULT STANDS: what every export and print says before anything else. `open` lists what is unmet, unverified or
 * objected to, the gravest first, each with its kind, so that nobody meets the plan without its weaknesses.
 */
export function standingOf(view) {
  const authors = authorsOf(view), calls = callsOf(view), bp = view.artifacts?.blueprint;
  if (view.storage !== STORAGE_MODEL.staged) {
    return { historical: true, released: false, label: "Historical run · never assessed against the quality criteria", authors, calls, criteria: null, evaluation: null, refinement: null,
      open: [{ kind: "not assessed", text: "This run was made before Janus qualified its Blueprints: nothing in it has been judged independently." }, { kind: "not recorded", text: "The models that wrote it were not recorded." }] };
  }
  const q = deriveQualification(view), applied = q.criteria.filter(c => c.applies), judged = applied.filter(c => c.verdict != null);
  const failed = judged.filter(c => c.verdict !== "pass");
  const open = [
    ...q.completion.blocking.map(text => ({ kind: "incomplete", text })),
    ...(q.blocked && q.completion.complete ? [{ kind: "not qualified", text: q.blocked }] : []),
    ...failed.map(c => ({ kind: "criterion not met", text: `${c.standard} ${c.reasons.join(" ")}`.trim() })),
    ...(!q.blocked && judged.length < applied.length ? [{ kind: "not judged", text: `${applied.length - judged.length} of ${applied.length} quality criteria have no verdict yet.` }] : []),
    ...(q.strongestObjection ? [{ kind: "strongest objection", text: q.strongestObjection }] : []),
    ...arr(q.findings?.substantive_errors).map(e => ({ kind: `${e.severity || "minor"} error found by the evaluator`, text: e.error })),
    ...arr(bp?.refinement?.still_open).map(text => ({ kind: "left open by the refinement", text })),
    ...arr(bp?.refinement?.not_applied).map(x => ({ kind: "change that could not be applied", text: `${x.operation}: ${x.reason}` })),
    ...arr(bp?.selected_strategy?.residual_weaknesses).map(text => ({ kind: "weakness that remains", text })),
    ...(view.artifacts?.refresh?.limitations ? [{ kind: "limit of what is current", text: view.artifacts.refresh.limitations }] : []),
    ...(view.artifacts?.synthesis?.limitation_foreground ? [{ kind: "limit of the analysis", text: view.artifacts.synthesis.limitation_foreground }] : []),
    ...arr(q.completion.warnings).map(text => ({ kind: "evidence missing", text })),
  ];
  return {
    historical: false, released: q.release.released, label: q.release.label, authors, calls,
    criteria: { met: judged.length - failed.length, of: applied.length, list: applied.map(c => ({ id: c.id, standard: c.standard, method: c.method, verdict: c.verdict, reasons: c.reasons })) },
    evaluation: q.findings ? { by: q.evaluator?.requested ? modelLabel(q.evaluator.requested) : null, standing: q.evaluator?.standing || null, ...q.findings, strongest_objection: q.strongestObjection } : null,
    refinement: { cycles: q.refinement.used, most: q.refinement.max, state: q.state }, open,
  };
}

/** Everything a step may cite, by its handle: { label, text }. */
export function handlesOf(artifacts = {}) {
  const out = {};
  arr(artifacts.cogito?.claims).forEach(c => { out[c.id] = { label: `Claim ${c.id}`, text: c.text }; });
  arr(artifacts.actus?.recommendations).forEach(r => { out[r.id] = { label: `Recommendation ${r.id}`, text: r.text }; });
  arr(artifacts.corpus?.constraints).forEach((text, i) => { out[`corpus:${i + 1}`] = { label: `Corpus constraint ${i + 1}`, text }; });
  arr(artifacts.animus?.boundary_checks).forEach((text, i) => { out[`animus:${i + 1}`] = { label: `Animus boundary ${i + 1}`, text }; });
  PAIRS.forEach(p => { const x = artifacts.synthesis?.intersection_matrix?.[p.id]; if (x) out[p.id] = { label: pairLabel(p), text: x.insight || x.resolution }; });
  PATTERNS.forEach(p => { const x = artifacts.synthesis?.[p.id]; if (x) out[`pattern:${p.id}`] = { label: p.name, text: x.design_consequence || x[p.fields[0]] }; });
  return out;
}
/**
 * THE WAY BACK: where the plan carries each handle. { [id]: [{ step, title, takes, if_false, substeps }] }: `takes` and
 * `if_false` when the step says what it uses and what would change without it, `substeps` those that carry it out.
 */
export function carriedIn(blueprint) {
  const at = {};
  arr(blueprint?.steps).forEach(s => {
    const why = Object.fromEntries(arr(s.dependence).map(d => [d?.on, d])), done = {};
    arr(s.substeps).forEach(x => arr(x?.carries).forEach(id => { (done[id] ||= []).push(x.substep); }));
    [...new Set([...arr(s.derived_from), ...Object.keys(done)])].forEach(id => (at[id] ||= []).push({ step: s.step, title: s.title, takes: why[id]?.takes || null, if_false: why[id]?.if_false || null, substeps: done[id] || [] }));
  });
  return at;
}
/** The first words of the query, as a title: its first heading or line, without markup. */
export function titleOf(run, most = 110) {
  const line = String(run?.query_text || "").split(/\n|\\n/).map(l => l.replace(/^[#>*\s-]+|\*\*/g, "").trim()).find(l => /\p{L}/u.test(l)) || "Untitled run";
  return line.length > most ? `${line.slice(0, most).replace(/\s+\S*$/, "")}…` : line;
}