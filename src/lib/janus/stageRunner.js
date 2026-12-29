/**
 * JANUS STAGE RUNNER — one durable LLM stage: begin → attempt → settle → (bounded retry) → settle the revision.
 * The only place Janus requests a model call. The call itself runs server-side, in the `invokeJanusStage`
 * backend function, which accepts a stage this user owns plus its compiled prompt and forwards the prompt only.
 * That function is the single owner of the call (Phase 6): it takes the run's execution slot, claims the
 * stage's one open attempt, and records the settled outcome on the attempt.
 * Completion-oriented: Janus adds no deadline and waits for the call to settle. Elapsed time is telemetry only.
 * `invokeJanusStage` is an INTERIM secure transport: the platform ends a function request at 5 minutes. That
 * ceiling is a known limitation, not a Janus inference deadline — the production orchestration path must
 * carry legitimately longer cognition.
 *
 * EVIDENCE RULE. An attempt is settled only from one of:
 *   (a) what the function itself stated about the call (its result, or its failure class);
 *   (b) what the function recorded on the attempt (`transport`);
 *   (c) proof that no call was made: the attempt was closed while still unclaimed, in one conditional write.
 * Anything else is UNKNOWN: an HTTP error the function did not author, a request that returned abnormally, a
 * lost response, a claimed attempt with no record. An unknown outcome is unresolved — the call may still be
 * alive. Nothing is settled, nothing is retried, nothing replaces it, and the run's slot stays taken.
 * No failure class is ever inferred here; a class reaches an attempt only through (a) or (b).
 * Model policy: the request names a stage and carries its prompt, never a model. The function reads the model the
 * stage revision was fixed to when it was created (stageStore.beginStage) and records, with the outcome, what the
 * Gateway reported back (`model_call`: the model that answered, why generation stopped, usage).
 */
import { base44 } from "@/api/base44Client";
import { validateJanusOutput } from "@/components/janus/janusSchema";
import { beginStage, openAttempt, settleAttempt, settleStage, readAttempt, voidAttempt, releaseSlot, runStatus, readRun } from "@/lib/janus/stageStore";
import { classifyParseError, parseKeyOf, QUALIFICATION_KEY, STORAGE_MODEL } from "@/lib/janus/stageModel";
import { QUALITY_CRITERIA, criterionApplies, retryDecision, stageIntegrity, OUTPUT_TRUNCATED, RETRY_POLICY } from "@/lib/janus/lifecycleContract";
import { withCorrection } from "@/lib/janus/stageCompiler";
import { continuationOf, continuableFor } from "@/lib/janus/executionState";
import { BP } from "@/lib/janus/blueprintPipeline";
import { flatArtifact, quotedIn } from "@/lib/janus/quotes";
import { flatMaterial } from "@/lib/janus/material";
import { statesOperations, realizeRefinement } from "@/lib/janus/blueprintRefinement";
import { RF, withCitedEvidence } from "@/lib/janus/refreshPipeline";
import { acceptResearch, acceptsByEntry } from "@/lib/janus/refreshAcceptance";

const STAGE_FUNCTION = "invokeJanusStage";
const SOURCE_FUNCTION = "checkJanusSources";
const SOURCES_PER_REQUEST = 20;
const DOCUMENT_FUNCTION = "readJanusDocument";
const NOT_STARTED = "not_started";
const CANCEL_STATES = ["cancel_requested", "cancelled"];
// A revision can be left waiting for its next attempt only where an operator action can still continue it
// (executionState.continuableFor): a run stage on an open staged run; the quality evaluation on a completed one.
// A cancelled or cancelling run schedules nothing further, and a historical Run is read-only: on those, and on a
// run that no action can reach, the revision is settled from its last actual call.

/**
 * Ask the function to make the call for a stage's open attempt. Resolves with the model's result.
 * Rejects with the function's own message; the error also carries what the function stated, if anything:
 *   evidence  "not_started" (it refused before any call) | a failure class (the call settled as a failure) |
 *             null (the function stated nothing — the outcome is not known from this response)
 *   reason    why it refused, when it did
 */
export const callLLM = async (stageId, prompt) => (await requestCall(stageId, prompt)).result;
/** What the Gateway lists as callable chat models. Reads a catalog through the same function: no model runs. */
export const gatewayCatalog = async () => (await base44.functions.invoke(STAGE_FUNCTION, { check: "catalog" })).data;
/** The text of an attached file the browser cannot read by itself (Word, PDF, HTML). No model runs and nothing is stored. */
export async function readDocumentFile(base64) {
  try { return (await base44.functions.invoke(DOCUMENT_FUNCTION, { data: base64 })).data; } catch (err) {
    throw new Error(typeof err?.response?.data?.error === "string" ? err.response.data.error : "The file could not be read: the server did not answer.");
  }
}
/**
 * Open every address the research reported and learn what each one is (refreshPipeline.admitEvidence). No model runs, nothing
 * is billed and nothing is written, so a check that could not be completed may simply be repeated. Rejects when a request
 * fails: half a check is no check.
 */
export async function checkSources(sources) {
  const results = [];
  let checkedAt = new Date().toISOString();
  for (let i = 0; i < sources.length; i += SOURCES_PER_REQUEST) {
    const batch = sources.slice(i, i + SOURCES_PER_REQUEST);
    const { data } = await base44.functions.invoke(SOURCE_FUNCTION, { sources: batch });
    if (data?.results?.length !== batch.length) throw new Error("the source check returned an incomplete answer");
    batch.forEach((s, j) => results.push({ ...data.results[j], url: s.url, title: s.title }));
    checkedAt = data.checked_at || checkedAt;
  }
  return { results, checkedAt };
}
/** The call, with what the function reported about it: { result, call } (`call` = the attempt's model_call record). */
async function requestCall(stageId, prompt) {
  try {
    const { data } = await base44.functions.invoke(STAGE_FUNCTION, { stage_id: stageId, prompt });
    return { result: data.result, call: data.model_call || null };
  } catch (err) {
    // Keep the server's failure evidence, not the transport wrapper's generic text.
    const body = err?.response?.data;
    const detail = body?.error;
    throw Object.assign(new Error(typeof detail === "string" ? detail : err?.message || String(err)), {
      evidence: typeof body?.evidence === "string" ? body.evidence : null,
      reason: typeof body?.reason === "string" ? body.reason : null,
    });
  }
}

/** The outcome the function recorded on an attempt — evidence (b). */
const recordedTransport = (attempt) => (attempt.transport.state === "returned"
  ? { state: "returned", result: attempt.response_text, call: attempt.model_call || null }
  : { state: "failed", evidence: attempt.transport.evidence, message: attempt.transport.message });

/**
 * Make the one call for `attempt` and report what is actually known about it:
 *   returned | failed        the call settled — stated by the function (a) or read from its record (b)
 *   not_started              no call was made, and none can be: the attempt is closed (c)
 *   unknown                  none of the above. The call may be alive.
 */
async function attemptCall(stage, attempt, prompt) {
  let said;
  try { return { state: "returned", ...(await requestCall(stage.id, prompt)) }; } catch (err) { said = err; }
  if (said.evidence && said.evidence !== NOT_STARTED) return { state: "failed", evidence: said.evidence, message: said.message };

  // The function refused, or stated nothing at all. Neither is taken on trust: "no call was made" is only
  // established by closing the attempt while it is still unclaimed. If that write does not take, the attempt
  // is claimed — a call exists or existed — and the only remaining evidence is the function's record.
  const refused = said.evidence === NOT_STARTED;
  const message = refused ? said.message : "The request did not reach the function, so no call was made for this attempt";
  if (await voidAttempt(attempt.id, { settledBy: "session", message })) return { state: NOT_STARTED, reason: refused ? said.reason : "never_claimed", message };
  const now = await readAttempt(attempt.id);
  return now?.transport ? recordedTransport(now) : { state: "unknown" };
}

export function parseLLMResponse(result, expectedKey) {
  let data;
  if (typeof result === "string") {
    const jsonMatch = result.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return { error: `${expectedKey}: No JSON found in string response` };
    data = JSON.parse(jsonMatch[0]);
  } else {
    data = result;
  }
  if (data && data[expectedKey]) return { data: data[expectedKey] };
  if (data && typeof data === "object" && Object.keys(data).length > 0) return { data };
  return { error: `${expectedKey}: Missing key in response` };
}

/**
 * THE EVALUATOR'S EVIDENCE (2026-12-29). A judge is only as independent as what it looked at. So it makes its own census of
 * what the operator asked for, from the query, and every verdict names the words it rests on. Code looks the words up:
 * a quotation found in neither the Blueprint nor the query is not evidence, and the evaluation is asked for again.
 */
const CENSUS_STATES = ["yes", "partly", "deferred", "no"];
function evaluationEvidenceErrors(output, inputs) {
  const e = [], query = inputs?.["@config"]?.queryText, blueprint = inputs?.blueprint;
  const inQuery = query ? flatMaterial(inputs["@config"]) : null, // the query and every document attached to it
     anywhere = query && blueprint ? [...inQuery, ...flatArtifact(blueprint)] : null;
  const census = Array.isArray(output?.census) ? output.census : [];
  if (!census.length) e.push("qualification.census: list what the operator asks for, from the query itself, each with the words it rests on");
  census.forEach((c, i) => {
    if (!c?.obligation || !CENSUS_STATES.includes(c?.carried)) e.push(`qualification.census[${i}]: needs obligation, and carried as exactly one of ${CENSUS_STATES.map(s => `"${s}"`).join(" | ")}`);
    if (inQuery && !quotedIn(c?.quote, inQuery)) e.push(`qualification.census[${i}].quote: these words are not in the operator's query. Quote it exactly`);
  });
  if (!output?.first_reading) e.push("qualification.first_reading: missing");
  Object.entries(output?.verdicts || {}).forEach(([id, v]) => {
    if (!v?.quote) e.push(`qualification.verdicts.${id}.quote: the words the verdict rests on are missing`);
    else if (anywhere && !quotedIn(v.quote, anywhere)) e.push(`qualification.verdicts.${id}.quote: these words are in neither the Blueprint nor the query. Quote exactly what the verdict rests on`);
  });
  return e;
}

/**
 * `inputs` (stage key → the output this revision was compiled from) lets references into another artifact be
 * checked; without it only the artifact's own integrity is.
 */
export function validateStageOutput(stageKey, output, { inputs, settling = false } = {}) {
  if (stageKey === QUALIFICATION_KEY) {
    // Every applicable critique criterion needs a verdict and its evidence. Whether the verdict counts is the contract's call.
    const errors = QUALITY_CRITERIA.filter(c => c.method === "critique" && criterionApplies(c)).flatMap(c => {
      const v = output?.verdicts?.[c.id];
      return typeof v?.verdict === "string" && v.reason ? [] : [`qualification.verdicts.${c.id}: verdict and reason required`];
    });
    // The evaluator's findings on the difference between what was submitted and what came back (Phase 9). The code
    // holds its criterion answers to them (qualification.deriveQualification), so they are mandatory output.
    ["intellectual_surplus", "input_restatement", "substantive_errors"].filter(f => !Array.isArray(output?.[f])).forEach(f => errors.push(`qualification.${f}: a list is required (it may be empty)`));
    if (!["yes", "partly", "no"].includes(output?.objective_preservation?.preserved)) errors.push('qualification.objective_preservation.preserved: exactly one of "yes" | "partly" | "no" is required');
    if (settling) errors.push(...evaluationEvidenceErrors(output, inputs));
    return { validator: "qualification-verdicts", valid: errors.length === 0, errors };
  }
  if (stageKey.startsWith("intersection:")) {
    const errors = stageIntegrity(stageKey, output);
    return { validator: "intersection-fields", valid: errors.length === 0, errors };
  }
  const { errors } = validateJanusOutput({ [stageKey]: output }, [stageKey]);
  // STAGE INTEGRITY (lifecycleContract §5b): an output is not valid because it parses and has the right types. What
  // a later stage relies on must hold now — the final Synthesis in full (plan §14 steps 9–11), a claim's logical
  // dependencies resolving to claims, a recommendation citing real claims, a Blueprint with its mandatory parts.
  // A violation is invalid mandatory output (schema_failure, bounded retry) and nothing is built on it. The same
  // function decides at consumption and at completion.
  // `settling`: the output is being settled under today's contract, so the parts that contract asks for are required.
  errors.push(...stageIntegrity(stageKey, output, { inputs, settling }));
  return { validator: "janusSchema", valid: errors.length === 0, errors };
}

/**
 * Settled-outcome classifier (plan §12.2): a SETTLED transport → the attempt's actual outcome.
 * A failed call keeps the class the function gave it. A returned call is parsed and validated here.
 */
export function resolveTransport(stageKey, t, integrity, { call: n = 1, partial = null } = {}) {
  // `partial`: what earlier calls of this revision established and this one builds on (a refinement's kept operations
  // and declined findings; what a research stage already found). A call that adds nothing to it — it failed, it was cut off, it could not be read — leaves
  // it as it was.
  const res = resolveCall(stageKey, t, integrity, n, partial);
  return res.partial || !partial ? res : { ...res, partial };
}
function resolveCall(stageKey, t, integrity, n, partial) {
  if (t.state === "failed") return { outcome: t.evidence, message: `LLM call failed — ${t.message}` };
  const parseKey = parseKeyOf(stageKey);
  let parsed;
  try { parsed = parseLLMResponse(t.result, parseKey); } catch (e) { parsed = { unreadable: `Parse error — ${e.message}` }; }
  const said = parsed.error ? parsed.error.replace(`${parseKey}: `, "") : null;
  // AN ANSWER CUT OFF AT THE OUTPUT LIMIT is not a malformed answer (lifecycleContract.OUTPUT_TRUNCATED). The
  // evidence is the provider's own finish reason, recorded by the function with the call. When the answer cannot be
  // read as a JSON object at all — including when the whole limit was spent before any of it was produced — the
  // revision is settled on this ONE call: the same request would be cut off again, and it is not bought again.
  // An answer that IS a complete JSON object is whole whatever the finish reason says, and is validated as usual.
  const unreadable = parsed.unreadable || (said && classifyParseError(parsed.error) === "parse_failure" ? said : null);
  if (unreadable && t.call?.finish_reason === "length") {
    const limit = t.call.max_output_tokens ? ` of ${t.call.max_output_tokens} tokens` : "";
    const none = !String(t.result ?? "").trim();
    return { outcome: OUTPUT_TRUNCATED, message: `The answer was cut off at the call's output limit${limit} (finish reason: length)${none ? ", before any of it was produced" : ""}. The same request would be cut off again, so it is not repeated: this stage's answer does not fit one call as it is asked for.` };
  }
  if (parsed.unreadable) return { outcome: "parse_failure", message: parsed.unreadable };
  if (parsed.error) return { outcome: classifyParseError(parsed.error), message: said };
  // ONE REPRESENTATION (Phase 9). The artifact that is validated is the artifact that is stored: the schema's
  // documented normalizations (a step number or dependency written as "2" → 2, "medium" → "med", "Probable" →
  // "Contested") are applied once, here. Before, validation ran on the normalized copy and the raw one was stored,
  // so a dependency the validator accepted as step 2 was later read as the string "2" and reported unresolved.
  // The model's exact response stays on the attempt (response_text).
  // A REFINEMENT BY OPERATIONS: the answer says what must change and code makes the Blueprint out of it (the exact
  // answer stays on the attempt). What is validated and stored is the Blueprint, like for every other stage.
  const byOperations = stageKey === BP.final && statesOperations(parsed.data, integrity);
  const made = byOperations ? realizeRefinement(parsed.data, integrity, { prior: partial, last: n >= RETRY_POLICY.max_attempts_per_stage }) : null;
  // A RESEARCH ANSWER is accepted entry by entry: what is usable is kept across attempts, so no search is bought twice.
  const accepted = acceptsByEntry(stageKey) ? acceptResearch(stageKey, parsed.data, integrity, partial?.research) : null;
  const read = normalizeStageOutput(stageKey, made ? made.blueprint : accepted ? accepted.artifact : parsed.data);
  // An assimilated live Refresh carries the evidence it cites, put there by code from the checked record.
  const data = stageKey === RF.final && integrity?.[RF.sources] ? withCitedEvidence(read, integrity[RF.sources]) : read;
  const validation = validateStageOutput(stageKey, data, { inputs: integrity, settling: true });
  if (made?.errors.length) Object.assign(validation, { valid: false, errors: [...new Set([...made.errors, ...validation.errors])] });
  if (accepted && !validation.valid) validation.errors.push(...accepted.refused);
  const progress = made ? { partial: { ...made.progress, errors: validation.errors } } : accepted ? { partial: { research: accepted.artifact, stageKey, errors: validation.errors } } : {};
  // Parsed but invalid is settled failure evidence (plan §12.2), never successful cognition.
  if (!validation.valid) {
    const shown = validation.errors.slice(0, 5).join("; ") + (validation.errors.length > 5 ? ` (+${validation.errors.length - 5} more)` : "");
    return { outcome: "schema_failure", message: `Output failed mandatory validation — ${shown}`, output: data, validation, ...progress };
  }
  return { outcome: "succeeded", output: data, validation, ...progress };
}
/**
 * The result of the last of a revision's settled calls, rebuilt from the durable record. The calls are read in order,
 * each on what the ones before it established, exactly as the session that made them did. For every stage whose
 * attempts stand alone this is simply the last call's result.
 */
export function resolveCalls(stage, called, integrity) {
  return called.reduce((prior, a, i) => {
    const partial = prior?.partial || null;
    return a.transport ? resolveTransport(stage.stage_key, recordedTransport(a), integrity, { call: i + 1, partial })
      : { outcome: a.outcome, message: a.error_message, ...(partial ? { partial } : {}) };
  }, null);
}
/** The schema's normalized form of a stage output; a stage the schema does not describe is returned as it is. */
export function normalizeStageOutput(stageKey, output) {
  if (stageKey === QUALIFICATION_KEY || stageKey.startsWith("intersection:") || !output || typeof output !== "object") return output;
  return validateJanusOutput({ [stageKey]: output }, [stageKey]).normalized[stageKey];
}

/** Settle the revision from an attempt's actual outcome. `attempts` = how many attempts made a call. */
async function settleRevision(stage, res, attempts) {
  if (res.outcome === "succeeded") return { record: await settleStage(stage, { output: res.output, validation: res.validation }) };
  const message = `${stage.stage_key}: ${res.message}${attempts > 1 ? ` (after ${attempts} attempts)` : ""}`;
  await settleStage(stage, { evidence: res.outcome, message, output: res.output, validation: res.validation });
  return { failure: { evidence: res.outcome, message, attempts } };
}

/**
 * Settle ONE attempt whose call has settled, with its real outcome and the bounded policy's decision — the
 * single path for a call this session awaited and for a call read back from the function's record, so both
 * are recorded identically. `n` is this call's number among the revision's calls.
 * `retryAllowed` answers whether another attempt may still be scheduled on this run; when it may not
 * (cancellation, or a run no resume can reach), a retryable failure records `none` and keeps its real outcome.
 */
async function settleCalled(stage, attempt, transport, n, { slot, retryAllowed, settledBy = "session", endedAt, integrity, partial } = {}) {
  const res = resolveTransport(stage.stage_key, transport, integrity, { call: n, partial });
  let decision = retryDecision(res.outcome, n);
  if (decision === "retry_scheduled" && !(await retryAllowed())) decision = "none";
  await settleAttempt(attempt, { outcome: res.outcome, message: res.message, retryDecision: decision, settledBy, ...(endedAt ? { endedAt } : {}) });
  // The function frees the slot once it has recorded the outcome. If its record failed, this settlement is
  // what frees it. Conditional on this attempt holding the slot, so it can free nothing else.
  if (slot) await releaseSlot(stage.run_id, attempt.id);
  return { res, decision };
}
// Cancellation stops retries as well as later stages (the rule a live session has always applied).
const notCancelled = (runId) => async () => !CANCEL_STATES.includes(await runStatus(runId));

/**
 * The attempts of one revision, strictly in sequence. Attempt n+1 is opened only after attempt n has settled
 * with a retryable outcome and the bound allows it — never beside a live or unknown attempt.
 * A new revision starts at attempt 1. A CONTINUED revision (same RunStage, after an interruption) starts at
 * `from` — its calls already made plus one — with `previous` holding its last actual call, so the ceiling of
 * the policy is the revision's, counted across every session that ever worked it.
 *
 * RETRY FEEDBACK. A retry after an output the code rejected (schema_failure, parse_failure) sends the revision's own
 * prompt followed by a notice naming exactly what was rejected (stageCompiler.withCorrection). Repeating the
 * identical request is what made a correctable contract violation exhaust its three attempts. The notice is a pure
 * function of the previous attempt's recorded result, so a continued revision rebuilds the same one from the
 * durable record. The revision's identity is unchanged: its fingerprint is over its compiled prompt, which the
 * notice never alters. A retry after a call that failed (provider or transport) repeats the prompt as it was.
 * `integrity` holds the outputs this revision was compiled from, for references that point into them.
 */
async function work(stage, prompt, onChange, slot, from = 1, previous = null, integrity) {
  for (let n = from; ; n += 1) {
    const attempt = await openAttempt(stage, n);
    const t = await attemptCall(stage, attempt, withCorrection(prompt, previous?.res, n));

    // Outcome unknown: the call may be alive. The attempt stays in flight, the revision stays running, the
    // slot stays taken. No retry and no replacement follow.
    if (t.state === "unknown") return { unresolved: stage.stage_key };

    if (t.state === NOT_STARTED) {
      const message = `${stage.stage_key}: ${t.message}`;
      if (previous) {
        // The retry was scheduled but no call was made for it (this attempt is already closed, and it used
        // none of the budget). The earlier attempt's actual outcome stands and nothing is invented for the
        // retry that never ran. The revision is NOT closed for that: on an open run it stays waiting for the
        // same attempt number, which a resume continues. Only where no resume can follow (cancellation, an
        // ended or historical run) is it settled, from that earlier actual outcome.
        if (!continuableFor(await readRun(stage.run_id), stage.stage_key)) return settleRevision(stage, previous.res, previous.n);
        return { refused: { reason: t.reason, message }, awaiting: { stageKey: stage.stage_key, nextAttempt: n } };
      }
      await settleStage(stage, { notStarted: message });
      return { refused: { reason: t.reason, message } };
    }

    const { res, decision } = await settleCalled(stage, attempt, t, n, { slot, retryAllowed: notCancelled(stage.run_id), integrity, partial: previous?.res?.partial });
    if (decision !== "retry_scheduled") return settleRevision(stage, res, n);
    previous = { res, n };
    if (onChange) await onChange(stage);
  }
}

// Stages this session is working. A second attempt for the same stage is refused here as well as by the server.
const unresolved = new Set();
export const UNRESOLVED_ATTEMPT = "a previous attempt for this stage has not settled — no overlapping attempt is started";

/**
 * Runs one stage durably. Ends as:
 *   { record }                                   success
 *   { failure: { evidence, message, attempts } } settled failure (after the retries the policy allowed)
 *   { refused: { reason, message } }             no call was made for this revision
 *   { unresolved }                               outcome unknown — nothing was settled
 * A failure never touches other stages. `onBegan` fires once the running revision is persisted and again
 * before each retry. `staged: false` (a historical Run, which has no execution slot) skips the slot release.
 */
export async function runStage({ prompt, parseKey: _parseKey, onBegan, staged, integrity, ...stage }) {
  const slotKey = `${stage.runId}|${stage.stageKey}`;
  if (unresolved.has(slotKey)) throw new Error(`${stage.stageKey}: ${UNRESOLVED_ATTEMPT}`);
  unresolved.add(slotKey);
  try {
    const record = await beginStage({ ...stage, prompt });
    if (onBegan) await onBegan(record);
    return await work(record, prompt, onBegan, staged !== false, 1, null, integrity);
  } finally {
    unresolved.delete(slotKey);
  }
}

/** The attempts of a revision that made a call which settled, in order. */
const settledCalls = (attempts) => attempts.filter(a => a.outcome !== "in_flight" && a.outcome !== NOT_STARTED);

/**
 * CONTINUE a revision that is waiting for its next attempt (executionState.continuationOf) — the same RunStage,
 * the same prompt, the next attempt number, the revision's original ceiling. The caller (the canonical engine)
 * has already proven that `prompt` is this revision's own prompt by its input fingerprint. Ends exactly like
 * runStage. Starts no call for a revision that is not waiting: that is refused here, before any record.
 */
export async function continueStage({ stage, attempts = [], prompt, onBegan, staged, integrity }) {
  const waiting = continuationOf(stage, attempts);
  if (!waiting) throw new Error(`${stage.stage_key}: this revision is not waiting for a retry and is not continued`);
  const slotKey = `${stage.run_id}|${stage.stage_key}`;
  if (unresolved.has(slotKey)) throw new Error(`${stage.stage_key}: ${UNRESOLVED_ATTEMPT}`);
  unresolved.add(slotKey);
  try {
    if (onBegan) await onBegan(stage);
    return await work(stage, prompt, onBegan, staged !== false, waiting.nextAttempt,
      { res: resolveCalls(stage, settledCalls(attempts), integrity), n: waiting.callsMade }, integrity);
  } finally {
    unresolved.delete(slotKey);
  }
}

/**
 * Close a revision that has no call in flight from its last actual call. Used where a waiting revision can no
 * longer be continued: the cancellation boundary, a run no resume can reach, and the operator's explicit
 * decision to start a new revision. Never used on a revision with an in-flight attempt.
 */
export async function closeFromLastCall(stage, attempts = [], integrity) {
  if (attempts.some(a => a.outcome === "in_flight")) throw new Error(`${stage.stage_key}: ${UNRESOLVED_ATTEMPT}`);
  return settleFromLastCall(stage, attempts.filter(a => a.outcome !== NOT_STARTED), integrity);
}

/** The revision can be closed without a live call: settle it from the last attempt whose call actually settled. */
async function settleFromLastCall(stage, called, integrity) {
  const prior = called[called.length - 1];
  // No attempt of this revision ever made a call.
  if (!prior) return { record: await settleStage(stage, { notStarted: `${stage.stage_key}: no model call was made for this revision` }) };
  // The function's record of that call is the evidence; it is resolved exactly as a live session would have.
  if (prior.transport) return settleRevision(stage, resolveCalls(stage, called, integrity), called.length);
  // No record (the function could not write it), but the session that held the response settled the attempt.
  if (prior.outcome !== "succeeded") return settleRevision(stage, { outcome: prior.outcome, message: prior.error_message }, called.length);
  // It settled as succeeded, yet the artifact was never recorded and that session is gone: there is nothing
  // to restore. That is neither a success nor a provider failure, and it is recorded as exactly what it is.
  return { record: await settleStage(stage, { lost: `${stage.stage_key}: the call succeeded, but its result reached only a session that ended before saving it` }) };
}

/**
 * Resolve a revision left `running` by a session that is gone — from durable evidence only.
 * `attempts` are this revision's attempts in order. The cases are kept apart on purpose:
 *
 *   last attempt                         | what is known                  | what happens
 *   -------------------------------------+--------------------------------+-------------------------------------------
 *   1 in flight, never claimed           | no call was made               | attempt closed atomically; no failure made up
 *   2 in flight, recorded: returned      | the call's actual response     | parsed, validated, settled from the record
 *   3 in flight, recorded: failed        | the call's actual failure class| settled as that class
 *   4 in flight, claimed, nothing recorded | NOTHING — it may be alive    | unresolved: nothing settled, slot stays taken
 *   5 (1) with an earlier settled attempt| that earlier outcome           | the revision keeps the earlier actual outcome
 *   – no attempt open                    | the last settled call          | the revision is settled from it
 *
 * WHAT A RECOVERED FAILURE DOES TO THE REVISION (same-revision retry continuation). Once the last actual call of
 * the revision is known, the existing bounded policy decides, exactly as it does for a live session:
 *
 *   last actual call                               | attempt records        | revision
 *   -----------------------------------------------+------------------------+------------------------------------------
 *   succeeded                                      | none                   | settled succeeded
 *   non-retryable failure                          | none                   | settled failed
 *   retryable failure, budget exhausted            | exhausted              | settled failed
 *   retryable failure, budget left, run cancelled  | none (real outcome kept)| settled failed — the cancellation boundary
 *   or ended or historical (no resume can follow)  |                        |
 *   retryable failure, budget left, run open       | retry_scheduled        | NOT settled: it stays running, waiting for
 *                                                  |                        | attempt n+1 of the SAME revision
 *
 * `retry_scheduled` on the attempt is the durable record that the revision's next valid operation is attempt
 * n+1. Recovery reads and settles; it never starts a call and never retries. Only a resume continues the
 * revision, after the engine has proven its identity (stageEngine.verifyContinuation). An interruption therefore
 * never resets the budget, and never turns an unchanged stage operation into a new revision.
 * Ends as { record } | { failure } | { unresolved } | { awaiting: { stageKey, nextAttempt } }.
 * Nothing here looks at how old anything is.
 */
export async function recoverStage(stage, attempts = [], { slot = true, integrity } = {}) {
  const called = settledCalls(attempts);
  const last = attempts[attempts.length - 1] || null;
  const open = continuableFor(await readRun(stage.run_id), stage.stage_key);

  if (last?.outcome === "in_flight" && last.transport) {
    // Cases 2 and 3: the function recorded the outcome. The attempt gets its real outcome and the policy's decision.
    const n = called.length + 1;
    const { res, decision } = await settleCalled(stage, last, recordedTransport(last), n,
      { slot, retryAllowed: async () => open, settledBy: "recovery", endedAt: last.transport.recorded_at, integrity, partial: resolveCalls(stage, called, integrity)?.partial });
    if (decision === "retry_scheduled") return { awaiting: { stageKey: stage.stage_key, nextAttempt: n + 1 } };
    return settleRevision(stage, res, n);
  }

  let ledger = attempts;
  if (last?.outcome === "in_flight") {
    // No record. Case 1 if the attempt can still be closed unclaimed; otherwise case 4.
    const neverClaimed = await voidAttempt(last.id, { settledBy: "recovery" });
    if (!neverClaimed) return { unresolved: stage.stage_key };
    ledger = attempts.map(a => (a.id === last.id ? { ...a, outcome: NOT_STARTED, claim_state: "void" } : a));
  }

  // No call is open: the last attempt was just closed unclaimed (case 5 when an earlier attempt settled), or the
  // session ended between settling an attempt and its next step. If that last actual call scheduled a retry and
  // a resume can still reach the run, the revision keeps waiting for it; otherwise it is settled from that call.
  const waiting = continuationOf(stage, ledger);
  if (waiting && open) return { awaiting: { stageKey: stage.stage_key, nextAttempt: waiting.nextAttempt } };
  return settleFromLastCall(stage, called, integrity);
}