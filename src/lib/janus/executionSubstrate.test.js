// Execution substrate (DIMA's directive of 2026-12-29, branch janus-pipeline-expansion): the call path, qualified
// offline. These tests are additions; no inherited test is edited. They run the REAL invokeJanusStage source
// (testPlatformFunction.js), not the hand-written stand-in, and they never assert how the function is written: only
// what may be true of the durable records, and of what was bought, after anything at all happened to a request.
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";

vi.mock("@/api/base44Client", async () => ({ base44: (await import("@/lib/janus/testPlatform")).platform.base44 }));

import { platform as h } from "@/lib/janus/testPlatform";
import { realFunction, gateway, gatewayCalls, answers, trace } from "@/lib/janus/testPlatformFunction";
import { executeJanus, resumeJanus, reconcileJanus } from "@/lib/janus/browserAdapter";
import { callLLM } from "@/lib/janus/stageRunner";
import { beginStage, openAttempt } from "@/lib/janus/stageStore";

const params = (mode) => ({ queryText: "How should a city pilot autonomous transit?", executionMode: mode, outputMode: "Blueprint", blueprintLevel: "L2", noveltyDial: "medium", refreshEnabled: false });
const attemptsOf = (key) => h.db.RunAttempt.filter(a => a.stage_key === key);
const stageOf = (key) => h.db.RunStage.filter(s => s.stage_key === key).pop();
const slot = () => h.db.Run[0].active_attempt_id;
/** What a vanished session leaves: Corpus saved, a Cogito revision running with its one open attempt. */
const leftBehind = async () => {
  const run = await h.base44.entities.Run.create({ query_text: "q", execution_mode: "quick", output_mode: "Blueprint", status: "running", storage_model: "staged_v1", active_attempt_id: "" });
  await h.base44.entities.RunStage.create({ run_id: run.id, stage_key: "corpus", revision: 1, status: "succeeded", depends_on: [], output: h.out.corpus });
  const stage = await beginStage({ runId: run.id, stageKey: "cogito", revision: 1, dependsOn: [], templateVersion: "t", prompt: "STAGE KEY: cogito", origin: "execution" });
  await openAttempt(stage, 1);
  return { runId: run.id, stage };
};

beforeEach(async () => { h.reset(); await realFunction.install(); });
afterEach(() => realFunction.restore());

/** The operations one uninterrupted call performs, read from the function itself, so the cases below cover all of it. */
const OPERATIONS = 9;
const CASES = Array.from({ length: OPERATIONS }, (_, i) => i + 1).flatMap(n => ["before", "after"].flatMap(when => ["disconnected", "platform_limit"].map(ending => ({ n, when, ending }))));

describe("the real function, end to end", () => {
  it("runs the whole engine: a Quick run completes on it, one call per stage", async () => {
    const result = await executeJanus(params("quick"));
    expect(result.status).toBe("completed");
    const made = gateway.requests.map(r => r.stageKey);
    expect(new Set(made).size).toBe(made.length);
    expect(slot()).toBe("");
    expect(trace[0].steps).toHaveLength(OPERATIONS); // the case table below reaches every operation of a call
  });
});

describe("a request that ends anywhere never buys twice, never loses a recorded answer, and never locks the run", () => {
  it.each(CASES)("ended $when operation $n ($ending), the session still there", async ({ n, when, ending }) => {
    realFunction.endAt("cogito", n, when, ending);
    const first = await executeJanus(params("quick"));
    const [attempt] = attemptsOf("cogito");
    const bought = gatewayCalls("cogito");
    expect(bought).toBeLessThanOrEqual(1);

    if (attempt.claim_state === "claimed" && !attempt.transport) {
      // A call may be alive or may have been billed, and nobody can say: unresolved, and nothing is started over it.
      expect(first).toMatchObject({ unresolved: "cogito", status: "running" });
      expect(slot()).toBe(attempt.id);
      await reconcileJanus(first.runId);
      await resumeJanus(first.runId);
      expect(gatewayCalls("cogito")).toBe(bought);
      expect(attemptsOf("cogito")).toHaveLength(1);
      return;
    }
    // Either no call was made for that attempt, or its outcome is on record. The run goes on, and one call was enough.
    const last = first.status === "completed" ? first : await resumeJanus(first.runId);
    expect(last).toMatchObject({ status: "completed", refused: null });
    expect(gatewayCalls("cogito")).toBe(1);
    expect(slot()).toBe("");
  });

  it.each(CASES)("ended $when operation $n ($ending), the session gone too", async ({ n, when, ending }) => {
    const { runId, stage } = await leftBehind();
    realFunction.endAt("cogito", n, when, ending);
    await callLLM(stage.id, "STAGE KEY: cogito").catch(() => {});
    const [attempt] = attemptsOf("cogito");
    const bought = gatewayCalls("cogito");
    const unknown = attempt.claim_state === "claimed" && !attempt.transport;

    expect(await reconcileJanus(runId)).toMatchObject({ settled: !unknown });
    const last = await resumeJanus(runId);
    if (unknown) {
      expect(last).toMatchObject({ unresolved: "cogito" });
      expect(gatewayCalls("cogito")).toBe(bought);
      return;
    }
    expect(last).toMatchObject({ status: "completed", refused: null });
    expect(gatewayCalls("cogito")).toBe(1);
    expect(stageOf("cogito").status).toBe("succeeded");
    expect(slot()).toBe("");
  });
});

describe("an answer the Gateway never gave is not a failure of the call", () => {
  it.each([
    ["the connection breaks before a response", answers.broken()],
    ["the connection breaks while the answer is arriving", answers.brokenBody()],
    ["something in front of the Gateway answers 502 with a page of its own", answers.page(502)],
    ["something in front of the Gateway answers 504 with a page of its own", answers.page(504)],
    ["something in front of the Gateway answers 524 with a page of its own", answers.page(524)],
  ])("%s: the call may be alive upstream, so it is unresolved and is not bought again", async (_name, answer) => {
    gateway.answers.cogito = answer;
    const result = await executeJanus(params("quick"));
    expect(gatewayCalls("cogito")).toBe(1);
    expect(result).toMatchObject({ unresolved: "cogito", status: "running" });
    expect(attemptsOf("cogito")).toEqual([expect.objectContaining({ outcome: "in_flight", claim_state: "claimed", transport: null, retry_decision: "none" })]);
    expect(slot()).toBe(attemptsOf("cogito")[0].id);
  });
});