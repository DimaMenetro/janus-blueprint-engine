// Phase 9 restoration tranche (2026-12-29, DIMA's L-010 directive). Additions only: nothing here edits an earlier test.
// Expectations are written out independently of the engine. The failures seeded here are the recorded ones: the Master
// Vision benchmark's refinements (positions counted from zero, lists returned shorter, repairs claimed and not made,
// everything lost on a retry) and its narrowing (57 sections read as five requirements, unnoticed by the evaluator).
import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("@/api/base44Client", async () => ({ base44: (await import("@/lib/janus/testPlatform")).platform.base44 }));

import { platform as h } from "@/lib/janus/testPlatform";
import { executeJanus, refineJanus, reconcileJanus, resumeJanus } from "@/lib/janus/browserAdapter";
import { applyOperations, renderAddressed } from "@/lib/janus/blueprintEdits";
import { BLUEPRINT_SCHEMA, refinementErrors, sourceCheck, planErrors } from "@/lib/janus/blueprintPipeline";
import { stageIntegrity } from "@/lib/janus/lifecycleContract";
import { compileStage } from "@/lib/janus/stageCompiler";
import { composeRunView } from "@/lib/janus/runView";
import { deriveQualification } from "@/lib/janus/qualification";
import { quotedIn, flatText } from "@/lib/janus/quotes";

const params = (mode, over = {}) => ({ queryText: "How should a city pilot autonomous transit?", executionMode: mode, outputMode: "Blueprint", blueprintLevel: "L2", noveltyDial: "medium", refreshEnabled: false, ...over });
const clone = (x) => JSON.parse(JSON.stringify(x));
const stagesOf = (key) => h.db.RunStage.filter(s => s.stage_key === key);
const stageOf = (key) => stagesOf(key).pop();
const attemptsOf = (key) => h.db.RunAttempt.filter(a => a.stage_key === key);
const promptsOf = (key) => h.llm.prompts.filter((_, i) => h.llm.stages[i] === key);
const viewOf = (runId) => composeRunView(h.db.Run.find(r => r.id === runId), h.db.RunStage.filter(s => s.run_id === runId), h.db.RunAttempt.filter(a => a.run_id === runId));

const BASE = {
  goal: "Hold 400 W through eclipse", assumptions: ["The orbit is known", "The bus is regulated"],
  architecture: { summary: "A relay", components: [{ id: "M1", name: "Battery", responsibility: "Store" }, { id: "M2", name: "Radiator", responsibility: "Reject heat" }] },
  phases: [{ id: "P1", name: "Build" }],
  steps: [
    { step: 1, title: "Size the pack", purpose: "p1", phase: "P1", instructions: "Compute the depth of discharge.", inputs: ["orbit"], outputs: ["capacity"], validation: "Recompute", components: ["M1"], derived_from: ["C1"],
      checklist: ["margin", "ageing", "temperature"], substeps: [{ substep: "1a", details: "Eclipse length" }, { substep: "1b", details: "Load profile" }], confidence: "Contested" },
    { step: 2, title: "Lay out the radiator", purpose: "p2", phase: "P1", instructions: "Place the panels.", inputs: ["loads"], outputs: ["layout"], validation: "Thermal model", components: ["M2"], depends_on_steps: [1], checklist: ["view factor", "margin"] },
    { step: 3, title: "Integrate", purpose: "p3", phase: "P1", instructions: "Join both.", inputs: ["capacity"], outputs: ["relay"], validation: "Test", depends_on_steps: [2] },
  ],
  success_criteria: ["Holds 400 W"], risk_register: [{ risk: "Cell drift", impact: "med", mitigation: "Balance" }, { risk: "Micrometeoroids", impact: "high", mitigation: "Shield" }],
  requirement_dispositions: [{ requirement: "Q1", disposition: "implemented", where: [2] }],
};
const apply = (operations, ctx = {}) => applyOperations(BASE, operations, { schema: BLUEPRINT_SCHEMA, ...ctx });

beforeEach(() => h.reset());

describe("a Blueprint is changed by operations, and by nothing else", () => {
  it("what no operation addresses is returned exactly as it was, and the base itself is never touched", () => {
    const before = clone(BASE);
    const { blueprint, refused } = apply([{ op: "set", at: "steps[2].instructions", value: "Place four panels on the anti-sun face.", why: "It said nothing buildable" }]);
    expect(refused).toEqual([]);
    const expected = clone(BASE);
    expected.steps[1].instructions = "Place four panels on the anti-sun face.";
    expect(blueprint).toEqual(expected);
    expect(BASE).toEqual(before);
  });

  it("every address the model is shown is an address it can use", () => {
    const lines = renderAddressed(BASE).split("\n").filter(Boolean);
    const addresses = lines.map(l => l.slice(0, l.indexOf(": ")));
    expect(addresses).toContain("steps[1].substeps[1a].details");
    expect(addresses).toContain("risk_register[e2].mitigation");
    addresses.forEach(at => {
      const { refused } = apply([{ op: "extend", at, value: "x", why: "probe" }]);
      refused.forEach(r => expect(r.reason).not.toMatch(/there is no entry|has no field|is not an address|does not exist/)); // refused for what it is, never for not being found
    });
  });

  it("counting from zero, the benchmark's commonest mistake, is refused with what does exist", () => {
    const { refused, blueprint } = apply([{ op: "set", at: "steps[0].instructions", value: "x", why: "w" }]);
    expect(refused.map(r => r.reason)).toEqual(['there is no entry "0" in steps. Its entries are 1, 2, 3']);
    expect(blueprint).toEqual(BASE);
  });

  it("a label does not shift when an entry before it is removed", () => {
    const { blueprint, refused } = apply([
      { op: "remove", at: "risk_register[e1]", why: "Not a risk of this design" },
      { op: "set", at: "risk_register[e2].mitigation", value: "Shield and re-route", why: "Shielding alone does not hold" },
    ]);
    expect(refused).toEqual([]);
    expect(blueprint.risk_register).toEqual([{ risk: "Micrometeoroids", impact: "high", mitigation: "Shield and re-route" }]);
  });

  it("a list is never replaced whole: a shorter one is refused, a longer one adds what is new", () => {
    const shorter = apply([{ op: "set", at: "steps[1].checklist", value: ["margin"], why: "simpler" }]);
    expect(shorter.refused[0].reason).toMatch(/^steps\[1\]\.checklist is a list with the entries e1, e2, e3\./);
    expect(shorter.blueprint.steps[0].checklist).toEqual(BASE.steps[0].checklist);
    const longer = apply([{ op: "set", at: "steps[1].checklist", value: ["margin", "ageing", "temperature", "redundancy"], why: "w" }]);
    expect(longer.blueprint.steps[0].checklist).toEqual(["margin", "ageing", "temperature", "redundancy"]);
    // The same through an object: a field left out of its list is named, never silently dropped.
    const inside = apply([{ op: "set", at: "steps[1]", value: { checklist: ["margin"], title: "Size it" }, why: "w" }]);
    expect(inside.refused[0].reason).toMatch(/^steps\[1\]\.checklist is a list with entries of its own/);
    expect(inside.blueprint).toEqual(BASE); // whole or not at all: the title was not changed either
  });

  it("steps, requirement dispositions and the operator's objective are not removed or edited away", () => {
    const { refused, blueprint } = applyOperations({ ...BASE, objective: "The operator's" }, [
      { op: "remove", at: "steps[3]", why: "Shorter" }, { op: "remove", at: "requirement_dispositions[Q1]", why: "Hard" }, { op: "set", at: "objective", value: "A smaller one", why: "Feasible" },
      { op: "set", at: "steps[1].confidence", value: "Established", why: "It is clear" }, { op: "set", at: "steps[1].step", value: 9, why: "Reorder" }, { op: "remove", at: "goal", why: "w" },
    ], { schema: BLUEPRINT_SCHEMA });
    expect(refused.map(r => r.number)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(blueprint).toEqual({ ...BASE, objective: "The operator's" });
  });

  it("merging two steps loses nothing either held, and every reference follows", () => {
    const { blueprint, refused, changes } = apply([{ op: "merge", at: "steps[2]", to: "steps[1]", value: { title: "Size pack and radiator together" }, why: "They share the load profile" }]);
    expect(refused).toEqual([]);
    const [one, three] = blueprint.steps;
    expect(blueprint.steps.map(s => s.step)).toEqual([1, 3]);
    expect(one.title).toBe("Size pack and radiator together");
    expect(one.instructions).toBe("Compute the depth of discharge.\n\nPlace the panels.");
    expect(one.checklist).toEqual(["margin", "ageing", "temperature", "view factor"]);
    expect(one.components).toEqual(["M1", "M2"]);
    expect(one.depends_on_steps || []).toEqual([]); // it does not come to depend on itself
    expect(three.depends_on_steps).toEqual([1]);
    expect(blueprint.requirement_dispositions[0].where).toEqual([1]);
    expect(planErrors(blueprint)).toEqual([]);
    expect(changes[0].before).toContain("Lay out the radiator"); // what ended is kept on the record
  });

  it("a large restructuring is a composition: split a step by adding one and moving work into it", () => {
    const { blueprint, refused } = apply([
      { op: "add", at: "steps", value: { step: 4, title: "Profile the load", instructions: "Measure it over one orbit.", validation: "Repeat", phase: "P1" }, why: "Sizing hid a measurement" },
      { op: "move", at: "steps[1].substeps[1b]", to: "steps[4].substeps", why: "It is the measurement" },
      { op: "add", at: "steps[1].depends_on_steps", value: 4, why: "The pack is sized from it" },
    ]);
    expect(refused).toEqual([]);
    expect(blueprint.steps[0].substeps).toEqual([{ substep: "1a", details: "Eclipse length" }]);
    expect(blueprint.steps[3].substeps).toEqual([{ substep: "1b", details: "Load profile" }]);
    expect(blueprint.steps[0].depends_on_steps).toEqual([4]);
  });

  it("a new entry gets its name from code; a reference to something that does not exist is refused", () => {
    const { blueprint, refused } = apply([
      { op: "add", at: "architecture.components", value: { name: "Heater", responsibility: "Keep cells warm" }, why: "Eclipse is cold" },
      { op: "add", at: "steps[1].derived_from", value: "C9", why: "It supports this" },
      { op: "set", at: "goal", value: "Hold it", finding: "F7" },
      { op: "set", at: "goal", value: "Hold it" },
    ], { handles: new Set(["C1"]), findings: new Set(["F1"]) });
    expect(blueprint.architecture.components[2]).toEqual({ id: "M3", name: "Heater", responsibility: "Keep cells warm" });
    expect(refused.map(r => r.reason)).toEqual(["cites C9, which is not a handle of the prior material", "cites F7, which is not a finding it was given", 'needs the finding it answers, or its reason in "why"']);
  });

  it("the record is the proof: replayed on the base it gives this Blueprint, and a tampered one is caught", () => {
    const { blueprint, accepted, changes } = apply([{ op: "set", at: "goal", value: "Hold 400 W through every eclipse", finding: "F1" }, { op: "add", at: "success_criteria", value: "Holds it after five years", why: "Ageing" }]);
    expect(applyOperations(BASE, accepted, { schema: BLUEPRINT_SCHEMA }).blueprint).toEqual(blueprint);
    const final = { ...blueprint, refinement: { method: "operations", operations: accepted, changes, dispositions: [{ finding: "F1", action: "resolved", change: "goal: rewritten" }] } };
    const inputs = { "blueprint:assembly": { blueprint: BASE }, "blueprint:critique": { findings: [{ id: "F1" }] } };
    expect(refinementErrors(final, inputs)).toEqual([]);
    const thinned = clone(final);
    thinned.steps[0].instructions = "Compute it.";
    expect(refinementErrors(thinned, inputs)).toEqual(["the Blueprint is not what its recorded operations make of its base"]);
  });
});

describe("the final Blueprint of a run is made by operations", () => {
  const good = { op: "set", at: "goal", value: "Pilot", why: "The pilot is the deliverable" };
  const answer = (operations, declined = []) => ({ assessment: "a", summary: "s", operations, declined });

  it("the model is asked for operations, never for the document, and the draft it reads carries the addresses", async () => {
    const { status } = await executeJanus(params("full"));
    expect(status).toBe("completed");
    const [prompt] = promptsOf("blueprint");
    expect(prompt).toContain("HOW YOU CHANGE IT — OPERATIONS");
    expect(prompt).toContain("│ steps[2].dependence[R1].takes: What step 2 takes from R1");
    expect(prompt).not.toMatch(/COMPLETE final Blueprint|word for word/);
    const { output, validation } = stageOf("blueprint");
    expect(validation).toMatchObject({ valid: true, errors: [] });
    expect(output.goal).toBe("Pilot");
    expect(output.steps[0].interfaces).toEqual(["Operator console API"]);
    expect(output.refinement).toMatchObject({ method: "operations", dispositions: [{ finding: "F1", action: "resolved", change: "steps[1].interfaces: added steps[1].interfaces[e1]" }] });
    expect(output.refinement.changes[0]).toEqual({ path: "goal", what: "rewritten", reason: "The pilot is the deliverable", before: "A city-wide autonomous transit service, reached through a district pilot" });
  });

  it("accepted repairs survive a retry: the second call supplies only what the first got wrong", async () => {
    h.llm.sequence.blueprint = [
      answer([good, { op: "add", at: "steps[0].interfaces", value: ["Console API"], finding: "F1" }]), // one right, one counted from zero
      answer([{ op: "add", at: "steps[1].interfaces", value: ["Console API"], finding: "F1" }]),
    ];
    const { status } = await executeJanus(params("full"));
    expect(status).toBe("completed");
    expect(attemptsOf("blueprint").map(a => a.outcome)).toEqual(["schema_failure", "succeeded"]);
    const [, retry] = promptsOf("blueprint");
    expect(retry).toContain("RETRY NOTICE — attempt 2 of this same stage. Code applied 1 of your operations and KEEPS them");
    expect(retry).toContain("│ - goal: rewritten");
    expect(retry).toContain('operation 2 (add steps[0].interfaces): there is no entry "0" in steps. Its entries are 1, 2, 3');
    expect(retry).toContain("finding F1 is not answered");
    const { output } = stageOf("blueprint");
    expect([output.goal, output.steps[0].interfaces]).toEqual(["Pilot", ["Console API"]]); // from two different calls
    expect(output.refinement.operations).toHaveLength(2);
  });

  it("a session lost between the two calls continues from the recorded answers, with the same operations kept", async () => {
    h.llm.sequence.blueprint = [answer([good])];
    h.llm.transport.blueprint = [null, "unreached"]; // the first call settles; the retry never reaches the platform
    const first = await executeJanus(params("full"));
    expect(first).toMatchObject({ status: "running", refused: { stageKey: "blueprint" } });
    h.llm.transport = {};
    h.llm.sequence.blueprint = [answer([{ op: "add", at: "steps[1].interfaces", value: ["Console API"], finding: "F1" }])];
    h.llm.prompts.length = 0; h.llm.stages.length = 0;
    expect((await resumeJanus(first.runId)).status).toBe("completed");
    expect(promptsOf("blueprint")[0]).toContain("Code applied 1 of your operations and KEEPS them");
    expect(stagesOf("blueprint")).toHaveLength(1); // the same revision
    expect(stageOf("blueprint").output).toMatchObject({ goal: "Pilot", refinement: { operations: [{ at: "goal" }, { at: "steps[1].interfaces" }] } });
  });

  it("an answer that reached the server and not the session is settled from the record, operations applied", async () => {
    h.llm.transport.blueprint = "drop";
    const { runId, status } = await executeJanus(params("full"));
    expect(status).toBe("completed"); // the record is the evidence: read back in the same session
    expect(stageOf("blueprint").output.refinement.method).toBe("operations");
    h.reset();
    h.llm.transport.blueprint = "late";
    const late = await executeJanus(params("full"));
    expect(late.unresolved).toBe("blueprint");
    await h.finishPending();
    expect(await reconcileJanus(late.runId)).toMatchObject({ settled: true });
    expect(stageOf("blueprint")).toMatchObject({ status: "succeeded", output: expect.objectContaining({ goal: "Pilot" }) });
    expect(runId).toBeTruthy();
  });

  it("a finding nobody answers fails the revision however often it is asked; one declined with its reason does not", async () => {
    h.llm.override.blueprint = answer([good]);
    expect((await executeJanus(params("full"))).status).toBe("partial");
    expect(stageOf("blueprint")).toMatchObject({ status: "failed", error_class: "schema_failure" });
    expect(stageOf("blueprint").validation.errors).toEqual(["finding F1 is not answered: no operation that could be applied names it, and it is not declined with a reason"]);
    h.reset();
    h.llm.override.blueprint = answer([good], [{ finding: "F1", reason: "Step 1 has no interface: it is a decision" }]);
    expect((await executeJanus(params("full"))).status).toBe("completed");
    expect(stageOf("blueprint").output.refinement.dispositions).toEqual([{ finding: "F1", action: "declined", reason: "Step 1 has no interface: it is a decision" }]);
  });

  it("an operation that still cannot be applied at the last attempt is recorded on the Blueprint, not paid for again", async () => {
    const answered = { op: "add", at: "steps[1].interfaces", value: ["Console API"], finding: "F1" }, lost = { op: "set", at: "steps[7].validation", value: "x", why: "w" };
    h.llm.sequence.blueprint = [answer([answered, lost]), answer([lost]), answer([lost])];
    expect((await executeJanus(params("full"))).status).toBe("completed");
    expect(attemptsOf("blueprint")).toHaveLength(3);
    expect(stageOf("blueprint").output.refinement.not_applied).toEqual([{ operation: "set steps[7].validation", reason: 'there is no entry "7" in steps. Its entries are 1, 2, 3' }]);
  });

  it("a requirement is not weakened in silence: the change is computed and its reason demanded", async () => {
    const answers = { op: "add", at: "steps[1].interfaces", value: ["Console API"], finding: "F1" };
    const weaken = (why) => ({ op: "set", at: "requirement_dispositions[Q1]", value: { disposition: "deferred", reasoning: "later" }, finding: "F1", ...(why ? { why } : {}) });
    h.llm.sequence.blueprint = [answer([answers, weaken()]), answer([]), answer([])];
    expect((await executeJanus(params("full"))).status).toBe("partial");
    expect(stageOf("blueprint").validation.errors[0]).toMatch(/^requirement Q1 went from implemented → deferred: say in the operation's "why"/);
    h.reset();
    h.llm.sequence.blueprint = [answer([answers, weaken("The pilot site is not available before the permit")])];
    await executeJanus(params("full"));
    expect(stageOf("blueprint").output.refinement.scope_changes).toEqual([{ requirement: "Q1", what: "implemented → deferred", reason: "The pilot site is not available before the permit" }]);
  });

  it("confidence follows what a step cites, by code: a new citation needs its dependence and sets the label", async () => {
    h.llm.override.cogito = { ...h.out.cogito, claims: [...h.out.cogito.claims, { ...h.out.cogito.claims[0], id: "C2", tag: "Speculative" }] };
    const cite = { op: "add", at: "steps[1].derived_from", value: "C2", finding: "F1" };
    h.llm.sequence.blueprint = [answer([cite]), answer([{ op: "add", at: "steps[1].dependence", value: { on: "C2", takes: "The latency margin", if_false: "The pilot would need its own network" }, finding: "F1" }])];
    expect((await executeJanus(params("full"))).status).toBe("completed");
    expect(promptsOf("blueprint")[1]).toContain("step 1: cites C2 without saying what it takes from it");
    expect(stageOf("blueprint").output.steps[0]).toMatchObject({ derived_from: ["C1", "corpus:1", "C2"], confidence: "Speculative" });
  });

  it("a repair that was claimed and is not one is asked for again; an audit item nobody claimed buys no call", async () => {
    const criteria = clone(h.pipeline["blueprint:criteria"]("")), expansion = clone(h.pipeline["blueprint:expansion"]("ACTUS: Key Recommendations [pattern:"));
    criteria.risk_register.push({ risk: "Permit delay", impact: "high", mitigation: "File early" });
    h.llm.override["blueprint:criteria"] = criteria; h.llm.override["blueprint:expansion"] = expansion;
    const skeleton = clone(h.pipeline["blueprint:skeleton"]("ACTUS: Key Recommendations [pattern:"));
    skeleton.steps.forEach(s => { s.derived_from = s.derived_from.filter(x => !x.startsWith("pattern:")); s.dependence = s.dependence.filter(d => !d.on.startsWith("pattern:")); });
    h.llm.override["blueprint:skeleton"] = skeleton; // the audit: no step is traced to a formal emergent pattern
    const answers = { op: "add", at: "steps[1].interfaces", value: ["Console API"], finding: "F1" };
    h.llm.sequence.blueprint = [answer([answers, { op: "extend", at: "goal", value: "It is emergent.", finding: "X1" }]), answer([])];
    await executeJanus(params("full"));
    expect(stageOf("blueprint:assembly").output.audit.findings).toEqual([{ criterion: "emergence", detail: "no step is traced to a formal emergent pattern" }]);
    expect(promptsOf("blueprint")[1]).toContain("X1 is still there after the operations that name it — emergence: no step is traced to a formal emergent pattern");
    h.llm.sequence.blueprint = [answer([answers])];
    h.llm.stages.length = 0;
    await executeJanus(params("full"));
    expect(h.llm.stages.filter(s => s === "blueprint")).toHaveLength(1);
    expect(stageOf("blueprint").output.refinement.still_open).toEqual(["emergence: no step is traced to a formal emergent pattern"]);
    expect(deriveQualification(viewOf(stageOf("blueprint").run_id)).release.released).toBe(false); // recorded is not released
  });

  it("a substantive refinement works the same way on the evaluated Blueprint, and its evaluator sees what was replaced", async () => {
    h.llm.verdicts.elegance = "fail";
    const { runId } = await executeJanus(params("full"));
    h.llm.verdicts = {};
    h.llm.sequence.blueprint = [answer([{ op: "set", at: "steps[2].instructions", value: "Run the pilot in one district for ninety days, with a stop rule.", finding: "E1" }])];
    const before = h.llm.prompts.length;
    expect(await refineJanus(runId)).toMatchObject({ cycle: 1, qualification: "qualified" });
    const [refine, evaluate] = h.llm.prompts.slice(before);
    expect(refine).toContain("│ goal: Pilot"); // the evaluated Blueprint, not the assembled draft
    expect(refine).toContain("elegance evidence");
    expect(evaluate).toContain('"before": "Do it"');
    expect(evaluate).not.toContain('"operations":'); // the machine record is not what is judged
  });

  it("an operation sent again is neither refused nor applied twice, and it may name the finding it answers", async () => {
    const more = { op: "extend", at: "steps[1].instructions", value: "Record every intervention of the operator.", why: "The stop rule needs it" };
    h.llm.sequence.blueprint = [
      answer([good, more]), // F1 is not answered
      answer([{ op: "replace", at: "blueprint.goal", value: "Pilot", why: "The pilot is the deliverable" }, { ...more, finding: "F1" }]), // the same two again, one written differently, one now claimed for F1
    ];
    expect((await executeJanus(params("full"))).status).toBe("completed");
    const { output } = stageOf("blueprint");
    expect(attemptsOf("blueprint")).toHaveLength(2);
    expect(output.steps[0].instructions.match(/Record every intervention/g)).toHaveLength(1);
    expect(output.refinement.operations).toHaveLength(2);
    expect(output.refinement.not_applied).toBeUndefined();
    expect(output.refinement.dispositions).toEqual([{ finding: "F1", action: "resolved", change: "steps[1].instructions: extended" }]);
  });

  it("a finding declined once stays declined: the retry is told so and need not say it again", async () => {
    h.llm.override["blueprint:critique"] = { ...h.pipeline["blueprint:critique"](""), findings: [1, 2].map(n => ({ ...h.pipeline["blueprint:critique"]("").findings[0], id: `F${n}` })) };
    h.llm.sequence.blueprint = [
      answer([], [{ finding: "F2", reason: "Step 2 names its interface already" }]), // F1 is left open, and nothing was applied
      answer([{ op: "add", at: "steps[1].interfaces", value: ["Console API"], finding: "F1" }]),
    ];
    expect((await executeJanus(params("full"))).status).toBe("completed");
    expect(promptsOf("blueprint")[1]).toContain("│ - finding F2: declined — Step 2 names its interface already");
    expect(stageOf("blueprint").output.refinement.dispositions).toEqual([
      { finding: "F1", action: "resolved", change: "steps[1].interfaces: added steps[1].interfaces[e1]" },
      { finding: "F2", action: "declined", reason: "Step 2 names its interface already" },
    ]);
  });

  it("asking for what is already so buys no call: it is recorded, and a finding it names is still unanswered", async () => {
    const answers = { op: "add", at: "steps[1].interfaces", value: ["Console API"], finding: "F1" }, idle = { op: "set", at: "steps[1].title", value: h.pipeline["blueprint:skeleton"]("").steps[0].title, why: "It is clear" };
    h.llm.sequence.blueprint = [answer([answers, idle])];
    await executeJanus(params("full"));
    expect(attemptsOf("blueprint")).toHaveLength(1);
    expect(stageOf("blueprint").output.refinement.not_applied).toEqual([{ operation: "set steps[1].title", reason: "steps[1].title already says exactly this: nothing would change" }]);
    h.reset();
    h.llm.sequence.blueprint = [answer([{ ...idle, finding: "F1" }]), answer([answers])];
    await executeJanus(params("full"));
    expect(promptsOf("blueprint")[1]).toContain("finding F1 is not answered"); // a claim that changes nothing is not a repair
    expect(promptsOf("blueprint")[1]).toContain("steps[1].title already says exactly this");
  });
});

describe("the operator's material is read, and an omission shows before it propagates", () => {
  const VISION = ["# Relay vision", "## 1. Power", "The relay must hold 400 W through eclipse.", "## 2. Crew", "People will live beside it for years.", "## 3. Notes", "See the handbook."].join("\n");
  const config = params("full", { queryText: VISION });

  it("each faculty reads the sections it bears on; an unread or invented section is refused only when it settles", () => {
    const corpus = clone(h.out.corpus), judge = (output, settling = true) => stageIntegrity("corpus", output, { inputs: { "@config": config }, settling });
    expect(judge(corpus)).toEqual(["corpus.source_reading empty: the operator's material has 4 sections. Say what this expertise finds in the ones it bears on"]);
    expect(judge({ ...corpus, source_reading: [{ section: "S2", reading: "Depth of discharge decides the mass" }] })).toEqual([]); // no inventory is asked for
    expect(judge({ ...corpus, source_reading: [{ section: "S9", reading: "x" }, { section: "S3", reading: "" }] })).toEqual([
      'corpus.source_reading[0]: "S9" is not a section of the operator\'s material (S1 to S4)', "corpus.source_reading S3: says nothing. Leave a section out when this expertise finds nothing in it"]);
    expect(judge(corpus, false)).toEqual([]); // a revision recorded before this existed stays what it was
    expect(stageIntegrity("corpus", corpus, { inputs: { "@config": params("full") }, settling: true })).toEqual([]); // no sections, nothing owed
  });

  it("the prompt numbers the sections and asks for the readings before the conclusions", () => {
    const { prompt } = compileStage({ stageKey: "animus", config });
    expect(prompt).toContain("│ S3 — 2. Crew");
    expect(prompt.indexOf('"source_reading"')).toBeLessThan(prompt.indexOf('"boundary_checks"'));
    expect(compileStage({ stageKey: "animus", config: params("full") }).prompt).not.toContain("source_outline");
  });

  it("a section the brief set aside and a faculty found something in is shown to every stage that builds on the brief", () => {
    const brief = { coverage: [{ section: "S2", disposition: "requirements", requirements: ["Q1"] }, { section: "S3", disposition: "context", note: "Colour" }, { section: "S1", disposition: "context", note: "Title" }, { section: "S4", disposition: "context", note: "Reference" }], requirements: [{ id: "Q1", text: "Hold 400 W" }] };
    const domains = { corpus: { source_reading: [{ section: "S2", reading: "Mass" }] }, animus: { source_reading: [{ section: "S3", reading: "Years beside a machine is a relationship, not a site condition" }] } };
    const check = sourceCheck(VISION, brief, domains);
    expect(check.set_aside).toEqual([{ section: "S3", title: "2. Crew", found: ["animus: Years beside a machine is a relationship, not a site condition"] }]);
    expect(check.unread).toEqual(["S1 — Relay vision", "S4 — 3. Notes"]);
    ["blueprint:candidates", "blueprint:skeleton", "blueprint:critique"].forEach(stageKey => {
      const { prompt } = compileStage({ stageKey, config, inputs: { "blueprint:brief": brief, ...domains } });
      expect(prompt).toContain("label=source_check");
      expect(prompt).toContain("Years beside a machine is a relationship");
    });
    expect(sourceCheck(VISION, brief, {})).toBeNull(); // no reading was recorded: nothing is claimed
  });
});

describe("the search, the dependence and the way back from Actus are held at settlement", () => {
  const settle = (key, output, inputs = {}, over = {}) => stageIntegrity(key, output, { inputs: { ...inputs, "@config": params("full", over) }, settling: true });
  const SHOWN = "ACTUS: Key Recommendations [pattern:";

  it("candidates grow out of a search: too few ideas, one vantage, or two candidates of one origin are refused", () => {
    const sound = h.pipeline["blueprint:candidates"]("");
    expect(settle("blueprint:candidates", sound)).toEqual([]);
    expect(settle("blueprint:candidates", { ...sound, landscape: [] })[0]).toMatch(/^landscape empty/);
    expect(settle("blueprint:candidates", { ...sound, landscape: sound.landscape.map(i => ({ ...i, vantage: "Engineering" })) })).toEqual([expect.stringMatching(/fewer than three vantage points/)]);
    const twins = clone(sound);
    twins.candidates[1].grown_from = twins.candidates[0].grown_from;
    expect(settle("blueprint:candidates", twins)).toEqual([expect.stringMatching(/^two candidates are grown from the same idea/)]);
    expect(settle("blueprint:candidates", { ...sound, landscape: sound.landscape.slice(0, 5) })).toEqual(expect.arrayContaining([expect.stringMatching(/^landscape holds 5 ideas for 4 candidates/)]));
  });

  it("at high novelty the expected answers alone are not a search", () => {
    const safe = clone(h.pipeline["blueprint:candidates"](""));
    safe.candidates.forEach((c, i) => { c.grown_from = [["I1"], ["I2"], ["I3"], ["I1", "I2"]][i]; });
    expect(settle("blueprint:candidates", safe, {}, { noveltyDial: "high" })).toEqual([expect.stringMatching(/^novelty is high, but every candidate is grown from the likelier half/)]);
    expect(settle("blueprint:candidates", safe)).toEqual([]);
  });

  it("a citation says what it contributes and what would change without it; the same words twice are not two reasons", () => {
    const inputs = { "blueprint:brief": h.pipeline["blueprint:brief"](""), actus: h.out.actus }, sound = clone(h.pipeline["blueprint:skeleton"](SHOWN));
    expect(settle("blueprint:skeleton", sound, inputs)).toEqual([]);
    const bare = clone(sound);
    bare.steps[0].dependence = [{ on: "C1", takes: "Latency", if_false: "" }];
    expect(settle("blueprint:skeleton", bare, inputs)).toEqual([expect.stringMatching(/^step 1: cites C1 without saying/), expect.stringMatching(/^step 1: cites corpus:1 without saying/)]);
    const echoed = clone(sound);
    echoed.steps[0].dependence.forEach(d => { d.takes = "It supports the step"; });
    expect(settle("blueprint:skeleton", echoed, inputs)).toEqual([expect.stringMatching(/^dependence: the same "takes" is given for more than one citation/)]);
  });

  it("a recommendation the plan implements is carried out by a named substep", () => {
    const inputs = { "blueprint:skeleton": h.pipeline["blueprint:skeleton"](SHOWN) }, sound = clone(h.pipeline["blueprint:expansion"](SHOWN));
    expect(settle("blueprint:expansion", sound, inputs)).toEqual([]);
    delete sound.steps[1].substeps[0].carries;
    expect(settle("blueprint:expansion", sound, inputs)).toEqual(["R1: implemented in step 2, but no substep there lists R1 in carries"]);
  });
});

describe("the evaluator looks for itself", () => {
  const evaluate = async (output) => { h.llm.override.qualification = output; return executeJanus(params("full")); };
  const answer = (over = {}) => ({ census: [{ quote: "pilot autonomous transit", obligation: "A pilot", carried: "yes", where: [1] }], first_reading: "r", intellectual_surplus: ["s"], input_restatement: [],
    objective_preservation: { preserved: "yes", lost: [] }, substantive_errors: [], strongest_objection: "o",
    verdicts: Object.fromEntries(["problem_understanding", "non_obviousness", "disciplined_novelty", "elegance", "explanatory_compression", "feasibility_without_domestication", "adversarial_robustness", "utility"].map(id => [id, { quote: "autonomous transit", reason: "x", verdict: "pass" }])), ...over });

  it("it is told to take its own census and is not shown the generator's list of requirements", async () => {
    await executeJanus(params("full"));
    const [prompt] = promptsOf("qualification");
    expect(prompt).toMatch(/TAKE YOUR OWN CENSUS/);
    expect(prompt).not.toContain("operator_objective");
    expect(prompt).not.toContain("Run a bounded pilot before scaling"); // the brief's requirement text
    expect(prompt.indexOf('"quote":"exact words that decide it"')).toBeLessThan(prompt.indexOf('"verdict":"pass or fail"'));
  });

  it("an obligation its own census finds uncarried fails the objective, even when its summary answer says preserved", async () => {
    const { runId } = await evaluate(answer({ census: [{ quote: "pilot autonomous transit", obligation: "Run it in a real city", carried: "no", where: [] }] }));
    const q = deriveQualification(viewOf(runId));
    expect(q.criteria.filter(c => c.applies && c.verdict === "fail").map(c => c.id)).toEqual(["feasibility_without_domestication"]);
    expect(q.release.released).toBe(false);
  });

  it("words that stand nowhere are not evidence: the evaluation is asked for again, and says which", async () => {
    const invented = answer();
    invented.verdicts.elegance.quote = "a masterpiece of systems thinking";
    await evaluate(invented);
    expect(attemptsOf("qualification").map(a => a.outcome)).toEqual(["schema_failure", "schema_failure", "schema_failure"]);
    expect(promptsOf("qualification")[1]).toContain("qualification.verdicts.elegance.quote: these words are in neither the Blueprint nor the query");
    expect(h.db.Run[0]).toMatchObject({ status: "completed", released_blueprint_stage_id: "" });
  });

  it("a quotation is compared as words: layout, case and an ellipsis do not matter, a changed word does", () => {
    const source = [flatText("The relay must hold **400 W** through eclipse,\nevery orbit.")];
    expect(quotedIn("Hold 400 W through Eclipse", source)).toBe(true);
    expect(quotedIn("The relay must hold … every orbit", source)).toBe(true);
    expect(quotedIn("hold 300 W through eclipse", source)).toBe(false);
    expect(quotedIn("", source)).toBe(false);
  });
});