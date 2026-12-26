// Holds the standalone Gateway measurement script (run with `base44 exec`) to its guarantees, against a simulated
// Gateway: a dry run calls nothing and writes nothing; an authorized run claims first and makes exactly one call with
// invokeJanusStage's request, streamed; only a Gateway-authored answer settles it; a broken or silent stream stays
// unresolved and is never retried; nothing of any run is written; the token never leaks; its fingerprint is the engine's;
// its two timers (heartbeat, pause between final writes) can never touch the request.
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { webcrypto, createHash } from "node:crypto";
import { fingerprintInputs } from "@/lib/janus/stageModel";

const SOURCE = fs.readFileSync(path.resolve(process.cwd(), "tools/janusGatewayMeasurement.js"), "utf8");
const LABEL = SOURCE.match(/const MEASUREMENT_LABEL = "([^"]+)";/)[1];
const APP = SOURCE.match(/const EXPECTED_APP_ID = "([^"]+)";/)[1];
const authorizing = (label) => SOURCE.replace('const AUTHORIZED_MEASUREMENT = "";', `const AUTHORIZED_MEASUREMENT = "${label}";`);
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
const enc = new TextEncoder();
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const sha = (text) => createHash("sha256").update(text, "utf8").digest("hex");

const MODEL = "model-under-test";
const OTHER_MODEL = "another-model";
const TOKEN = "TOKEN-SECRET-4242";
const BASE = `https://gateway.test/api/apps/${APP}/ai/openai/v1`;
const PROMPT = `INITIATE COGITO\n${"context ".repeat(800)}ünïcødé ✓`;
const DEPS = ["dep-refresh", "dep-corpus"]; // stored unsorted on purpose: the fingerprint sorts
const DIR = `janus-gateway-measurement-${LABEL}`;
const STREAM_HEADERS = { "content-type": "text/event-stream", "x-request-id": "req-chat-1", "cf-ray": "ray-1" };
const USAGE = { prompt_tokens: 120, completion_tokens: 40, total_tokens: 160 };

const event = (delta, finish = null) => ({ id: "cmpl-1", model: MODEL, choices: [{ index: 0, delta, finish_reason: finish }] });
const usageEvent = { id: "cmpl-1", model: MODEL, choices: [], usage: USAGE };
const DONE = "data: [DONE]\n\n";
const SUCCESS = [event({ role: "assistant", content: "" }), event({ content: "Claim " }), event({ content: "map." }), event({}, "stop"), usageEvent, DONE];

// A server-sent event stream as the Gateway sends it. An aborted request errors the stream like a real fetch body.
function sse(items, { breakWith = null, close = true, signal = null, afterFirst = null } = {}) {
  return new ReadableStream({
    async start(controller) {
      let ended = false;
      signal?.addEventListener("abort", () => {
        if (!ended) { ended = true; controller.error(new DOMException("The operation was aborted.", "AbortError")); }
      });
      for (const [i, item] of items.entries()) {
        await sleep(3);
        if (ended) return;
        controller.enqueue(enc.encode(typeof item === "string" ? item : `data: ${JSON.stringify(item)}\n\n`));
        if (i === 0) afterFirst?.();
      }
      if (ended) return;
      if (breakWith) { ended = true; controller.error(breakWith); } else if (close) { ended = true; controller.close(); }
    },
  });
}
const streamed = (items, options = {}) => (init) => new Response(sse(items, { signal: init.signal, ...options }), { status: 200, headers: STREAM_HEADERS });

// Runs the script exactly as written (or with one authorization line changed) against simulated platform services.
async function measure({ source = authorizing(LABEL), chat = () => { throw new Error("no model call expected"); }, me = { id: "op-1", role: "admin" },
  modelsStatus = 200, listed = [MODEL], recordPatch = {}, workloadPatch = {}, stagePatch = {}, claimResult = null, failFinalWrites = false, servedPrompt = PROMPT } = {}) {
  const archived = await fingerprintInputs({ stageKey: "cogito", templateVersion: "tpl-1", dependsOn: DEPS, prompt: PROMPT });
  const stage = { id: "stage-1", run_id: "run-1", stage_key: "cogito", revision: 1, status: "running", prompt_template_version: "tpl-1", depends_on: DEPS,
    input_fingerprint: archived, provenance: { model: { role: "domain", requested: MODEL, effort: "high" } }, ...stagePatch };
  const record = { id: "rec-1", label: LABEL, status: "prepared", run_id: "run-1", stage_id: "stage-1", stage_key: "cogito",
    workload: { template: "tpl-1", depends_on: [...DEPS].sort(), archived_fingerprint: archived, prompt_sha256: sha(PROMPT), prompt_file_uri: "private://prompt.txt", ...workloadPatch },
    request: { model: MODEL, reasoning_effort: "high", max_tokens: 32000 }, ...recordPatch };
  const order = [];
  const forbidden = [];
  const uploads = [];
  const files = {};
  const lines = [];
  const handlers = {};
  const chats = [];
  const deny = (entity, allowed = {}) => new Proxy(allowed, {
    get: (target, op) => target[op] ?? (async () => { forbidden.push(`${entity}.${String(op)}`); throw new Error(`${entity}.${String(op)} is forbidden`); }),
  });
  const base44 = {
    auth: { me: async () => me },
    aiGateway: { connection: () => ({ baseURL: BASE, token: TOKEN, headers: {} }) },
    entities: {
      GatewayMeasurement: {
        filter: async (q) => (q.label === record.label || q.id === record.id ? [structuredClone(record)] : []),
        updateMany: async (q, update) => {
          order.push("claim");
          if (claimResult) return claimResult;
          if (q.id !== record.id || q.status !== record.status) return { updated: 0 };
          Object.assign(record, update.$set);
          return { updated: 1 };
        },
        update: async (id, patch) => {
          order.push(patch.status ? "final" : patch.progress ? "heartbeat" : "context");
          if (failFinalWrites && patch.status) throw Object.assign(new Error("store unavailable"), { status: 503 });
          Object.assign(record, structuredClone(patch));
          return record;
        },
      },
      RunStage: deny("RunStage", { filter: async (q) => (q.id === stage.id ? [structuredClone(stage)] : []) }),
      Run: deny("Run"),
      RunAttempt: deny("RunAttempt"),
    },
    integrations: { Core: {
      CreateFileSignedUrl: async ({ file_uri }) => ({ signed_url: `https://files.test/${encodeURIComponent(file_uri)}` }),
      UploadPrivateFile: async ({ file }) => { uploads.push({ name: file.name, text: await file.text() }); return { file_uri: `private://${file.name}` }; },
    } },
  };
  const fetchMock = async (url, init = {}) => {
    if (url.startsWith("https://files.test/")) return new Response(servedPrompt);
    if (url === `${BASE}/models`) {
      const body = modelsStatus === 200 ? { data: listed.map((id) => ({ id })) } : { error: { message: "access refused" } };
      return new Response(JSON.stringify(body), { status: modelsStatus, headers: { "content-type": "application/json", "x-request-id": "req-models" } });
    }
    if (url === `${BASE}/chat/completions`) {
      order.push("chat");
      chats.push({ headers: init.headers, body: JSON.parse(init.body) });
      return chat(init, { handlers });
    }
    throw new Error(`unexpected request ${url}`);
  };
  const Deno = {
    version: { deno: "test" }, build: { os: "test", arch: "test" }, cwd: () => "/work",
    mkdir: async () => {}, remove: async (p) => { delete files[p]; },
    writeTextFile: async (p, text, options = {}) => { files[p] = options.append ? (files[p] || "") + text : text; },
    addSignalListener: (signal, fn) => { handlers[signal] = fn; }, removeSignalListener: (signal) => { delete handlers[signal]; },
    exit: (code) => { throw new Error(`exit ${code}`); },
  };
  const consoleMock = { log: (...a) => lines.push(a.join(" ")), warn: (...a) => lines.push(a.join(" ")), error: (...a) => lines.push(a.join(" ")) };
  await new AsyncFunction("base44", "fetch", "Deno", "console", "crypto", source)(base44, fetchMock, Deno, consoleMock, webcrypto);
  const output = lines.join("\n");
  const summaryText = files[`${DIR}/summary.json`];
  return { record, order, forbidden, uploads, files, output, chats, Deno, summary: summaryText ? JSON.parse(summaryText) : null,
    everything: [output, JSON.stringify(record), JSON.stringify(uploads), JSON.stringify(files)].join("\n") };
}

function refusedBeforeAnything(m, reason, status = "prepared") {
  expect(m.output).toMatch(/REFUSED/);
  expect(m.output).toMatch(reason);
  expect(m.chats).toHaveLength(0);
  expect(m.order).toEqual([]);
  expect(m.uploads).toEqual([]);
  expect(m.forbidden).toEqual([]);
  expect(m.record.status).toBe(status);
  expect(m.Deno.exitCode).toBe(1);
  expect(m.everything).not.toContain(TOKEN);
}

describe("Gateway measurement script (base44 exec)", () => {
  it("a dry run verifies identity, access and the exact workload, then stops: no model call, no write", async () => {
    const m = await measure({ source: SOURCE });
    expect(m.output).toMatch(/dry run, no model call/);
    expect(m.output).toMatch(/reproduced from the prompt/);
    expect(m.output).toMatch(/Dry run complete/);
    expect(m.chats).toHaveLength(0);
    expect(m.order).toEqual([]);
    expect(m.uploads).toEqual([]);
    expect(m.forbidden).toEqual([]);
    expect(m.record.status).toBe("prepared");
    expect(m.Deno.exitCode).toBeUndefined();
    expect(m.everything).not.toContain(TOKEN);
  });

  it("an authorized run claims before it calls, sends invokeJanusStage's exact request streamed, and settles from the Gateway's own answer", async () => {
    const m = await measure({ chat: streamed(SUCCESS) });
    expect(m.order.indexOf("claim")).toBeLessThan(m.order.indexOf("chat"));
    expect(m.chats).toHaveLength(1);
    expect(m.chats[0].body).toEqual({ model: MODEL, messages: [{ role: "user", content: PROMPT }], max_tokens: 32000, reasoning_effort: "high", stream: true, stream_options: { include_usage: true } });
    expect(m.chats[0].headers.Authorization).toBe(`Bearer ${TOKEN}`);
    expect(m.record).toMatchObject({ status: "settled", classification: "completed", claimed_by: "op-1", authorized_label: LABEL });
    expect(m.record.response).toMatchObject({ http_status: 200, streamed: true, answering_models: [MODEL], response_ids: ["cmpl-1"], finish_reason: "stop",
      usage: USAGE, done_marker: true, content_chars: 10, content_sha256: sha("Claim map."), not_reported: [] });
    expect(m.record.response.headers["x-request-id"]).toBe("req-chat-1");
    const t = m.record.timing;
    expect(t.headers_ms).toBeGreaterThanOrEqual(0);
    expect(t.first_event_ms).toBeLessThanOrEqual(t.first_content_ms);
    expect(t.first_content_ms).toBeLessThanOrEqual(t.finish_ms);
    expect(t.total_ms).toBeGreaterThanOrEqual(t.done_ms);
    expect(t.data_events).toBe(5);
    expect(m.record.interruption).toBeNull();
    expect(m.record.request).toMatchObject({ model: MODEL, reasoning_effort: "high", max_tokens: 32000, body_sha256: sha(JSON.stringify(m.chats[0].body)) });
    expect(m.record.access_check).toMatchObject({ http_status: 200, model_listed: true, listed_count: 1 });
    expect(m.record.access_check.listed).toBeUndefined();
    expect(m.uploads.map((u) => u.name)).toEqual([`${LABEL}-response.txt`, `${LABEL}-events.ndjson`]);
    expect(m.uploads[0].text).toBe("Claim map.");
    expect(m.files[`${DIR}/response.txt`]).toBe("Claim map.");
    expect(m.files[`${DIR}/events.ndjson`].trim().split("\n").length).toBeGreaterThanOrEqual(6);
    expect(m.summary).toMatchObject({ label: LABEL, status: "settled", classification: "completed" });
    expect(m.summary.persistence.final_write).toEqual({ ok: true, attempts: 1 });
    expect(m.output).toMatch(/RESULT .*settled, completed/);
    expect(m.forbidden).toEqual([]);
    expect(m.everything).not.toContain(TOKEN);
  });

  it("a 200 that is not a stream is read the way invokeJanusStage reads it", async () => {
    const body = { id: "cmpl-9", model: MODEL, choices: [{ message: { content: "whole answer" }, finish_reason: "stop" }], usage: USAGE };
    const m = await measure({ chat: () => new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json", "x-request-id": "req-json" } }) });
    expect(m.record).toMatchObject({ status: "settled", classification: "completed" });
    expect(m.record.response).toMatchObject({ streamed: false, finish_reason: "stop", usage: USAGE, content_chars: 12, answering_models: [MODEL] });
  });

  it("finish reason length settles as output-cap exhaustion, recorded once", async () => {
    const m = await measure({ chat: streamed([event({ content: "partial" }), event({}, "length"), usageEvent, DONE]) });
    expect(m.record).toMatchObject({ status: "settled", classification: "output_cap_exhausted" });
    expect(m.record.response.finish_reason).toBe("length");
    expect(m.chats).toHaveLength(1);
  });

  it("an HTTP error from the Gateway settles as a provider failure, keeps its body, and is not retried", async () => {
    const m = await measure({ chat: () => new Response(JSON.stringify({ error: { message: "rate limited" } }), { status: 429, headers: { "content-type": "application/json", "x-request-id": "req-429" } }) });
    expect(m.record).toMatchObject({ status: "settled", classification: "provider_failure" });
    expect(m.record.response.http_status).toBe(429);
    expect(m.record.response.http_error_body).toContain("rate limited");
    expect(m.chats).toHaveLength(1);
  });

  it("an error inside the stream settles as a provider failure", async () => {
    const m = await measure({ chat: streamed([event({ content: "a" }), { error: { message: "upstream overloaded" } }]) });
    expect(m.record).toMatchObject({ status: "settled", classification: "provider_failure" });
    expect(m.record.response.error_event).toEqual({ message: "upstream overloaded" });
  });

  it("a stream that breaks before a terminal answer is unresolved: what arrived is kept, nothing is inferred, nothing is retried", async () => {
    const m = await measure({ chat: streamed([event({ content: "half " }), event({ content: "an answer" })], { breakWith: new TypeError("connection reset by peer") }) });
    expect(m.record).toMatchObject({ status: "unresolved", classification: "stream_interrupted" });
    expect(m.record.interruption).toMatchObject({ phase: "during_stream", after_terminal_answer: false, data_events_received: 2 });
    expect(m.record.interruption.error).toContain("connection reset by peer");
    expect(m.record.interruption.bytes_received).toBeGreaterThan(0);
    expect(m.uploads.find((u) => u.name.endsWith("response.txt")).text).toBe("half an answer");
    expect(m.record.response.not_reported).toEqual(expect.arrayContaining(["finish reason", "usage"]));
    expect(m.chats).toHaveLength(1);
  });

  it("a stream that closes without a finish reason is unresolved too", async () => {
    const m = await measure({ chat: streamed([event({ content: "a" })]) });
    expect(m.record).toMatchObject({ status: "unresolved", classification: "stream_interrupted" });
    expect(m.record.interruption).toMatchObject({ phase: "closed", error: null });
  });

  it("a request that gets no HTTP response is unresolved, with nothing to keep", async () => {
    const m = await measure({ chat: async () => { throw new TypeError("fetch failed: ECONNRESET"); } });
    expect(m.record).toMatchObject({ status: "unresolved", classification: "no_response" });
    expect(m.record.interruption.phase).toBe("before_headers");
    expect(m.record.response.http_status).toBeNull();
    expect(m.uploads).toEqual([]);
  });

  it("an answer that is complete before the connection breaks still settles from its finish reason", async () => {
    const m = await measure({ chat: streamed([event({ content: "done" }), event({}, "stop")], { breakWith: new TypeError("socket hang up") }) });
    expect(m.record).toMatchObject({ status: "settled", classification: "completed" });
    expect(m.record.interruption).toMatchObject({ phase: "during_stream", after_terminal_answer: true });
  });

  it("the operator's Ctrl-C stops reading and is recorded as a local interruption, never as a Gateway outcome", async () => {
    const m = await measure({ chat: (init, { handlers }) => new Response(sse([event({ content: "partial" })], {
      close: false, signal: init.signal, afterFirst: () => setTimeout(() => handlers.SIGINT(), 10),
    }), { status: 200, headers: STREAM_HEADERS }) });
    expect(m.record).toMatchObject({ status: "unresolved", classification: "local_process_interrupted" });
    expect(m.record.interruption.operator_stop_ms).toBeGreaterThanOrEqual(0);
    expect(m.output).toMatch(/operator's request/);
  });

  it("refuses before any write or call when the workload does not verify", async () => {
    const cases = [
      [{ servedPrompt: `${PROMPT} ` }, /not the prepared one/],
      [{ stagePatch: { input_fingerprint: "sha256:0000" } }, /disagree \(input fingerprint\)/],
      [{ recordPatch: { request: { model: OTHER_MODEL, reasoning_effort: "high", max_tokens: 32000 } } }, /disagree \(model\)/],
      [{ recordPatch: { request: { model: MODEL, reasoning_effort: "low", max_tokens: 32000 } } }, /disagree \(reasoning effort\)/],
      [{ recordPatch: { request: { model: MODEL, reasoning_effort: "high", max_tokens: 16000 } } }, /disagree \(output limit\)/],
      [{ stagePatch: { depends_on: ["dep-refresh"] } }, /disagree \(dependency revisions\)/],
      [{ stagePatch: { input_fingerprint: "sha256:1111" }, workloadPatch: { archived_fingerprint: "sha256:1111" } }, /does not reproduce the archived input fingerprint/],
    ];
    for (const [setup, reason] of cases) refusedBeforeAnything(await measure(setup), reason);
  });

  it("refuses before any write or call: not an operator, access refused, model not listed, another label, a label already used", async () => {
    refusedBeforeAnything(await measure({ me: { id: "u-2", role: "user" } }), /limited to operators/);
    refusedBeforeAnything(await measure({ modelsStatus: 403 }), /refused the free model-list request: HTTP 403 \(access refused\)/);
    refusedBeforeAnything(await measure({ listed: [OTHER_MODEL] }), /does not list the archived model/);
    refusedBeforeAnything(await measure({ source: authorizing("M9-another-label") }), /not this measurement/);
    refusedBeforeAnything(await measure({ recordPatch: { status: "in_flight", claimed_at: "2026-12-26T20:00:00.000Z" } }), /never called again\. Its call may still be running/, "in_flight");
  });

  it("a claim it does not win makes no call", async () => {
    const m = await measure({ claimResult: { updated: 0 } });
    expect(m.order).toEqual(["claim"]);
    expect(m.chats).toHaveLength(0);
    expect(m.output).toMatch(/could not be claimed/);
  });

  it("a final record write that fails is reported, and the local summary still holds the full outcome", async () => {
    const m = await measure({ chat: streamed(SUCCESS), failFinalWrites: true });
    expect(m.record.status).toBe("in_flight"); // the claim stands, so the label is never called again
    expect(m.summary).toMatchObject({ status: "settled", classification: "completed" });
    expect(m.summary.persistence.final_write).toMatchObject({ ok: false, attempts: 3 });
    expect(m.summary.persistence.final_write.error).toContain("store unavailable");
    expect(m.output).toMatch(/NOT UPDATED/);
  });

  it("its input fingerprint is the engine's, byte for byte", async () => {
    const body = [
      "const encoder = new TextEncoder();",
      SOURCE.match(/async function sha256Hex[\s\S]*?\n}\n/)[0],
      SOURCE.match(/async function fingerprintInputs[\s\S]*?\n}\n/)[0],
      "return fingerprintInputs;",
    ].join("\n");
    const scriptFingerprint = await new AsyncFunction("crypto", body)(webcrypto);
    const inputs = [
      { stageKey: "cogito", templateVersion: "stage-compiler/2026-11-26.5", dependsOn: ["b", "a"], prompt: PROMPT },
      { stageKey: "corpus", templateVersion: "t", dependsOn: [], prompt: "" },
      { stageKey: "intersection:corpus_cogito", templateVersion: "t2", dependsOn: ["x"], prompt: "glyph 🜂 and \u2028 separators" },
    ];
    for (const input of inputs) expect(await scriptFingerprint(input)).toBe(await fingerprintInputs(input));
  });

  it("writes nothing of any run, uses no elevated client, and no timer can touch the request, by construction", () => {
    expect(SOURCE).not.toMatch(/entities\.(Run|RunStage|RunAttempt)\.(create|update|updateMany|bulkCreate|bulkUpdate|delete|deleteMany)\b/);
    expect(SOURCE).not.toMatch(/asServiceRole|Promise\.race|AbortSignal\.timeout|deadline_ms/);
    // Exactly two timers (the heartbeat and the pause between final record writes) and exactly one abort: the
    // operator's Ctrl-C handler.
    expect(SOURCE.match(/setInterval\(/g)).toHaveLength(1);
    expect(SOURCE.match(/setTimeout\(/g)).toHaveLength(1);
    expect(SOURCE.match(/\.abort\(\)/g)).toHaveLength(1);
    expect(SOURCE).toMatch(/const onInterrupt = \(\) => \{[\s\S]*?operatorStop\.abort\(\);\n {2}\};/);
  });
});