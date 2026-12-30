/**
 * BLUEPRINT → MARKDOWN, lossless (Phase 9). Every string and number the Blueprint artifact holds is written out:
 * the known contract in a readable layout, and anything else the artifact carries (later pipeline fields, fields a
 * historical run has) under its own label. Nothing is dropped because this file does not know a key.
 */
import { BP, BLUEPRINT_STAGE_LABELS } from "@/lib/janus/blueprintPipeline";
import { bullets, field, fields, filled, labelOf } from "@/lib/janus/recordMarkdown";
import { RF, REFRESH_STAGE_LABELS } from "@/lib/janus/refreshPipeline";

const isRecord = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const checks = (name, items) => (filled(items) ? `**${name}**\n\n${items.map(i => `- [ ] ${i}`).join("\n")}\n\n` : "");
const STEP_FIRST = ["purpose", "phase", "depends_on_steps", "confidence", "derived_from", "time_estimate", "effort_level"];
const STEP_LATER = ["inputs", "outputs", "substeps"];

function stepMarkdown(s) {
  // What a step rests on is written as a dependence: the handle, what is taken from it, what would change without it.
  const rests = (Array.isArray(s.dependence) ? s.dependence : []).filter(filled);
  return `#### Step ${s.step ?? ""}: ${s.title ?? ""}\n\n${STEP_FIRST.map(k => field(k, s[k])).join("")}`
    + (filled(s.instructions) ? `${s.instructions}\n\n` : "")
    + (rests.length ? `**What this step rests on**\n\n${rests.map(d => `- **${d.on ?? "?"}** gives ${d.takes ?? "nothing stated"}. If it did not hold: ${d.if_false ?? "not stated"}\n${bullets(Object.fromEntries(Object.entries(d).filter(([k]) => !["on", "takes", "if_false"].includes(k))), 1)}`).join("")}\n` : "")
    + STEP_LATER.map(k => field(k, s[k])).join("")
    + (filled(s.specifications) ? `**Specifications**\n\n${s.specifications.map(x => `*${labelOf(x?.kind ?? "")}${filled(x?.name) ? ` — ${x.name}` : ""}*\n\n${x?.content ?? ""}\n\n${isRecord(x) ? fields(x, { skip: ["kind", "name", "content"] }) : ""}`).join("")}` : "")
    + checks("Checklist", s.checklist) + field("validation", s.validation) + field("acceptance_tests", s.acceptance_tests)
    + fields(s, { skip: ["step", "title", "instructions", "dependence", "specifications", "checklist", "validation", "acceptance_tests", ...STEP_FIRST, ...STEP_LATER] });
}

/** A stage's artifact in full. */
const stage = (title, body) => (filled(body) ? `### ${title}\n\n${isRecord(body) ? fields(body) : `${body}\n\n`}` : "");
/**
 * The reasoning behind the Blueprint (Phase 9): the objective brief, the candidates, the comparison and decision,
 * the plan stages and the self-critique, each written out in full under its own heading. The assembled draft is
 * a pure merge of the stages listed before it, so only its code audit is written here.
 */
export function pipelineMarkdown(pipeline) {
  const keys = Object.keys(pipeline || {});
  if (!keys.length) return "";
  return `## Blueprint reasoning record\n\n${keys.map(k => {
    const audit = pipeline[k]?.audit;
    return stage(BLUEPRINT_STAGE_LABELS[k] || labelOf(k), k === BP.assembly ? { audit_findings: audit?.findings?.length ? audit.findings : "none", ...(audit?.confidence_corrections?.length ? { confidence_corrections: audit.confidence_corrections } : {}) } : pipeline[k]);
  }).join("")}`;
}
/** The record of a live Refresh: what was asked, what each researcher found, which sources code admitted or threw out. */
export function researchMarkdown(research) {
  const keys = Object.keys(research || {});
  if (!keys.length) return "";
  return `## Live research record\n\n${keys.map(k => stage(REFRESH_STAGE_LABELS[k] || labelOf(k), research[k])).join("")}`;
}
/** What code settled about the sources of a live Refresh, in one sentence. */
export const sourceTally = (research) => { const y = research?.[RF.sources]?.tally; return y ? `${y.findings} findings were reported and ${y.admitted} admitted. Of ${y.sources} sources, code confirmed ${y.confirmed}, found that ${y.exists} exist without being able to read what they are, could not confirm ${y.unconfirmed} and threw out ${y.excluded}.` : null; };

export function blueprintMarkdown(bp) {
  if (!bp) return "";
  const alternatives = bp.alternative_approaches, steps = bp.steps;
  return `## Blueprint\n\n${["goal", "objective", "pathway"].map(k => field(k, bp[k])).join("")}`
    + (filled(bp.selected_strategy) ? `### Selected strategy\n\n${isRecord(bp.selected_strategy) ? fields(bp.selected_strategy) : `${bp.selected_strategy}\n\n`}` : "")
    + field("assumptions", bp.assumptions)
    + (filled(alternatives) ? `### Alternatives considered\n\n${alternatives.map(a => (isRecord(a) ? `#### ${[a.id, a.name].filter(filled).join(" · ")}\n\n${fields(a, { first: ["thesis", "mechanism", "pros", "cons", "why_not_chosen"], skip: ["id", "name"] })}` : `- ${a}\n\n`)).join("")}` : "")
    + ["architecture", "phases", "scope", "invariants", "decision_points"].filter(k => filled(bp[k])).map(k => `### ${labelOf(k)}\n\n${isRecord(bp[k]) ? fields(bp[k]) : `${bullets(bp[k])}\n`}`).join("")
    + (filled(steps) ? `### Steps\n\n${steps.map(s => (isRecord(s) ? stepMarkdown(s) : `- ${s}\n\n`)).join("")}` : "")
    + ["success_criteria", "acceptance", "outcome_interpretation", "risk_register"].filter(k => filled(bp[k])).map(k => `### ${labelOf(k)}\n\n${isRecord(bp[k]) ? fields(bp[k]) : `${bullets(bp[k])}\n`}`).join("")
    + Object.entries(bp).filter(([k, v]) => !["goal", "objective", "pathway", "selected_strategy", "assumptions", "alternative_approaches", "architecture", "phases", "scope", "invariants", "decision_points", "steps",
      "success_criteria", "acceptance", "outcome_interpretation", "risk_register"].includes(k) && filled(v))
      // The operations of a refinement are the replayable record of it: the JSON export holds them. Here stands what they changed.
      .map(([k, v]) => `### ${labelOf(k)}\n\n${isRecord(v) ? fields(v, { skip: k === "refinement" ? ["operations"] : [] }) : Array.isArray(v) ? `${bullets(v)}\n` : `${v}\n\n`}`).join("");
}