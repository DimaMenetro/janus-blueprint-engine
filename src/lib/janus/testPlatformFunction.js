/**
 * Test-only: the REAL invokeJanusStage function, run offline (imported by *.test.js).
 *
 * testPlatform.js stands in for the function with a hand-written copy of its behaviour. A copy can drift from the
 * thing it copies, and then every test above it proves something about the copy. This module runs the function's own
 * source: base44/functions/invokeJanusStage/entry.ts and the two shared files it imports, read from disk and
 * transformed the way any TypeScript is, against the double's store, with a stand-in for the AI Gateway behind
 * `fetch`. Nothing of the function is rewritten; only its three import addresses are resolved. No network, no credits.
 *
 * It also ends a request where a test says. Two things end one in production without telling it:
 *   - its caller leaves (observed 2026-11-27, twice: the function's log stops at that instant);
 *   - the platform's five-minute limit (documented: the caller gets HTTP 504 with the body "Timeout").
 * Either can fall anywhere, so a test can end the request at ANY operation it performs, `before` the operation takes
 * effect or `after` it did and before the function learns of it. A dead request does nothing more: its next step never
 * comes. Nothing here depends on time.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { transformWithEsbuild } from "vite";
import { platform } from "@/lib/janus/testPlatform";

const SERVER = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../base44");
const GATEWAY = "https://gateway.test/v1";
const asModule = (code) => `data:text/javascript;base64,${btoa(String.fromCharCode(...new TextEncoder().encode(code)))}`;
const compiled = async (file) => (await transformWithEsbuild(fs.readFileSync(path.join(SERVER, file), "utf8"), path.join(SERVER, file), { loader: "ts", format: "esm", sourcemap: false })).code;

const NEVER = new Promise(() => {}); // what a dead request waits for
const httpError = (status, data) => Object.assign(new Error(`Request failed with status code ${status}`), { status, response: { status, data } });

/** What the caller of an ended request receives. */
export const ENDINGS = {
  disconnected: () => new Error("Network Error"),       // the page lost its connection: no response at all
  platform_limit: () => httpError(504, "Timeout"),      // the documented end of a function that outlives its limit
};

/** One request of the function: every operation it performs passes here, and none passes once it has ended. */
let request = null;
let client = null;
async function step(name, operate) {
  const mine = request;
  if (mine.ended) return NEVER;
  mine.steps.push(name);
  const cut = mine.cut && mine.cut.step === mine.steps.length ? mine.cut.when : null;
  if (cut === "before") { mine.end(); return NEVER; }
  let result, failure;
  try { result = await operate(); } catch (e) { failure = e; }
  if (cut === "after") { mine.end(); return NEVER; }
  if (mine.ended) return NEVER;
  if (failure) throw failure;
  return result;
}
const watched = (who) => Object.fromEntries(Object.entries(platform.base44.entities).map(([entity, api]) => [entity,
  Object.fromEntries(Object.entries(api).map(([op, fn]) => [op, (...args) => step(`${who}.${entity}.${op}`, () => fn(...args))]))]));

/**
 * The Gateway's side of the one call. By default it answers as an OpenAI-compatible chat completion carrying the
 * double's deterministic model output. A test stages anything else per stage key: a function of the default answer
 * that returns a Response, or throws where the connection breaks.
 */
export const gateway = { requests: [], answers: {} };
const reply = (content, extra = {}) => Response.json({ model: extra.model, choices: [{ message: { content }, finish_reason: extra.finish || "stop" }], usage: { total_tokens: 1 } });
async function serve(url, init) {
  if (String(url) !== `${GATEWAY}/chat/completions`) throw new Error(`The function called ${url}`);
  const body = JSON.parse(init.body);
  const prompt = body.messages[0].content;
  const stageKey = prompt.match(/^STAGE KEY: (\S+)$/m)?.[1];
  gateway.requests.push({ stageKey, body, headers: init.headers });
  const staged = gateway.answers[stageKey];
  const answer = Array.isArray(staged) ? staged.shift() : staged;
  if (answer) return answer({ body, stageKey });
  const output = await platform.model(prompt);
  return reply(typeof output === "string" ? output : JSON.stringify(output), { model: body.model });
}
/** Answers a test can stage: what the Gateway says, what something in front of it says, and no answer at all. */
export const answers = {
  text: (content, finish) => ({ body }) => reply(content, { model: body.model, finish }),
  /** The Gateway's own refusal or failure, in its own words. */
  stated: (status, message) => () => Response.json({ error: { message } }, { status }),
  /** An error page that something between the function and the Gateway wrote. */
  page: (status) => () => new Response(`<html><head><title>${status}</title></head></html>`, { status, headers: { "Content-Type": "text/html" } }),
  /** The connection ends before any response arrives. */
  broken: () => () => { throw new TypeError("Network connection lost."); },
  /** The response begins, and the connection ends while its body is being read. */
  brokenBody: () => () => new Response(new ReadableStream({ start: (c) => { c.enqueue(new TextEncoder().encode('{"choices":[{"mess')); }, pull: (c) => { c.error(new TypeError("Network connection lost.")); } }), { status: 200 }),
};
export const gatewayCalls = (stageKey) => gateway.requests.filter(r => r.stageKey === stageKey).length;

let handler = null;
async function load() {
  const sdk = asModule("export const createClientFromRequest = (req) => globalThis.__janusFunctionClient(req);");
  const shared = { errorResponse: asModule(await compiled("shared/errorResponse.ts")), janusModels: asModule(await compiled("shared/janusModels.ts")) };
  const addresses = { sdk: 0, errorResponse: 0, janusModels: 0 };
  const point = (code, re, key, to) => code.replace(re, () => { addresses[key] += 1; return `from "${to}"`; });
  let code = await compiled("functions/invokeJanusStage/entry.ts");
  code = point(code, /from\s*["']npm:@base44\/sdk@[^"']+["']/g, "sdk", sdk);
  code = point(code, /from\s*["']\.\.\/\.\.\/shared\/errorResponse\.ts["']/g, "errorResponse", shared.errorResponse);
  code = point(code, /from\s*["']\.\.\/\.\.\/shared\/janusModels\.ts["']/g, "janusModels", shared.janusModels);
  if (Object.values(addresses).some(n => n !== 1)) throw new Error(`The function's imports are not the three this harness resolves: ${JSON.stringify(addresses)}`);
  const module = await import(/* @vite-ignore */ asModule(code));
  return module.default;
}

/** One request to the function, as the SDK makes it for a page: the parsed answer, or the error the page receives. */
async function invoke(name, payload) {
  if (name !== "invokeJanusStage") throw httpError(404, { error: `Function ${name} not found` });
  let ended;
  const end = new Promise(resolve => { ended = resolve; });
  const stageKey = String(payload.prompt).match(/^STAGE KEY: (\S+)$/m)?.[1];
  const cut = cuts[stageKey]?.shift() || null;
  const mine = { steps: [], ended: false, cut, end: () => { mine.ended = true; ended(); } };
  request = mine;
  trace.push({ stageKey, steps: mine.steps });
  const answered = handler(new Request("https://functions.test/invokeJanusStage", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }));
  const outcome = await Promise.race([answered.then(response => ({ response })), end.then(() => ({ ended: true }))]);
  if (outcome.ended) throw ENDINGS[cut.ending || "disconnected"]();
  const data = await outcome.response.json();
  if (!outcome.response.ok) throw httpError(outcome.response.status, data);
  return { status: outcome.response.status, data };
}

/** Where requests end: per stage key, one entry per request, `null` for a request that is left alone. */
const cuts = {};
/** Every request made, with the operations it performed, in order. */
export const trace = [];
const original = { invoke: platform.base44.functions.invoke, fetch: globalThis.fetch, error: console.error };

/** Put the real function behind `base44.functions.invoke`; `restore` puts the hand-written stand-in back. */
export const realFunction = {
  async install() {
    handler ||= await load();
    client = { auth: { me: () => step("auth.me", () => platform.base44.auth.me()) }, entities: watched("caller"),
      asServiceRole: { entities: watched("service"), aiGateway: { connection: () => ({ baseURL: `${GATEWAY}/`, token: "service-token", headers: { "Base44-State": "signed" } }) } } };
    globalThis.__janusFunctionClient = () => client;
    globalThis.fetch = (url, init) => step("gateway.fetch", () => serve(url, init));
    console.error = () => {}; // the function logs its stacks; a staged failure is not news
    platform.base44.functions.invoke = invoke;
    gateway.requests.length = 0; gateway.answers = {}; trace.length = 0;
    Object.keys(cuts).forEach(k => delete cuts[k]);
  },
  restore() {
    platform.base44.functions.invoke = original.invoke;
    globalThis.fetch = original.fetch;
    console.error = original.error;
    delete globalThis.__janusFunctionClient;
  },
  /** End the next request for `stageKey` at its n-th operation (1-based), before or after that operation takes effect. */
  endAt(stageKey, stepNumber, when, ending) { (cuts[stageKey] ||= []).push({ step: stepNumber, when, ending }); },
};