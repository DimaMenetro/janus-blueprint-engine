// JANUS GATEWAY MEASUREMENT: a standalone diagnostic for `base44 exec` (local Deno, the operator's own sign-in).
//
// Purpose (DIMA, direct-gateway qualification directive, 2026-12-26). Measure ONE cognitively meaningful call: the
// exact compiled Cogito workload of the stalled Master Vision benchmark, with the model, reasoning effort and output
// limit its stage revision recorded, sent straight to the AI Gateway from the operator's machine. No page that can
// sleep and no backend function sit in the path, so neither the browser lifecycle nor the 5-minute function ceiling
// applies. How long ONE Gateway request may live is undocumented: this call measures it.
//
// Evidence: this measurement's own GatewayMeasurement record (claimed before the call, a heartbeat while the request
// is open, the full outcome at the end), private files (the complete answer, the raw event log), and a local folder
// ./janus-gateway-measurement-<label>/ whose event log is written as the stream arrives.
//
// Guarantees:
//  - Isolated. It reads the archived stage record and writes nothing of any run: there is no Run, RunStage or
//    RunAttempt write in this file. The stalled attempt and its open execution slot stay exactly as they are.
//  - No paid call without the operator: AUTHORIZED_MEASUREMENT must name MEASUREMENT_LABEL. Otherwise it is a dry run
//    (identity, the free model-list request, the workload verification) and writes no record.
//  - One label is one call, ever: the call is claimed on the record by a conditional write before it is sent; a
//    record already in flight, settled or unresolved is never called again, whatever happened to it.
//  - The exact workload: the prompt Kytheion compiled from the run's recorded inputs with the canonical compiler. It
//    is sent only if its sha256 matches the prepared record AND it reproduces the archived stage revision's input
//    fingerprint (stageModel.fingerprintInputs, byte for byte). The request is invokeJanusStage's (model and effort
//    from the revision, the prompt as the single user message, the same output limit), streamed with usage.
//  - No timer, deadline, retry or automatic abort of the call; nothing in the input, effort or output limit is
//    reduced. Only the operator's Ctrl-C stops reading early, and it is recorded as a local interruption. The two
//    timers in this file are the progress heartbeat and the pause between final record-write attempts; neither can
//    touch the request (its own test holds this).
//  - Only a Gateway-authored answer settles it: an HTTP error, an error event or a finish reason. A stream that breaks
//    or closes without one is UNRESOLVED (the call may still have run upstream); no cause is inferred.
//  - The access token is never printed or stored, and is sent only to the Gateway.
//
// Run it from a folder holding this file, signed in with `base44 login`, the computer kept awake for the whole call:
//   macOS:    caffeinate -i sh -c 'cat janusGatewayMeasurement.js | base44 exec --app-id 6978a10dbc9d7c7a927c09b8'
//   Linux:    cat janusGatewayMeasurement.js | base44 exec --app-id 6978a10dbc9d7c7a927c09b8
//   Windows:  Get-Content -Raw janusGatewayMeasurement.js | base44 exec --app-id 6978a10dbc9d7c7a927c09b8
// Do not add --privileged. Run it once as it is (dry run); authorize only after reading what it verified.
//
// Where it lives: outside src on purpose. src is the app, and the app's guards hold its engine to one model-call site
// (the stage runner), no timers and no integration calls. This operator tool is not part of the app, is never
// bundled, and makes its one call outside the engine by design.
// It stays ONE self-contained file: `base44 exec` runs the piped text as a single module and cannot resolve the app's
// own imports. `base44` is the global the exec wrapper defines; `Deno` is the runtime's.
/* global base44, Deno */

const MEASUREMENT_LABEL = "M1-cogito-6b08eb20";
// To authorize the ONE paid call of this measurement, write its label here, exactly. Empty: dry run.
const AUTHORIZED_MEASUREMENT = "";

const EXPECTED_APP_ID = "6978a10dbc9d7c7a927c09b8";
const MAX_OUTPUT_TOKENS = 32000; // invokeJanusStage's output limit
const REASONING_EFFORTS = ["high", "medium", "low"]; // the efforts invokeJanusStage passes (base44/shared/janusModels.ts)
const HEARTBEAT_MS = 15000; // progress to the console and the record; it never touches the call
const FLOW_BUCKET_MS = 30000;
const FINAL_WRITE_TRIES = 3;
const SAFE_RESPONSE_HEADERS = ["content-type", "x-request-id", "cf-ray", "cf-cache-status", "server", "via", "date", "rndr-id", "x-render-origin-server"];
const EVIDENCE_DIR = `janus-gateway-measurement-${MEASUREMENT_LABEL}`;

const encoder = new TextEncoder();
const iso = (ms) => new Date(ms).toISOString();
const seconds = (ms) => (typeof ms === "number" ? `${(ms / 1000).toFixed(1)} s` : "not observed");
const rowsOf = (result) => (Array.isArray(result) ? result : Array.isArray(result?.items) ? result.items : []);
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

class Refusal extends Error {}
const refuse = (message) => { throw new Refusal(message); };

// Never print an SDK error object: it carries the failed request, whose headers hold the access token.
const describeError = (error) => {
  const name = error?.name && error.name !== "Error" ? `${error.name}: ` : "";
  const status = error?.status !== undefined ? ` (status ${error.status})` : "";
  return `${name}${String(error?.message ?? error)}${status}`.slice(0, 1000);
};

async function sha256Hex(text) {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// The engine's input fingerprint, byte for byte (src/lib/janus/stageModel.js fingerprintInputs; a test holds them equal).
async function fingerprintInputs({ stageKey, templateVersion, dependsOn = [], prompt = "" }) {
  const canonical = JSON.stringify({ stage_key: stageKey, prompt_template_version: templateVersion, depends_on: [...dependsOn].sort(), prompt });
  return "sha256:" + (await sha256Hex(canonical));
}

const textOf = (content) => (typeof content === "string" ? content
  : Array.isArray(content) ? content.map((part) => (typeof part === "string" ? part : part?.text || "")).join("") : "");

// The Gateway's own words about a request it did not serve, when its body carries them.
const detailOf = (raw) => {
  try {
    const data = JSON.parse(raw);
    const said = data?.error?.message ?? data?.message ?? data?.detail ?? data?.error;
    return typeof said === "string" ? said : said ? JSON.stringify(said) : "";
  } catch (_e) {
    return "";
  }
};

const safeHeaders = (headers) => Object.fromEntries(SAFE_RESPONSE_HEADERS.map((h) => [h, headers.get(h)]).filter(([, v]) => v !== null && v !== undefined));

// ── Before any call ───────────────────────────────────────────────────────────────────────────────────────────────

// The free check: the Gateway's model list, read with the operator's own token. No model runs, nothing is billed.
async function accessCheck(baseURL, headers) {
  const started = Date.now();
  let response;
  try {
    response = await fetch(`${baseURL}/models`, { headers });
  } catch (error) {
    refuse(`The free model-list request did not reach the Gateway (${describeError(error)}). Nothing was called.`);
  }
  const raw = await response.text();
  const check = { at: iso(started), http_status: response.status, ms: Date.now() - started, request_id: response.headers.get("x-request-id"), cf_ray: response.headers.get("cf-ray") };
  if (!response.ok) {
    const detail = detailOf(raw);
    refuse(`The Gateway refused the free model-list request: HTTP ${response.status}${detail ? ` (${detail})` : ""}. An access refusal is reported, never worked around. Nothing was called.`);
  }
  let listed = [];
  try {
    const data = JSON.parse(raw);
    listed = (Array.isArray(data?.data) ? data.data : []).map((m) => (typeof m === "string" ? m : m?.id)).filter(Boolean);
  } catch (_e) {
    listed = [];
  }
  return { ...check, listed };
}

// The archived stage revision and the exact workload. Every check happens before anything is written.
async function verifyWorkload(record) {
  const [stage] = rowsOf(await base44.entities.RunStage.filter({ id: record.stage_id }));
  if (!stage) refuse(`The archived stage ${record.stage_id} cannot be read. Nothing was called.`);
  const work = record.workload || {};
  const req = record.request || {};
  const spec = stage.provenance?.model || {};
  const sorted = (ids) => [...(ids || [])].sort().join("|");
  const mismatches = [
    stage.run_id !== record.run_id && "run",
    stage.stage_key !== record.stage_key && "stage key",
    stage.prompt_template_version !== work.template && "prompt template",
    sorted(stage.depends_on) !== sorted(work.depends_on) && "dependency revisions",
    stage.input_fingerprint !== work.archived_fingerprint && "input fingerprint",
    spec.requested !== req.model && "model",
    (spec.effort || null) !== (req.reasoning_effort || null) && "reasoning effort",
    req.max_tokens !== MAX_OUTPUT_TOKENS && "output limit",
  ].filter(Boolean);
  if (mismatches.length) refuse(`The prepared record and the archived stage disagree (${mismatches.join(", ")}). Nothing was called.`);
  if (!spec.requested) refuse("The archived stage records no model. Nothing was called.");
  if (!work.prompt_file_uri) refuse("The prepared record holds no prompt file. Nothing was called.");

  const { signed_url: signedUrl } = await base44.integrations.Core.CreateFileSignedUrl({ file_uri: work.prompt_file_uri, expires_in: 900 });
  const download = await fetch(signedUrl);
  if (!download.ok) refuse(`The prepared prompt could not be downloaded (HTTP ${download.status}). Nothing was called.`);
  const prompt = await download.text();
  const promptSha = await sha256Hex(prompt);
  if (promptSha !== work.prompt_sha256) refuse(`The downloaded prompt is not the prepared one (sha256 ${promptSha.slice(0, 16)}… is not ${String(work.prompt_sha256).slice(0, 16)}…). Nothing was called.`);
  const fingerprint = await fingerprintInputs({ stageKey: stage.stage_key, templateVersion: stage.prompt_template_version, dependsOn: stage.depends_on || [], prompt });
  if (fingerprint !== stage.input_fingerprint) refuse(`The prompt does not reproduce the archived input fingerprint (${fingerprint} is not ${stage.input_fingerprint}). Nothing was called.`);
  return { stage, prompt, promptSha, fingerprint, model: spec.requested, effort: spec.effort || null };
}

// ── The stream ────────────────────────────────────────────────────────────────────────────────────────────────────

const newState = () => ({
  sentAt: 0, headersAt: null, http: null, streamed: null, rawBody: null, end: null, operatorStopAt: null,
  firstByteAt: null, lastByteAt: null, firstEventAt: null, lastEventAt: null, firstContentAt: null, lastContentAt: null,
  firstReasoningAt: null, lastReasoningAt: null, finishAt: null, doneAt: null,
  bytes: 0, chunks: 0, dataEvents: 0, comments: 0, otherLines: 0, unparsed: 0, contentChunks: 0, reasoningChunks: 0,
  content: [], contentChars: 0, reasoning: [], reasoningChars: 0,
  models: new Set(), responseIds: new Set(), systemFingerprints: new Set(), finishReason: null, usage: null, errorEvent: null, done: false,
  maxGapMs: 0, maxGapStartMs: null, gapsOver10s: 0, gapsOver60s: 0, flow: [], firstEvent: null, lastEvents: [],
});

function noteBytes(state, byteLength, now) {
  const previous = state.lastByteAt ?? state.headersAt;
  const gap = now - previous;
  if (gap > state.maxGapMs) { state.maxGapMs = gap; state.maxGapStartMs = previous - state.sentAt; }
  if (gap >= 10000) state.gapsOver10s++;
  if (gap >= 60000) state.gapsOver60s++;
  if (state.firstByteAt === null) state.firstByteAt = now;
  state.lastByteAt = now;
  state.bytes += byteLength;
  state.chunks++;
  const bucket = Math.floor((now - state.sentAt) / FLOW_BUCKET_MS);
  state.flow[bucket] = state.flow[bucket] || { bytes: 0, chunks: 0 };
  state.flow[bucket].bytes += byteLength;
  state.flow[bucket].chunks++;
}

function onEvent(state, event, raw, now) {
  const at = now - state.sentAt;
  state.dataEvents++;
  if (!state.firstEvent) state.firstEvent = { t_ms: at, raw };
  state.lastEvents.push({ t_ms: at, raw });
  if (state.lastEvents.length > 3) state.lastEvents.shift();
  if (state.firstEventAt === null) state.firstEventAt = now;
  state.lastEventAt = now;
  if (event?.error) state.errorEvent = event.error;
  if (typeof event?.model === "string") state.models.add(event.model);
  if (typeof event?.id === "string") state.responseIds.add(event.id);
  if (typeof event?.system_fingerprint === "string") state.systemFingerprints.add(event.system_fingerprint);
  if (event?.usage && typeof event.usage === "object") state.usage = event.usage;
  for (const choice of Array.isArray(event?.choices) ? event.choices : []) {
    const delta = choice?.delta || {};
    const text = textOf(delta.content);
    if (text) {
      state.content.push(text);
      state.contentChars += text.length;
      state.contentChunks++;
      if (state.firstContentAt === null) state.firstContentAt = now;
      state.lastContentAt = now;
    }
    const thought = [delta.reasoning_content, delta.reasoning, delta.thinking].find((v) => typeof v === "string" && v);
    if (thought) {
      state.reasoning.push(thought);
      state.reasoningChars += thought.length;
      state.reasoningChunks++;
      if (state.firstReasoningAt === null) state.firstReasoningAt = now;
      state.lastReasoningAt = now;
    }
    if (typeof choice?.finish_reason === "string" && choice.finish_reason) { state.finishReason = choice.finish_reason; state.finishAt = now; }
  }
}

function onLine(state, line, now) {
  if (line === "") return;
  if (line.startsWith(":")) { state.comments++; return; }
  if (!line.startsWith("data:")) { state.otherLines++; return; }
  const payload = line.slice(5).trim();
  if (payload === "[DONE]") { state.done = true; state.doneAt = now; return; }
  let event;
  try {
    event = JSON.parse(payload);
  } catch (_e) {
    state.unparsed++;
    return;
  }
  onEvent(state, event, line, now);
}

// A 200 that is not an event stream: read like invokeJanusStage reads it.
function readJsonBody(raw, state) {
  let data;
  try {
    data = JSON.parse(raw);
  } catch (_e) {
    state.errorEvent = { message: "the Gateway answered 200 with a body that is neither an event stream nor JSON" };
    return;
  }
  const choices = (Array.isArray(data?.choices) ? data.choices : []).map((c) => ({ delta: c?.message || {}, finish_reason: c?.finish_reason }));
  onEvent(state, { ...data, choices }, "(non-stream JSON body: its full text is in the event log)", state.end.at);
}

async function readResponse(response, state, evidence) {
  state.headersAt = Date.now();
  state.http = { status: response.status, ok: response.ok, headers: safeHeaders(response.headers) };
  const type = String(response.headers.get("content-type") || "");
  if (!response.ok || !type.includes("text/event-stream")) {
    state.streamed = false;
    let raw = "";
    try {
      raw = await response.text();
      state.end = { phase: "closed", at: Date.now() };
    } catch (error) {
      state.end = { phase: "during_body", at: Date.now(), error };
    }
    state.rawBody = raw;
    await evidence.log([JSON.stringify({ t: state.end.at - state.sentAt, body: raw })]);
    if (response.ok && !state.end.error) readJsonBody(raw, state);
    return;
  }
  state.streamed = true;
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let carry = "";
  for (;;) {
    let chunk;
    try {
      chunk = await reader.read();
    } catch (error) {
      state.end = { phase: "during_stream", at: Date.now(), error };
      break;
    }
    const now = Date.now();
    if (chunk.done) { state.end = { phase: "closed", at: now }; break; }
    noteBytes(state, chunk.value.byteLength, now);
    carry += decoder.decode(chunk.value, { stream: true });
    const lines = carry.split("\n");
    carry = lines.pop();
    const entries = [];
    for (const raw of lines) {
      const line = raw.endsWith("\r") ? raw.slice(0, -1) : raw;
      entries.push(JSON.stringify({ t: now - state.sentAt, line }));
      onLine(state, line, now);
    }
    if (entries.length) await evidence.log(entries);
  }
  const rest = carry + decoder.decode();
  if (rest) {
    await evidence.log([JSON.stringify({ t: state.end.at - state.sentAt, line: rest, unterminated: true })]);
    onLine(state, rest.replace(/\r$/, ""), state.end.at);
  }
}

// Only a Gateway-authored answer settles the call. Everything else is unresolved, and no cause is inferred.
function classify(state) {
  if (state.http && !state.http.ok) return { status: "settled", classification: "provider_failure", reason: `the Gateway answered HTTP ${state.http.status}` };
  if (state.errorEvent) return { status: "settled", classification: "provider_failure", reason: "the Gateway returned an error in the answer" };
  if (state.finishReason === "length") return { status: "settled", classification: "output_cap_exhausted", reason: "finish reason length: the output limit was reached" };
  if (state.finishReason && !state.contentChars) return { status: "settled", classification: "provider_failure", reason: `finish reason ${state.finishReason} with no answer text (invokeJanusStage treats this as a provider failure)` };
  if (state.finishReason) return { status: "settled", classification: "completed", reason: `finish reason ${state.finishReason}` };
  if (state.operatorStopAt) return { status: "unresolved", classification: "local_process_interrupted", reason: "the operator stopped the script before a terminal answer; the call may still have run upstream" };
  if (!state.http) return { status: "unresolved", classification: "no_response", reason: "no HTTP response arrived; whether the request reached the Gateway is unknown" };
  return { status: "unresolved", classification: "stream_interrupted", reason: state.end?.error ? "the stream broke before a terminal answer" : "the stream closed without a finish reason or an error" };
}

const progressOf = (state) => {
  const now = Date.now();
  return {
    at: iso(now), elapsed_ms: now - state.sentAt, headers_received: state.headersAt !== null, bytes: state.bytes, data_events: state.dataEvents,
    content_chars: state.contentChars, reasoning_chars: state.reasoningChars, finish_reason: state.finishReason,
    last_bytes_ms_ago: state.lastByteAt === null ? null : now - state.lastByteAt,
  };
};

function flowOf(state, endAt) {
  const last = Math.floor((endAt - state.sentAt) / FLOW_BUCKET_MS);
  return Array.from({ length: last + 1 }, (_, i) => ({ from_s: (i * FLOW_BUCKET_MS) / 1000, bytes: state.flow[i]?.bytes || 0, chunks: state.flow[i]?.chunks || 0 }));
}

// ── Evidence ──────────────────────────────────────────────────────────────────────────────────────────────────────

// The raw event log, kept in memory for the upload and appended to the local folder as it arrives.
function openEvidence() {
  const lines = [];
  const status = { ok: true, error: null };
  return {
    lines,
    status,
    async log(entries) {
      for (const entry of entries) lines.push(entry);
      if (!status.ok) return;
      try {
        await Deno.writeTextFile(`${EVIDENCE_DIR}/events.ndjson`, entries.join("\n") + "\n", { append: true, create: true });
      } catch (error) {
        status.ok = false;
        status.error = describeError(error);
      }
    },
  };
}

async function uploadPrivate(name, text) {
  if (!text) return { skipped: "empty" };
  try {
    const result = await base44.integrations.Core.UploadPrivateFile({ file: new File([text], name, { type: "text/plain" }) });
    return result?.file_uri ? { file_uri: result.file_uri, bytes: encoder.encode(text).byteLength, sha256: await sha256Hex(text) } : { error: "no file_uri was returned" };
  } catch (error) {
    return { error: describeError(error) };
  }
}

async function writeLocal(name, text) {
  try {
    await Deno.writeTextFile(`${EVIDENCE_DIR}/${name}`, text);
    return "ok";
  } catch (error) {
    return describeError(error);
  }
}

async function finalize({ record, state, evidence, persistence, work, request, environment }) {
  const endAt = state.end?.at ?? Date.now();
  const outcome = classify(state);
  const content = state.content.join("");
  const reasoning = state.reasoning.join("");
  const rel = (t) => (typeof t === "number" ? t - state.sentAt : null);
  const trailing = state.lastByteAt !== null ? endAt - state.lastByteAt : state.headersAt !== null ? endAt - state.headersAt : null;

  const local = { dir: `${Deno.cwd()}/${EVIDENCE_DIR}`, events: evidence.status.ok ? "ok" : evidence.status.error, response: await writeLocal("response.txt", content) };
  if (reasoning) local.reasoning = await writeLocal("reasoning.txt", reasoning);
  const uploads = {
    response: await uploadPrivate(`${MEASUREMENT_LABEL}-response.txt`, content),
    events: await uploadPrivate(`${MEASUREMENT_LABEL}-events.ndjson`, evidence.lines.length ? evidence.lines.join("\n") + "\n" : ""),
    ...(reasoning ? { reasoning: await uploadPrivate(`${MEASUREMENT_LABEL}-reasoning.txt`, reasoning) } : {}),
  };

  const timing = {
    sent_at: iso(state.sentAt), ended_at: iso(endAt), total_ms: endAt - state.sentAt,
    headers_ms: rel(state.headersAt), first_byte_ms: rel(state.firstByteAt), first_event_ms: rel(state.firstEventAt),
    first_content_ms: rel(state.firstContentAt), first_reasoning_ms: rel(state.firstReasoningAt),
    last_byte_ms: rel(state.lastByteAt), last_event_ms: rel(state.lastEventAt), last_content_ms: rel(state.lastContentAt),
    finish_ms: rel(state.finishAt), done_ms: rel(state.doneAt),
    largest_silence_ms: state.maxGapMs, largest_silence_from_ms: state.maxGapStartMs, trailing_silence_ms: trailing,
    silences_over_10s: state.gapsOver10s, silences_over_60s: state.gapsOver60s,
    bytes: state.bytes, chunks: state.chunks, data_events: state.dataEvents, comment_lines: state.comments, other_lines: state.otherLines,
    unparsed_events: state.unparsed, content_chunks: state.contentChunks, reasoning_chunks: state.reasoningChunks,
    flow_per_30s: flowOf(state, endAt),
  };
  const notReported = [
    !state.models.size && "answering model", !state.responseIds.size && "response id", !state.finishReason && "finish reason",
    !state.usage && "usage", !state.http?.headers?.["x-request-id"] && "x-request-id header",
  ].filter(Boolean);
  const response = {
    http_status: state.http?.status ?? null, headers: state.http?.headers ?? null, streamed: state.streamed,
    answering_models: [...state.models], response_ids: [...state.responseIds], system_fingerprints: [...state.systemFingerprints],
    finish_reason: state.finishReason, usage: state.usage, done_marker: state.done, error_event: state.errorEvent,
    http_error_body: state.http && !state.http.ok ? state.rawBody : null,
    content_chars: content.length, content_sha256: content ? await sha256Hex(content) : null,
    content_head: content.slice(0, 600), content_tail: content.length > 600 ? content.slice(-600) : "",
    reasoning_chars: reasoning.length, first_event: state.firstEvent, last_events: state.lastEvents, not_reported: notReported,
  };
  const interruption = outcome.status === "unresolved" || state.end?.error ? {
    phase: state.end?.phase ?? null, at_ms: endAt - state.sentAt, after_terminal_answer: Boolean(state.finishReason || state.errorEvent),
    trailing_silence_ms: trailing, bytes_received: state.bytes, data_events_received: state.dataEvents,
    operator_stop_ms: rel(state.operatorStopAt), error: state.end?.error ? describeError(state.end.error) : null,
  } : null;

  const patch = { status: outcome.status, classification: outcome.classification, settled_at: iso(Date.now()), timing, response, interruption, progress: progressOf(state), persistence: { ...persistence, local, uploads } };
  const summary = { label: MEASUREMENT_LABEL, record_id: record.id, reason: outcome.reason, ...patch, workload: { run_id: record.run_id, stage_id: work.stage.id, fingerprint: work.fingerprint, prompt_sha256: work.promptSha }, request, environment };
  await writeLocal("summary.json", JSON.stringify(summary, null, 1));
  let final = null;
  for (let attempt = 1; attempt <= FINAL_WRITE_TRIES; attempt++) {
    try {
      await base44.entities.GatewayMeasurement.update(record.id, { ...patch, persistence: { ...patch.persistence, final_write: { ok: true, attempts: attempt } } });
      final = { ok: true, attempts: attempt };
      break;
    } catch (error) {
      final = { ok: false, attempts: attempt, error: describeError(error) };
      if (attempt < FINAL_WRITE_TRIES) await pause(500 * attempt);
    }
  }
  await writeLocal("summary.json", JSON.stringify({ ...summary, persistence: { ...summary.persistence, final_write: final } }, null, 1));

  const upload = (u) => (u.file_uri ? "kept" : u.skipped ? "nothing to keep" : `FAILED (${u.error})`);
  console.log("");
  console.log(`RESULT ${MEASUREMENT_LABEL}: ${outcome.status}, ${outcome.classification} (${outcome.reason})`);
  console.log(`  total ${seconds(timing.total_ms)} · headers ${seconds(timing.headers_ms)} · first event ${seconds(timing.first_event_ms)} · first answer text ${seconds(timing.first_content_ms)} · largest silence ${seconds(timing.largest_silence_ms)} · trailing silence ${seconds(timing.trailing_silence_ms)}`);
  console.log(`  answering model ${response.answering_models.join(", ") || "not reported"} · x-request-id ${response.headers?.["x-request-id"] || "not reported"} · response id ${response.response_ids.join(", ") || "not reported"}`);
  console.log(`  finish reason ${response.finish_reason || "not reported"} · usage ${response.usage ? JSON.stringify(response.usage) : "not reported"}`);
  console.log(`  answer ${response.content_chars} characters${response.content_sha256 ? ` (sha256 ${response.content_sha256.slice(0, 16)}…)` : ""} · reasoning stream ${response.reasoning_chars} characters`);
  if (interruption) console.log(`  interruption: ${interruption.phase || "unknown phase"} at ${seconds(interruption.at_ms)}, ${interruption.bytes_received} bytes received, trailing silence ${seconds(interruption.trailing_silence_ms)}${interruption.error ? `, observed error: ${interruption.error}` : ""}`);
  console.log(`  record: ${final.ok ? "updated" : `NOT UPDATED (${final.error}); summary.json holds everything`} · answer file ${upload(uploads.response)} · event log ${upload(uploads.events)}`);
  console.log(`  local evidence: ${local.dir}${evidence.status.ok ? "" : ` (event log write failed: ${evidence.status.error})`}`);
}

// ── The ONE call ──────────────────────────────────────────────────────────────────────────────────────────────────

async function measure({ me, record, work, bodyText, headers, baseURL, access, request, environment }) {
  const evidence = openEvidence();
  const claimedAt = iso(Date.now());
  const claim = await base44.entities.GatewayMeasurement.updateMany(
    { id: record.id, status: "prepared" },
    { $set: { status: "in_flight", authorized_label: AUTHORIZED_MEASUREMENT, claimed_at: claimedAt, claimed_by: me.id } },
  );
  if (claim?.updated !== 1) refuse("The measurement could not be claimed (another session claimed it first, or the record changed). Nothing was called.");
  console.log(`Claimed at ${claimedAt}. Sending the request; keep this computer awake until the result is printed.`);

  const persistence = { context_write: null, heartbeat_writes: 0, heartbeat_failures: 0, heartbeat_last_error: null };
  try {
    const { listed, ...check } = access;
    await base44.entities.GatewayMeasurement.update(record.id, { environment, access_check: { ...check, listed_count: listed.length, model_listed: listed.includes(work.model) }, request });
    persistence.context_write = "ok";
  } catch (error) {
    persistence.context_write = describeError(error);
  }

  const state = newState();
  const operatorStop = new AbortController();
  const onInterrupt = () => {
    if (state.operatorStopAt !== null) Deno.exit(130);
    state.operatorStopAt = Date.now();
    console.log("Stopping at the operator's request; the evidence so far is being recorded. Ctrl-C again quits at once.");
    operatorStop.abort();
  };
  try {
    Deno.addSignalListener("SIGINT", onInterrupt);
  } catch (_e) {
    // signals are not available here: Ctrl-C then ends the process with the record left in flight
  }

  state.sentAt = Date.now();
  let writes = Promise.resolve();
  const heartbeat = setInterval(() => {
    const progress = progressOf(state);
    console.log(`  ${Math.round(progress.elapsed_ms / 1000)} s · ${progress.data_events} events · ${progress.content_chars} answer characters${progress.reasoning_chars ? ` · ${progress.reasoning_chars} reasoning characters` : ""} · last bytes ${progress.last_bytes_ms_ago === null ? "none yet" : `${Math.round(progress.last_bytes_ms_ago / 1000)} s ago`}`);
    writes = writes
      .then(() => base44.entities.GatewayMeasurement.update(record.id, { progress }))
      .then(() => { persistence.heartbeat_writes++; }, (error) => { persistence.heartbeat_failures++; persistence.heartbeat_last_error = describeError(error); });
  }, HEARTBEAT_MS);
  try {
    let response = null;
    try {
      response = await fetch(`${baseURL}/chat/completions`, { method: "POST", headers, body: bodyText, signal: operatorStop.signal });
    } catch (error) {
      state.end = { phase: "before_headers", at: Date.now(), error };
    }
    if (response) await readResponse(response, state, evidence);
  } finally {
    clearInterval(heartbeat);
    try {
      Deno.removeSignalListener("SIGINT", onInterrupt);
    } catch (_e) {
      // never registered
    }
  }
  await writes;
  await finalize({ record, state, evidence, persistence, work, request, environment });
}

async function main() {
  const authorized = AUTHORIZED_MEASUREMENT === MEASUREMENT_LABEL;
  console.log(`JANUS GATEWAY MEASUREMENT ${MEASUREMENT_LABEL}: ${authorized ? "AUTHORIZED, one paid call" : "dry run, no model call"}`);
  if (AUTHORIZED_MEASUREMENT && !authorized) refuse(`AUTHORIZED_MEASUREMENT names "${AUTHORIZED_MEASUREMENT}", not this measurement. Nothing was called.`);

  const me = await base44.auth.me();
  if (me?.role !== "admin") refuse("Janus execution is limited to operators (admins). Nothing was called.");

  const conn = base44.aiGateway.connection();
  const baseURL = String(conn?.baseURL || "").replace(/\/+$/, "");
  if (!baseURL.endsWith(`/api/apps/${EXPECTED_APP_ID}/ai/openai/v1`)) refuse(`The SDK's Gateway connection is ${baseURL || "empty"}, not this app's. Run with --app-id ${EXPECTED_APP_ID}. Nothing was called.`);
  if (!conn.token) refuse("The SDK's Gateway connection has no token: sign in with `base44 login`. Nothing was called.");
  const headers = { "Content-Type": "application/json", Authorization: `Bearer ${conn.token}`, ...(conn.headers || {}) };
  const access = await accessCheck(baseURL, headers);

  const records = rowsOf(await base44.entities.GatewayMeasurement.filter({ label: MEASUREMENT_LABEL }));
  if (records.length !== 1) refuse(`Expected exactly one record labelled ${MEASUREMENT_LABEL}, found ${records.length}. Nothing was called.`);
  const record = records[0];
  if (record.status !== "prepared") {
    const inFlight = record.status === "in_flight" ? " Its call may still be running, or may have run without a recorded outcome." : "";
    refuse(`This measurement is ${record.status}${record.claimed_at ? ` (claimed ${record.claimed_at})` : ""}. One label is one call, ever: it is never called again.${inFlight} Nothing was called.`);
  }

  const work = await verifyWorkload(record);
  if (!access.listed.includes(work.model)) refuse(`The Gateway does not list the archived model (${work.model}) for this sign-in. No substitute is ever used. Nothing was called.`);

  const body = {
    model: work.model,
    messages: [{ role: "user", content: work.prompt }],
    max_tokens: MAX_OUTPUT_TOKENS,
    ...(REASONING_EFFORTS.includes(work.effort) ? { reasoning_effort: work.effort } : {}),
    stream: true,
    stream_options: { include_usage: true },
  };
  const bodyText = JSON.stringify(body);
  await Deno.mkdir(EVIDENCE_DIR, { recursive: true });
  await Deno.writeTextFile(`${EVIDENCE_DIR}/.write-check`, "ok");
  await Deno.remove(`${EVIDENCE_DIR}/.write-check`);

  const environment = {
    runtime: "deno", deno: Deno.version?.deno || null, os: Deno.build?.os || null, arch: Deno.build?.arch || null, cwd: Deno.cwd(),
    gateway_base_url: baseURL, connection_header_names: Object.keys(conn.headers || {}), operator_id: me.id,
  };
  const request = {
    endpoint: `${baseURL}/chat/completions`, model: body.model, reasoning_effort: body.reasoning_effort || null, max_tokens: body.max_tokens,
    stream: true, stream_options: body.stream_options, messages: "one user message: the verified prompt",
    body_chars: bodyText.length, body_sha256: await sha256Hex(bodyText),
  };

  console.log(`Operator ${me.id} (admin) · Gateway ${baseURL}`);
  console.log(`Free model-list request: HTTP ${access.http_status} in ${access.ms} ms; the archived model is listed (${access.listed.length} models listed)`);
  console.log(`Workload: run ${record.run_id}, ${work.stage.stage_key} r${work.stage.revision} (${work.stage.id}), template ${work.stage.prompt_template_version}`);
  console.log(`  input fingerprint ${work.fingerprint}: reproduced from the prompt (${work.prompt.length} characters, sha256 ${work.promptSha.slice(0, 16)}…)`);
  console.log(`Request: model ${body.model}, reasoning effort ${body.reasoning_effort || "not sent"}, output limit ${body.max_tokens} tokens, streamed with usage`);
  console.log(`Evidence folder: ${environment.cwd}/${EVIDENCE_DIR} (writable)`);
  if (!authorized) {
    console.log(`Dry run complete. To authorize this ONE paid call, set AUTHORIZED_MEASUREMENT = "${MEASUREMENT_LABEL}" at the top of this file and run it again.`);
    return;
  }
  await measure({ me, record, work, bodyText, headers, baseURL, access, request, environment });
}

try {
  await main();
} catch (error) {
  console.log(error instanceof Refusal ? `REFUSED: ${error.message}` : `STOPPED: ${describeError(error)}`);
  try {
    Deno.exitCode = 1;
  } catch (_e) {
    // older Deno: the exit code stays 0, the message above is the record
  }
}