import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { internalError } from '../../shared/errorResponse.ts';
import { isAuthorizedModel, REASONING_EFFORTS } from '../../shared/janusModels.ts';

// The call for ONE attempt of ONE in-flight Janus stage revision that the caller can read. Nothing else.
// The prompt is compiled by the canonical stage compiler; this function carries it to the AI Gateway as the single
// user message of one chat completion. No tool, file or web option is ever attached.
//
// MODEL POLICY is enforced at this boundary. The request carries a stage and its prompt, never a model. The model
// and the reasoning effort are read from the revision record (RunStage.provenance.model), which is fixed when the
// revision is created, and the model is accepted only if it is on the authorized list. A retry, a continuation or
// a recovery of a revision therefore cannot change its substrate, and nothing written in a prompt can choose one.
// The platform is never left to choose a model: a revision that records none is refused before any call.
// What the Gateway reports back (the model that answered, the request id, why generation stopped, the usage) is
// recorded on the attempt together with the outcome. That record is the evidence that no model was substituted.
//
// No deadline is added here: the call is awaited until it settles.
// INTERIM secure transport: the platform ends a function request at 5 minutes. That ceiling is a known
// limitation of this transport, not a Janus inference deadline; the durable server path must replace it.
// If the platform ends this request, nothing is recorded and the execution slot stays taken: that state is
// UNRESOLVED, and nothing here or in the app turns it into a failure.
// INTERIM containment: operators (admins) only. The ownership mechanism below is in place; widening the
// audience is a separate, explicit operator decision.
//
// OWNERSHIP (Phase 6). This function is the single owner of a call, by three durable facts:
//  1. SLOT    Run.active_attempt_id is taken with one conditional write. A staged run cannot have two calls
//             live at once, whichever sessions or tabs ask. It is freed only after the outcome is recorded, and
//             passes on only from an attempt that is already closed.
//  2. CLAIM   the stage's one open attempt is claimed with one conditional write. One RunAttempt is at most
//             one call, ever: a claimed or closed attempt can never be claimed again.
//  3. RECORD  when the call settles, its outcome is written to the attempt here, server-side. The record is the
//             evidence recovery reads. It exists only if this request lived until the call settled: the platform ends
//             the request when its caller leaves (observed 2026-11-27) and at 5 minutes.
// Every refusal below happens before the call and says so (evidence: not_started).
const MAX_PROMPT_CHARS = 600000;
// Room for the largest single artifact a stage returns. A stage that needs more is decomposed, never cut.
const MAX_OUTPUT_TOKENS = 32000;
const SLOT_FREE = { $in: ['', null] }; // empty, or never set (a run created before the slot existed)
const refuse = (status, reason, error) => Response.json({ error, reason, evidence: 'not_started' }, { status });
const took = async (write) => (await write).updated === 1;
// An id the store rejects as malformed (400) is simply not a record.
const rows = (query) => query.catch((e) => (e.status === 400 ? [] : Promise.reject(e)));
const classify = (error) => (error?.status === 429 || error?.status === 402 || /quota|credit|insufficient|limit exceeded|rate limit|\b429\b/i.test(String(error?.message || error))
  ? 'quota_failure' : 'provider_error');

const endpoint = (gateway) => String(gateway.baseURL).replace(/\/+$/, '');
const gatewayHeaders = (gateway) => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${gateway.token}`, ...(gateway.headers || {}) });
// The Gateway's own explanation of a request it did not serve, when its body carries one.
const detailOf = (raw) => {
  try {
    const d = JSON.parse(raw);
    const said = d?.error?.message ?? d?.message ?? d?.detail ?? d?.error;
    return typeof said === 'string' ? said : said ? JSON.stringify(said) : '';
  } catch (_e) {
    return '';
  }
};
const readJson = (raw) => {
  try {
    const data = JSON.parse(raw);
    return data && typeof data === 'object' ? data : null;
  } catch (_e) {
    return null;
  }
};
// WHAT SETTLES A CALL is the Gateway's own answer: a completion, or its statement that the request failed. A connection
// that breaks, or a server-error page written by something in front of the Gateway, is not an answer of any kind.
const unanswered = (what) => Object.assign(new Error(what), { unanswered: true });
const textOf = (content) => (typeof content === 'string' ? content
  : Array.isArray(content) ? content.map((part) => (typeof part === 'string' ? part : part?.text || '')).join('') : '');

// What the Gateway lists as callable chat models. Reads a catalog: no model runs and nothing is billed.
async function catalog(base44) {
  const gateway = base44.asServiceRole.aiGateway.connection();
  const response = await fetch(`${endpoint(gateway)}/models`, { headers: gatewayHeaders(gateway) });
  const raw = await response.text();
  let listed = [];
  try {
    const data = JSON.parse(raw);
    const entries = Array.isArray(data?.data) ? data.data : Array.isArray(data) ? data : [];
    listed = entries.filter((m) => typeof m === 'string' || !m?.type || m.type === 'chat').map((m) => (typeof m === 'string' ? m : m?.id)).filter(Boolean);
  } catch (_e) {
    listed = [];
  }
  return Response.json({ check: 'catalog', http_status: response.status, listed, ...(response.ok ? {} : { detail: detailOf(raw) || raw.slice(0, 300) }) });
}

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return refuse(401, 'unauthorized', 'Unauthorized');
    if (user.role !== 'admin') return refuse(403, 'operators_only', 'Janus execution is limited to operators until durable stage ownership is in place');

    const { stage_id, prompt, check } = (await req.json().catch(() => null)) || {};
    if (check === 'catalog') return await catalog(base44);
    if (typeof stage_id !== 'string' || !stage_id) return refuse(400, 'bad_request', 'stage_id is required');
    if (typeof prompt !== 'string' || !prompt.trim()) return refuse(400, 'bad_request', 'prompt is required');
    if (prompt.length > MAX_PROMPT_CHARS) return refuse(413, 'bad_request', `prompt exceeds ${MAX_PROMPT_CHARS} characters`);

    // Read as the caller: row-level security returns only the caller's own records (any record for an admin).
    const [stage] = await rows(base44.entities.RunStage.filter({ id: stage_id }));
    if (!stage) return refuse(404, 'not_found', 'Stage not found');
    if (stage.status !== 'running') return refuse(409, 'stage_settled', 'Stage is already settled');
    const [run] = await rows(base44.entities.Run.filter({ id: stage.run_id }));
    if (!run) return refuse(404, 'not_found', 'Run not found');
    if (run.status === 'cancel_requested' || run.status === 'cancelled') return refuse(409, 'cancel_requested', 'Cancellation was requested for this run: no further call is started');

    // The substrate of this revision, as the revision recorded it. Never taken from the request, never defaulted.
    const spec = stage.provenance?.model;
    if (!spec?.requested) return refuse(409, 'model_not_recorded', 'This stage version records no model, so no call is made for it. Start a new version of the stage.');
    if (!isAuthorizedModel(spec.requested)) return refuse(409, 'model_not_authorized', `This stage version records a model Janus is not authorized to request (${String(spec.requested).slice(0, 60)})`);
    const effort = REASONING_EFFORTS.includes(spec.effort) ? spec.effort : null;

    // The attempt this request is for: the stage's ONE open attempt, and only if nobody has claimed it.
    // Attempts of a revision are sequential, so anything else means a call for this stage may already exist.
    const open = await rows(base44.entities.RunAttempt.filter({ stage_id: stage.id, outcome: 'in_flight' }));
    if (open.length !== 1 || open[0].claim_state !== 'unclaimed') return refuse(409, 'attempt_claimed', 'This stage has no unclaimed attempt: one attempt is one call');
    const attempt = open[0];

    // A historical Run is never written, so it has no slot; the attempt claim alone guards it.
    const staged = run.storage_model === 'staged_v1';
    const svc = base44.asServiceRole.entities;
    const freeSlot = () => (staged ? svc.Run.updateMany({ id: run.id, active_attempt_id: attempt.id }, { $set: { active_attempt_id: '' } }) : null);
    // The slot is free, or its holder is an attempt that is already closed. The second is what a request leaves behind
    // when it ends between taking the slot and claiming its attempt: the attempt is then closed as never called, and
    // nothing is left that would free the slot. No call can be alive under a closed attempt, so the slot passes on, in
    // one conditional write that names that holder. A holder that is still open keeps it, however old it is.
    const takeSlot = async () => {
      const mine = { $set: { active_attempt_id: attempt.id } };
      if (await took(svc.Run.updateMany({ id: run.id, active_attempt_id: SLOT_FREE }, mine))) return true;
      const holder = (await rows(svc.Run.filter({ id: run.id })))[0]?.active_attempt_id;
      const held = holder ? (await rows(svc.RunAttempt.filter({ id: holder })))[0] : null;
      if (!held?.outcome || held.outcome === 'in_flight') return false;
      return took(svc.Run.updateMany({ id: run.id, active_attempt_id: holder }, mine));
    };
    if (staged && !(await takeSlot())) {
      return refuse(409, 'run_busy', 'Another call of this run has not settled: no overlapping call is started');
    }
    if (!(await took(svc.RunAttempt.updateMany({ id: attempt.id, claim_state: 'unclaimed', outcome: 'in_flight' }, { $set: { claim_state: 'claimed', claimed_at: new Date().toISOString() } })))) {
      await freeSlot();
      return refuse(409, 'attempt_claimed', 'This attempt was claimed or closed by another request: one attempt is one call');
    }

    let result = '';
    let transport = { state: 'returned' };
    const call = { requested_model: spec.requested, max_output_tokens: MAX_OUTPUT_TOKENS, ...(effort ? { reasoning_effort: effort } : {}) };
    try {
      const gateway = base44.asServiceRole.aiGateway.connection();
      const response = await fetch(`${endpoint(gateway)}/chat/completions`, {
        method: 'POST',
        headers: gatewayHeaders(gateway),
        body: JSON.stringify({ model: spec.requested, messages: [{ role: 'user', content: prompt }], max_tokens: MAX_OUTPUT_TOKENS, ...(effort ? { reasoning_effort: effort } : {}) }),
      }).catch((e) => { throw unanswered(`the connection to the AI Gateway ended before any response (${e?.message || e})`); });
      const raw = await response.text().catch((e) => { throw unanswered(`the connection to the AI Gateway ended while its answer was arriving (${e?.message || e})`); });
      const data = readJson(raw);
      // The Gateway answers in JSON. A 4xx says the request was not taken up, whoever wrote it, so no call is running.
      if (!data && !(response.status >= 400 && response.status < 500)) throw unanswered(`HTTP ${response.status} arrived with a body that is not the AI Gateway's`);
      if (!response.ok) throw Object.assign(new Error(detailOf(raw) || `the gateway answered ${response.status}`), { status: response.status });
      const choice = data?.choices?.[0];
      if (typeof data?.model === 'string') call.effective_model = data.model;
      if (typeof data?.id === 'string') call.request_id = data.id;
      if (typeof choice?.finish_reason === 'string') call.finish_reason = choice.finish_reason;
      if (data?.usage && typeof data.usage === 'object') call.usage = data.usage;
      result = textOf(choice?.message?.content);
      // An answer cut off at the output limit is not a provider failure, even when the whole limit was spent before
      // any of it was produced: it is returned as it is, with its finish reason on the record, and the app settles
      // it as truncated. Thrown into the failure class below it would be retried, and the same request bought again.
      if (!result.trim() && call.finish_reason !== 'length') throw new Error(`the provider returned no content (finish reason: ${call.finish_reason || 'not reported'})`);
    } catch (error) {
      // UNANSWERED is not failed. The request was sent and the Gateway's word on it never arrived: the call may still
      // be running, and it may be billed. Recorded as a failure it would be retried, and the same cognition bought
      // again beside a call that may be alive. So nothing is recorded, the slot stays taken, and the caller is told
      // no failure class: the app keeps the attempt unresolved.
      if (error?.unanswered) {
        console.error(`[invokeJanusStage] attempt=${attempt.id} call unanswered`, error?.stack || error);
        return Response.json({ error: `The outcome of this call is not known: ${error.message}`, reason: 'gateway_unanswered' }, { status: 502 });
      }
      // A settled failure of the call is failure evidence: its class and message only. The stack stays in the logs.
      console.error(`[invokeJanusStage] attempt=${attempt.id} call failed`, error?.stack || error);
      transport = { state: 'failed', evidence: classify(error), message: String(error?.message || error).slice(0, 500), ...(Number.isInteger(error?.status) ? { http_status: error.status } : {}) };
    }

    // RECORD, then free the slot. If recording fails, the awaiting session still holds this response and
    // settles from it; the slot is then freed by that settlement. It is never freed because time passed.
    let recorded = true;
    try {
      await svc.RunAttempt.update(attempt.id, {
        transport: { ...transport, recorded_at: new Date().toISOString() },
        model_call: call,
        ...(transport.state === 'returned' ? { response_text: result } : {}),
      });
      await freeSlot();
    } catch (error) {
      recorded = false;
      console.error(`[invokeJanusStage] attempt=${attempt.id} outcome could not be recorded`, error?.stack || error);
    }

    if (transport.state === 'failed') return Response.json({ error: transport.message, evidence: transport.evidence, recorded, model_call: call }, { status: 502 });
    return Response.json({ result, recorded, model_call: call });
  } catch (error) {
    return internalError('invokeJanusStage', error);
  }
}