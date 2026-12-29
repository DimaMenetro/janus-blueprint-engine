/**
 * JANUS STAGE STORE — durable Run / RunStage / RunAttempt persistence (Phase 3, extended in Phases 4 and 6).
 * A stage revision is created when its first attempt starts and settled exactly once; it is never rewritten after.
 * A revision may take several attempts (bounded retry); each attempt is settled exactly once.
 * Reads compose through runView, so the frontend and the engine share one durable truth.
 */
import { base44 } from "@/api/base44Client";
import { PROTOCOL, MODEL_POLICY, modelPolicySnapshot, stageModel } from "@/lib/janus/protocolRegistry";
import { ENGINE_VERSION, ORCHESTRATOR, STORAGE_MODEL, fingerprintInputs } from "@/lib/janus/stageModel";
import { composeRunView } from "@/lib/janus/runView";
import { joinDocuments, splitText } from "@/lib/janus/material";

const LIMIT = 1000;
const took = (write) => write?.updated === 1;

/** Run + every stage revision + every attempt, composed (historical Runs go through the legacy adapter). */
export async function loadRunView(runId) {
  const [run] = await base44.entities.Run.filter({ id: runId });
  if (!run) return null;
  const attached = run.documents?.length > 0;
  const [stages, attempts, parts] = await Promise.all([
    base44.entities.RunStage.filter({ run_id: runId }, "created_date", LIMIT),
    base44.entities.RunAttempt.filter({ run_id: runId }, "created_date", LIMIT),
    attached ? documentParts(runId) : [],
  ]);
  return composeRunView(attached ? { ...run, documents: joinDocuments(run.documents, parts) } : run, stages, attempts);
}

// ── Attached documents ─────────────────────────────────────────────
// Written once, before the run's first stage, and never changed: so a session reads a run's documents once.
const readParts = new Map();
async function documentParts(runId) {
  if (!readParts.has(runId)) {
    const parts = await base44.entities.RunDocument.filter({ run_id: runId }, "created_date", LIMIT);
    readParts.clear(); // the texts are large: only the run being looked at is kept
    readParts.set(runId, parts);
  }
  return readParts.get(runId);
}
/** What the Run lists of its documents: everything but the text. */
export const documentList = (documents = []) => documents.map((d, i) => ({ id: `D${i + 1}`, name: d.name, media_type: d.media_type, bytes: d.bytes, sha256: d.sha256,
  chars: d.text.length, parts: splitText(d.text).length, method: d.method, ...(d.pages ? { pages: d.pages } : {}), notes: d.notes || [] }));
/** Store the texts of a run that was just created. The run already lists them, so a text that did not arrive is noticed (material.documentGap). */
export async function storeDocuments(runId, documents = []) {
  for (const [i, d] of documents.entries()) {
    const parts = splitText(d.text);
    for (const [j, text] of parts.entries()) await base44.entities.RunDocument.create({ run_id: runId, document_id: `D${i + 1}`, part: j + 1, parts: parts.length, text });
  }
}

export const createRun = (data) => base44.entities.Run.create(data);
export const updateRun = (runId, patch) => base44.entities.Run.update(runId, patch);
export const readRun = async (runId) => (await base44.entities.Run.filter({ id: runId }))[0] || null;
export const runStatus = async (runId) => (await readRun(runId))?.status;
export const readAttempt = async (attemptId) => (await base44.entities.RunAttempt.filter({ id: attemptId }))[0];

/** The newest staged run that is still open — how a reloaded session finds work in progress. */
export async function findOpenStagedRun() {
  const [run] = await base44.entities.Run.filter(
    { storage_model: STORAGE_MODEL.staged, status: { $in: ["running", "cancel_requested"] } }, "-created_date", 1);
  return run || null;
}

/**
 * A REVISION FIXES ITS MODEL WHEN IT IS CREATED (provenance.model: { role, requested, effort }). The function that
 * makes the call reads it from this record and from nowhere else, so no retry, continuation or recovery of the
 * revision can change its substrate. `model` is what the engine resolved from the run's recorded allocation; a
 * caller that supplies none gets the default allocation's model for the stage's cognitive role. A revision is
 * never created without one: the function refuses a revision that records no model.
 */
export async function beginStage({ runId, stageKey, revision, dependsOn, templateVersion, prompt, origin, sources = [], refines, model }) {
  const fixed = model || stageModel(modelPolicySnapshot(), stageKey);
  return base44.entities.RunStage.create({
    run_id: runId, stage_key: stageKey, revision, status: "running",
    protocol_version: PROTOCOL.version, engine_version: ENGINE_VERSION, prompt_template_version: templateVersion,
    depends_on: dependsOn, input_fingerprint: await fingerprintInputs({ stageKey, templateVersion, dependsOn, prompt }),
    provenance: { origin, orchestrator: ORCHESTRATOR, model_policy: MODEL_POLICY.operational_model, ...(fixed ? { model: fixed } : {}), ...(sources.length ? { sources } : {}),
      // A substantive refinement: the exact Blueprint revision it refines, the evaluation it answers and its findings.
      ...(refines ? { refines } : {}) },
    started_at: new Date().toISOString(),
  });
}

/**
 * A DETERMINISTIC stage revision (the Blueprint assembly): computed by code from validated artifacts, so it is
 * recorded already settled, in ONE write. There is no running window to lose a session in, no model call and
 * therefore no attempt record: an attempt is a model call, and none was made.
 */
export async function recordDeterministicStage({ runId, stageKey, revision, dependsOn, templateVersion, origin, output, validation, method = "deterministic" }) {
  const now = new Date().toISOString();
  return base44.entities.RunStage.create({
    run_id: runId, stage_key: stageKey, revision, status: validation.valid ? "succeeded" : "failed",
    protocol_version: PROTOCOL.version, engine_version: ENGINE_VERSION, prompt_template_version: templateVersion,
    depends_on: dependsOn, input_fingerprint: await fingerprintInputs({ stageKey, templateVersion, dependsOn, prompt: `deterministic:${stageKey}` }),
    // `method`: "deterministic" (the same inputs always give this output) or "source_check" (code opened the web that day).
    provenance: { origin, orchestrator: ORCHESTRATOR, method, model_policy: "none — computed by code, no model call" },
    output, validation, started_at: now, completed_at: now,
    ...(validation.valid ? {} : { error_class: "schema_failure", error_message: `${stageKey}: ${validation.errors.join("; ")}` }),
  });
}

/** One attempt = at most one model call. It starts unclaimed; only the server can claim it, once. */
export const openAttempt = (stage, attemptNumber) => base44.entities.RunAttempt.create({
  run_id: stage.run_id, stage_id: stage.id, stage_key: stage.stage_key, attempt_number: attemptNumber, orchestrator: ORCHESTRATOR,
  model_policy: MODEL_POLICY.operational_model, outcome: "in_flight", claim_state: "unclaimed", retry_decision: "none",
  started_at: new Date().toISOString(),
});

/** Settle one attempt with its actual outcome. Elapsed time is telemetry only. */
export async function settleAttempt(attempt, { outcome, message, retryDecision = "none", settledBy = "session", endedAt = new Date().toISOString() }) {
  await base44.entities.RunAttempt.update(attempt.id, {
    outcome, retry_decision: retryDecision, settled_by: settledBy, ended_at: endedAt,
    ...(attempt.started_at ? { elapsed_ms: Date.parse(endedAt) - Date.parse(attempt.started_at) } : {}),
    ...(outcome === "succeeded" ? {} : { error_message: message }),
  });
}

/**
 * Close an attempt the server never claimed, in one conditional write. If it succeeds, no model call was made
 * for the attempt and none can be: the server's claim needs the same unclaimed state and now cannot get it.
 * If it does not, the server holds the claim and the outcome is whatever the server records.
 */
export const voidAttempt = async (attemptId, { settledBy = "recovery", message = "No model call was made for this attempt" } = {}) =>
  took(await base44.entities.RunAttempt.updateMany(
    { id: attemptId, claim_state: "unclaimed", outcome: "in_flight" },
    { $set: { claim_state: "void", outcome: "not_started", settled_by: settledBy, ended_at: new Date().toISOString(), error_message: message } }));

/**
 * Initiate an explicit revision-producing operation (a re-run, a re-evaluation) on a staged run, in ONE conditional
 * write: the run's epoch goes from n to n+1 only if it is still n and the run is still in `status`. Of two
 * initiations from the same durable state, exactly one takes it; the other starts nothing.
 */
export const claimInitiation = async (runId, { epoch, status, patch = {} }) => took(await base44.entities.Run.updateMany(
  { id: runId, status, graph_epoch: epoch === 0 ? { $in: [0, null] } : epoch }, { $set: { graph_epoch: epoch + 1, ...patch } }));

/** Free the run's execution slot if this settled attempt still holds it. Conditional, so it can only free its own. */
export const releaseSlot = (runId, attemptId) =>
  base44.entities.Run.updateMany({ id: runId, active_attempt_id: attemptId }, { $set: { active_attempt_id: "" } });

/**
 * Settle a revision once and return the settled record.
 *  - succeeded: the validated artifact;
 *  - failed: settled failure evidence. A parsed artifact that failed mandatory validation is kept on the FAILED
 *    revision, with its validation errors, for diagnosis only — a failed revision is never read as cognition;
 *  - cancelled (`notStarted`): no model call was ever made for this revision. That is not a failure of the stage.
 *  - cancelled (`lost`): a call succeeded but its artifact was never recorded anywhere. Not a success (there
 *    is no artifact) and not a provider failure (the provider did not fail).
 */
export async function settleStage(stage, { output, validation, evidence, message, notStarted, lost }) {
  const completed_at = new Date().toISOString();
  const patch = notStarted ? { status: "cancelled", error_class: "not_started", error_message: notStarted, completed_at }
    : lost ? { status: "cancelled", error_class: "artifact_not_recorded", error_message: lost, completed_at }
    : evidence ? { status: "failed", error_class: evidence, error_message: message, completed_at, ...(validation ? { output, validation } : {}) }
    : { status: "succeeded", output, validation, completed_at };
  await base44.entities.RunStage.update(stage.id, patch);
  return { ...stage, ...patch };
}
// A revision is settled only from an outcome that actually exists: one this session awaited, one the server
// recorded, or the proof that no call was made. Nothing here settles anything because time passed.