// Lossless export utilities — reconstructs full data from the durable run view
// (stage revisions for staged runs, the legacy adapter for historical Runs).
// Never relies on the truncated raw_json or render_md caches stored on the Run.
// Both exports begin with how the result stands (runRecord.standingOf): who wrote it, whether it is released, what is open.

import { PROTOCOL } from "@/lib/janus/protocolRegistry";
import { QUALIFICATION_KEY } from "@/lib/janus/stageModel";
import { stageLabel } from "@/lib/janus/executionState";
import { domainsMarkdown } from "./promptUtils";
import { blueprintMarkdown, pipelineMarkdown, researchMarkdown, sourceTally } from "@/lib/janus/blueprintMarkdown";
import { fields, filled } from "@/lib/janus/recordMarkdown";
import { AI_NOTICE, handlesOf, carriedIn, standingOf, titleOf } from "@/lib/janus/runRecord";

/** Provenance travels with the artifact: every revision, its exact dependencies, its fingerprint, the model and what answered. */
const lineageExport = (view) => view.lineage.map(s => ({
  id: s.id, stage_key: s.stage_key, revision: s.revision, status: s.status,
  lineage_state: s.lineage_state, stale: s.stale, depends_on: s.depends_on || [],
  dependency_basis: s.dependency_basis || "recorded", input_fingerprint: s.input_fingerprint || null,
  prompt_template_version: s.prompt_template_version || null, engine_version: s.engine_version || null,
  started_at: s.started_at || null, completed_at: s.completed_at || null, error_class: s.error_class || null,
  model: s.provenance?.model || null, method: s.provenance?.method || null,
  calls: (view.attempts?.[s.id] || []).map(a => ({ attempt: a.attempt_number, outcome: a.outcome, ...(a.model_call ? { requested_model: a.model_call.requested_model, effective_model: a.model_call.effective_model, finish_reason: a.model_call.finish_reason, usage: a.model_call.usage } : {}) })),
}));

/** Full-fidelity JSON export from the durable view. */
export function reconstructFullJson(view) {
  const { run, artifacts, storage } = view;
  const has = (o) => Object.keys(o || {}).length > 0;
  return JSON.stringify({
    _meta: {
      notice: AI_NOTICE,
      protocol: `${PROTOCOL.id} v${PROTOCOL.version}`,
      protocol_edition: PROTOCOL.edition,
      registry_schema_version: PROTOCOL.registry_schema_version,
      run_protocol_version: run.protocol_version || "unrecorded (historical run)",
      engine_version: run.engine_version || null,
      storage_model: storage,
      run_id: run.id,
      query_text: run.query_text,
      execution_mode: run.execution_mode,
      output_mode: run.output_mode,
      blueprint_level: run.blueprint_level,
      novelty_dial: run.novelty_dial,
      refresh_enabled: run.refresh_enabled,
      status: run.status,
      created_date: run.created_date,
      updated_date: run.updated_date,
      model_policy: run.model_policy_snapshot || null,
    },
    _standing: standingOf(view),
    ...artifacts,
    // The reasoning behind the Blueprint (Phase 9): brief, candidates, decision, plan stages, assembled draft, self-critique.
    ...(has(view.pipeline) ? { _blueprint_reasoning: view.pipeline } : {}),
    // A live Refresh: what was asked, what each researcher found, which sources code admitted or threw out.
    ...(has(view.research) ? { _research: view.research } : {}),
    ...(view.stageInfo[QUALIFICATION_KEY]?.active ? { _evaluation: view.stageInfo[QUALIFICATION_KEY].active.output } : {}),
    ...(run.documents?.length ? { _documents: run.documents } : {}),
    _lineage: lineageExport(view),
  }, null, 2);
}

const cell = (v) => String(v ?? "").replace(/\|/g, "\\|").replace(/\s+/g, " ");
const table = (head, rows) => `| ${head.join(" | ")} |\n|${head.map(() => "---").join("|")}|\n${rows.map(r => `| ${r.map(cell).join(" | ")} |`).join("\n")}\n\n`;

/** How the result stands, before anything it says. */
export function standingMarkdown(view, standing = standingOf(view)) {
  const s = standing, tally = sourceTally(view.research);
  return `## How this result stands\n\n**${s.label}**\n\n${AI_NOTICE} ${s.authors.length ? `${s.authors.map(a => `${a.model} (${a.stages.length} stage${a.stages.length === 1 ? "" : "s"}; ${a.note})`).join("; ")}.` : "The models were not recorded."}`
    + `${s.criteria ? ` ${s.criteria.met} of ${s.criteria.of} quality criteria are met.` : ""}${s.refinement?.cycles ? ` Refined ${s.refinement.cycles} time${s.refinement.cycles === 1 ? "" : "s"} after evaluation, of at most ${s.refinement.most}.` : ""}${tally ? ` ${tally}` : ""}\n\n`
    + (s.open.length ? `**Open, unverified or objected to**\n\n${s.open.map(o => `- *${o.kind}:* ${o.text}`).join("\n")}\n\n` : "")
    + (s.criteria ? `**Quality criteria**\n\n${table(["Criterion", "Verdict", "Decided by", "Why"], s.criteria.list.map(c => [c.standard, c.verdict || "no verdict", c.method === "critique" ? "independent evaluation" : "code", c.reasons.join(" ")]))}` : "")
    + (s.evaluation ? `**What the independent evaluator recorded**\n\n${fields(s.evaluation)}` : "");
}
/** The way back from the advice to the plan: where each Actus recommendation is carried out. */
function recommendationsMarkdown(artifacts) {
  const known = handlesOf(artifacts), at = carriedIn(artifacts.blueprint), recs = (artifacts.actus?.recommendations || []).filter(r => at[r.id]);
  return recs.length ? `## Where the recommendations are carried out\n\n${table(["Recommendation", "Step", "Substeps that carry it out"], recs.flatMap(r => at[r.id].map(x => [`${r.id}: ${known[r.id].text}`, `${x.step}: ${x.title}`, x.substeps.join("; ") || "cited by the step"])))}` : "";
}

/** Full-fidelity markdown regenerated from the durable view at export time. */
export function reconstructFullMarkdown(view) {
  const { run, artifacts, storage } = view, standing = standingOf(view);
  const head = { protocol: `${PROTOCOL.id} v${PROTOCOL.version} (${PROTOCOL.edition})`, run_id: run.id, storage, title: JSON.stringify(titleOf(run)), release: JSON.stringify(standing.label), mode: run.execution_mode || "standard", output: run.output_mode,
    blueprint_level: run.blueprint_level, novelty: run.novelty_dial, refresh: run.refresh_enabled, status: run.status, date: run.created_date };
  const documents = run.documents || [];
  return `---\n${Object.entries(head).filter(([, v]) => filled(v) || typeof v === "boolean").map(([k, v]) => `${k}: ${v}`).join("\n")}\n---\n\n# ${titleOf(run)}\n\n`
    + standingMarkdown(view, standing)
    + blueprintMarkdown(artifacts.blueprint)
    + recommendationsMarkdown(artifacts)
    + domainsMarkdown(artifacts)
    + pipelineMarkdown(view.pipeline)
    + researchMarkdown(view.research)
    + `## What was asked\n\n${String(run.query_text ?? "").split("\n").map(l => `> ${l}`).join("\n")}\n\n`
    + (documents.length ? `### Attached documents\n\n${table(["Document", "Read as", "Characters", "Fingerprint of the file (sha256)"], documents.map(d => [`${d.id}: ${d.name}`, d.method, d.chars, d.sha256]))}Their full text is in the JSON export.\n\n` : "")
    + (standing.historical ? "" : `## Versions\n\n${table(["Stage", "Version", "State", "Model asked for", "Answered by"], view.lineage.map(s => {
      const call = (view.attempts?.[s.id] || []).filter(a => a.model_call?.effective_model).pop()?.model_call;
      return [stageLabel(s.stage_key), `r${s.revision}`, s.stale ? `${s.lineage_state}, stale` : s.lineage_state, s.provenance?.model?.requested || "none (computed by code)", call?.effective_model || ""];
    }))}`);
}