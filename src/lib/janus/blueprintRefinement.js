/**
 * JANUS REFINEMENT BY OPERATIONS — from what the model states to the Blueprint that is stored (pure, no I/O).
 * The model returns operations against a base (blueprintSpecs). This file applies them through the one operation
 * algebra (blueprintEdits), recomputes what code decides (confidence, the audit, what changed, which requirement was
 * weakened) and writes the refinement record. Nothing the model says about its own changes is taken as evidence.
 *
 * ACCEPTED WORK IS ABSORBING. What code could accept is kept across the attempts of a revision: the operations it
 * applied, the findings that were declined with a reason, and what the first answer said about the draft before it
 * changed anything. A retry supplies only what is still missing, on top of them. With a chance p that one repair is
 * stated correctly, a refinement of k repairs used to need all of them right in the same answer (p^k, tried three
 * times from zero). Now each needs to be right once in three tries, 1 − (1−p)^3, independently of the others. What is
 * kept is read back from the recorded answers, so an interrupted session continues from the same place.
 */
import { OPERATIONS_METHOD, applyOperations, sameOperation, findingsOf } from "@/lib/janus/blueprintEdits";
import { BP, BLUEPRINT_SCHEMA, planErrors, dependenceErrors, unanswered } from "@/lib/janus/blueprintPipeline";
import { blueprintAudit, stepTrace, traceIndex } from "@/lib/janus/qualification";
import { auditIds } from "@/lib/janus/blueprintSpecs";
import { composeArtifacts } from "@/lib/janus/runView";
import { CONFIG_INPUT } from "@/lib/janus/stageModel";

const arr = (v) => (Array.isArray(v) ? v : []);
const said = (s) => typeof s === "string" && /[\p{L}\p{N}]/u.test(s);
const CARRIED = ["implemented", "integrated"];
const label = (op) => `${op?.op ?? "?"} ${op?.at ?? "?"}${op?.to ? ` → ${op.to}` : ""}`;

/** Whether a parsed answer of the final stage states operations (and not a whole Blueprint, as artifacts before it do). */
export const statesOperations = (output, inputs) => !!inputs?.[BP.assembly]?.blueprint && (Array.isArray(output?.operations) || Array.isArray(output?.declined)) && !output.steps;

/**
 * Each step's confidence, set by code. A step whose citations an operation changed takes exactly the weakest
 * confidence of what it now cites; one that was not touched is only ever lowered to it, as at assembly.
 */
function withConfidence(blueprint, base, idx) {
  const was = Object.fromEntries(arr(base.steps).map(s => [s.step, [...arr(s.derived_from)].sort().join("|")]));
  return { ...blueprint, steps: arr(blueprint.steps).map(s => {
    const changed = was[s.step] !== [...arr(s.derived_from)].sort().join("|");
    const { effective } = stepTrace(changed ? { ...s, confidence: undefined } : s, idx);
    return effective && effective !== s.confidence ? { ...s, confidence: effective } : s;
  }) };
}

/**
 * The operations of an answer that are new. One that code already keeps is not a mistake and is not applied twice: the
 * change stands. When it is sent again to name the finding it answers, the kept operation gains that finding.
 */
function onlyNew(operations, kept, findings) {
  const held = kept.map(k => ({ ...k })), fresh = [];
  arr(operations).forEach((operation, i) => {
    const twin = held.find(k => sameOperation(k, operation));
    if (!twin) { fresh.push({ operation, number: i + 1 }); return; }
    const named = [...new Set([...findingsOf(twin), ...findingsOf(operation).filter(f => findings.has(f))])];
    if (named.length) twin.findings = named;
  });
  return { held, fresh };
}

/**
 * Apply one answer on top of what earlier answers of this revision established (`prior`: { kept, declined, assessment,
 * summary }). `last`: no further attempt will follow, so what is left over that does not invalidate the Blueprint is
 * recorded on it instead of being asked for again.
 * Returns { blueprint, errors, progress }: `errors` empty means the Blueprint can be settled; `progress` is the `prior`
 * of the next attempt, with what was changed so far.
 *   must    a finding nobody answered, a requirement weakened without a reason, a plan that no longer holds together:
 *           the Blueprint is not settled with any of these, on any attempt;
 *   wanted  an operation that could not be applied, a new citation without its dependence, an audit item an operation
 *           claimed to repair and did not: asked for again while an attempt remains, afterwards recorded (not_applied,
 *           still_open). The code-judged criteria of the qualification read the same facts, so nothing recorded here
 *           is thereby released.
 */
export function realizeRefinement(answer, inputs, { prior = null, last = false } = {}) {
  const base = inputs[BP.assembly].blueprint, findings = arr(inputs[BP.critique]?.findings), brief = inputs[BP.brief];
  const artifacts = composeArtifacts(Object.fromEntries(Object.entries(inputs).filter(([k, v]) => !k.startsWith("@") && v).map(([k, output]) => [k, { output }])));
  const idx = traceIndex(artifacts), auditable = auditIds(inputs[BP.assembly].audit);
  const known = new Set([...findings.map(f => f.id), ...auditable]);
  const { held, fresh } = onlyNew(answer.operations, arr(prior?.kept), known);
  const applied = applyOperations(base, [...held, ...fresh.map(f => f.operation)], {
    schema: BLUEPRINT_SCHEMA,
    handles: idx.size ? new Set(idx.keys()) : undefined,
    requirements: brief ? new Set(arr(brief.requirements).map(r => r.id)) : undefined,
    findings: known,
  });
  const refused = applied.refused.map(r => ({ ...r, number: fresh[r.number - held.length - 1]?.number ?? r.number }));
  const blueprint = withConfidence(applied.blueprint, base, idx);
  const cites = (id) => applied.changes.filter(c => String(c.finding || "").split(/\s*,\s*/).includes(id));

  const declined = Object.fromEntries([...arr(prior?.declined), ...arr(answer.declined)].filter(d => known.has(d?.finding) && said(d.reason)).map(d => [d.finding, { finding: d.finding, reason: d.reason }]));
  const dispositions = findings.map(f => {
    const by = cites(f.id);
    return by.length ? { finding: f.id, action: "resolved", change: by.map(c => `${c.path}: ${c.what}`).join("; ") }
      : declined[f.id] ? { finding: f.id, action: "declined", reason: declined[f.id].reason } : null;
  });
  const must = findings.filter((_, i) => !dispositions[i]).map(f => unanswered(f.id));

  // A requirement the draft carried and this Blueprint no longer does: computed from the two, never asked.
  const now = Object.fromEntries(arr(blueprint.requirement_dispositions).map(d => [d.requirement, d.disposition]));
  const scope_changes = arr(base.requirement_dispositions).filter(d => CARRIED.includes(d.disposition) && !CARRIED.includes(now[d.requirement])).map(d => ({
    requirement: d.requirement, what: `${d.disposition} → ${now[d.requirement]}`,
    reason: applied.changes.filter(c => c.path.startsWith(`requirement_dispositions[${d.requirement}]`)).map(c => c.reason).filter(Boolean).join("; "),
  }));
  scope_changes.filter(c => !c.reason).forEach(c => must.push(`requirement ${c.requirement} went from ${c.what}: say in the operation's "why" which gate or evidence demands it`));
  must.push(...planErrors(blueprint));

  const cited = Object.fromEntries(arr(base.steps).map(s => [s.step, new Set(arr(s.derived_from))]));
  const undeclared = dependenceErrors(blueprint.steps, (step, id) => !cited[step]?.has(id));
  const said_of = (f) => `${f.criterion.replace(/_/g, " ")}: ${f.detail}`;
  const audit = blueprintAudit(inputs[CONFIG_INPUT] || {}, { ...artifacts, blueprint }, brief).findings.map(said_of);
  // A repair that was claimed and is not one: an audit item an operation names, which code still finds afterwards.
  const unrepaired = arr(inputs[BP.assembly].audit?.findings).map((f, i) => ({ id: auditable[i], text: said_of(f) })).filter(x => cites(x.id).length && audit.includes(x.text));
  const reason = (r) => `operation ${r.number} (${label(r.operation)}): ${r.reason}`;
  const wanted = [...refused.filter(r => !r.idle).map(reason), ...undeclared, ...unrepaired.map(x => `${x.id} is still there after the operations that name it — ${x.text}`)];
  const open = [...undeclared, ...audit];
  // Another call is asked for only by what this stage left undone. Two things buy none by themselves and are only told
  // to a retry that happens anyway: an operation that asked for what is already so, and an audit item nobody claimed
  // to repair, which may rest on cognition this stage cannot supply. Both stay on the record.
  const errors = must.length || (wanted.length && !last)
    ? [...must, ...wanted, ...refused.filter(r => r.idle).map(reason), ...audit.filter(a => !unrepaired.some(x => x.text === a)).map(a => `code still finds — ${a}`)] : [];

  const assessment = said(prior?.assessment) ? prior.assessment : answer.assessment; // made before anything was changed
  const summary = [...new Set([prior?.summary, answer.summary].filter(said))].join("\n\n");
  return {
    errors,
    progress: { kept: applied.accepted, declined: Object.values(declined), changes: applied.changes, assessment, summary },
    blueprint: { ...blueprint, refinement: {
      method: OPERATIONS_METHOD, ...(said(assessment) ? { assessment } : {}), ...(summary ? { summary } : {}),
      dispositions: dispositions.filter(Boolean), scope_changes,
      changes: applied.changes.map(({ removal: _r, ...c }) => c),
      removals: applied.changes.filter(c => c.removal).map(c => ({ path: c.path, reason: c.reason })),
      operations: applied.accepted,
      ...(refused.length ? { not_applied: refused.map(r => ({ operation: label(r.operation), reason: r.reason })) } : {}),
      ...(open.length ? { still_open: open } : {}),
    } },
  };
}