// COMPLETE EXPORTS (2026-12-30; P-1 V.H, P-2 §12: "complete qualification, refinement and release information in exports").
// The defect on record: the Markdown export wrote the fields its layout knew, so the mechanisms, hypotheses, formal models,
// moral reasoning and 18 of the 25 subdomain perspectives never left the app, and nothing said whether a Blueprint had
// been released. Here every field a contract declares is filled with a text of its own: what is forgotten is missing by name.
import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("@/api/base44Client", async () => ({ base44: (await import("@/lib/janus/testPlatform")).platform.base44 }));

import { platform as h } from "@/lib/janus/testPlatform";
import { executeJanus, refineJanus } from "@/lib/janus/browserAdapter";
import { loadRunView } from "@/lib/janus/stageStore";
import { composeRunView } from "@/lib/janus/runView";
import { JANUS_SCHEMA } from "@/components/janus/janusSchema";
import { reconstructFullJson, reconstructFullMarkdown } from "@/components/janus/exportUtils";
import { standingOf, carriedIn, handlesOf, titleOf } from "@/lib/janus/runRecord";
import { INTERSECTION_KEYS } from "@/lib/janus/stageModel";
import { PAIRS } from "@/lib/janus/protocolRegistry";

const params = (over = {}) => ({ queryText: "# Riverton\n\nHow should it pilot transit?", executionMode: "full", outputMode: "Blueprint", blueprintLevel: "L3", noveltyDial: "medium", refreshEnabled: false, ...over });
const run = async (over) => loadRunView((await executeJanus(params(over))).runId);
const flat = (s) => String(s).replace(/\s+/g, " ");
const leaves = (x, out = []) => { if (typeof x === "string") out.push(x); else if (x && typeof x === "object") Object.values(x).forEach(v => leaves(v, out)); return out; };
/** A value with every field the schema declares; each text names where it stands. */
const filledBy = (schema, at) => (schema.enum ? schema.enum[0] : schema.type === "string" ? `[${at}]` : schema.type === "number" ? 7 : schema.type === "boolean" ? true
  : schema.type === "array" ? [filledBy(schema.items || { type: "string" }, `${at}#1`), filledBy(schema.items || { type: "string" }, `${at}#2`)]
  : schema.properties ? Object.fromEntries(Object.entries(schema.properties).map(([k, s]) => [k, filledBy(s, `${at}.${k}`)])) : {});

beforeEach(() => h.reset());

describe("nothing a run holds is missing from its exports", () => {
  const PAIR = { type: "object", properties: Object.fromEntries(["insight", "tension", "resolution", "mechanism", "consequence", "formalization", "epistemic_status"].map(k => [k, { type: "string" }])) };
  const keys = Object.keys(JANUS_SCHEMA.properties);
  const outputs = { ...Object.fromEntries(keys.map(k => [k, filledBy(JANUS_SCHEMA.properties[k], k)])), ...Object.fromEntries(INTERSECTION_KEYS.map((k, i) => [k, filledBy(PAIR, PAIRS[i].id)])) };
  delete outputs.synthesis.intersection_matrix; // stored as six stages of their own
  const view = composeRunView({ id: "r1", query_text: "q", execution_mode: "full", output_mode: "Blueprint", status: "partial", storage_model: "staged_v1", refresh_enabled: true, created_date: "2026-12-30T00:00:00.000000" },
    Object.entries(outputs).map(([stage_key, output], i) => ({ id: `s${i}`, run_id: "r1", stage_key, revision: 1, status: "succeeded", output, depends_on: [], created_date: "2026-12-30T00:00:00.000000" })));

  it("the Markdown holds every text of every field each contract declares, in all 25 perspectives and every research stage", () => {
    const md = flat(reconstructFullMarkdown(view)), { "blueprint:assembly": assembly, ...rest } = outputs;
    const expected = leaves({ ...rest, audit: assembly.audit }); // the assembled draft is a pure merge of the stages beside it
    expect(expected.length).toBeGreaterThan(900);
    expect(expected.filter(l => !md.includes(l))).toEqual([]);
  });

  it("the JSON holds every artifact as it is stored, the research and the draft included", () => {
    const json = JSON.parse(reconstructFullJson(view));
    ["refresh", "corpus", "cogito", "animus", "actus", "blueprint"].forEach(k => expect(json[k]).toEqual(outputs[k]));
    PAIRS.forEach((p, i) => expect(json.synthesis.intersection_matrix[p.id]).toEqual(outputs[INTERSECTION_KEYS[i]]));
    expect(json._blueprint_reasoning["blueprint:assembly"]).toEqual(outputs["blueprint:assembly"]);
    expect(json._research["refresh:sources"]).toEqual(outputs["refresh:sources"]);
  });

  it("lists that steps cite by place are numbered, so corpus:2 can be found", () => {
    const md = reconstructFullMarkdown(view);
    expect(md).toContain("2. [corpus.constraints#2]");
    expect(md).toContain("2. [animus.boundary_checks#2]");
  });
});

describe("an export says how the result stands before it says anything else", () => {
  it("a released Blueprint: that it is, by which criteria, written by which models", async () => {
    const view = await run(), md = reconstructFullMarkdown(view), json = JSON.parse(reconstructFullJson(view));
    expect(json._standing).toMatchObject({ released: true, label: "JANUS-QUALIFIED", criteria: { met: 13, of: 13 }, refinement: { cycles: 0, most: 2 } });
    expect(md.indexOf("**JANUS-QUALIFIED**")).toBeLessThan(md.indexOf("## Blueprint\n"));
    const asked = new Set(h.db.RunStage.map(s => s.provenance?.model?.requested).filter(Boolean));
    expect(json._standing.authors.map(a => a.requested).sort()).toEqual([...asked].sort());
    json._standing.authors.forEach(a => expect(a).toMatchObject({ standing: "verified" }));
    expect(md).toContain("Written by AI models under the Janus protocol.");
    expect(json._standing.calls.made).toBe(h.db.RunAttempt.length);
    expect(json._lineage.find(l => l.stage_key === "corpus")).toMatchObject({ model: { role: "domain" }, calls: [{ attempt: 1, outcome: "succeeded", effective_model: expect.any(String), finish_reason: "stop" }] });
    expect(json._lineage.find(l => l.stage_key === "blueprint:assembly")).toMatchObject({ model: null, method: "deterministic", calls: [] });
  });

  it("one that failed: not released, with each failed standard, its reason and the strongest objection, all above the plan", async () => {
    h.llm.verdicts = { elegance: "fail" };
    const view = await run(), md = reconstructFullMarkdown(view), above = md.slice(0, md.indexOf("## Blueprint\n"));
    expect(standingOf(view)).toMatchObject({ released: false, criteria: { met: 12, of: 13 } });
    expect(above).toContain("not released");
    expect(above).toContain("Satisfies many constraints with minimal unnecessary machinery. elegance evidence");
    expect(above).toContain("*strongest objection:* o");
    expect(above).not.toContain("JANUS-QUALIFIED**");
  });

  it("one refined as often as is allowed and still failing: unqualified, and how often it was refined", async () => {
    h.llm.verdicts = { utility: "fail" };
    const { runId } = await executeJanus(params());
    await refineJanus(runId);
    await refineJanus(runId);
    const view = await loadRunView(runId), md = reconstructFullMarkdown(view);
    expect(standingOf(view)).toMatchObject({ released: false, refinement: { cycles: 2, most: 2, state: "limitation_reported" } });
    expect(md).toMatch(/Refined 2 times after evaluation, of at most 2/);
    expect(md).toContain("### Refinement");
    expect(md).toContain("Refined in cycle 2");
  });

  it("another model answered: said in the standing, and the run is not presented as complete", async () => {
    h.llm.effective = { corpus: "gpt-4o-mini" };
    const s = standingOf(await run());
    expect(s.released).toBe(false);
    expect(s.open[0]).toMatchObject({ kind: "incomplete", text: expect.stringContaining("gpt-4o-mini") });
    expect(s.authors.find(a => a.standing === "substituted")).toMatchObject({ effective: "gpt-4o-mini", stages: ["corpus"] });
  });

  it("a historical run: never assessed, its models unknown, and no verdict is invented for it", () => {
    const view = composeRunView({ id: "old", query_text: "Design a grid", execution_mode: "full", status: "completed", blueprint: { goal: "A grid", steps: [{ step: 1, title: "Survey", instructions: "Do it", derived_from: "C1" }] }, cogito: { claims: [{ id: "C1", text: "c" }] } });
    const s = standingOf(view), md = reconstructFullMarkdown(view);
    expect(s).toMatchObject({ historical: true, released: false, criteria: null, evaluation: null, authors: [] });
    expect(md).toContain("never assessed against the quality criteria");
    expect(md).toContain("The models were not recorded.");
    expect(md).not.toMatch(/## Versions|Quality criteria\*\*/);
  });
});

describe("what was asked, and the way back", () => {
  it("the query and the documents travel with the result; a query of many lines breaks nothing", async () => {
    const text = "# Charter\n\nThe lighthouse.";
    const view = await run({ documents: [{ name: "charter.md", media_type: "text/markdown", bytes: 30, sha256: "b".repeat(64), text, method: "text", notes: [] }] });
    const md = reconstructFullMarkdown(view), front = md.split("---\n")[1].trim().split("\n");
    front.forEach(l => expect(l).toMatch(/^[a-z_]+: \S/));
    expect(front).toContain('title: "Riverton"');
    expect(md).toContain("> How should it pilot transit?");
    expect(md).toContain(`| D1: charter.md | text | ${text.length} | ${"b".repeat(64)} |`);
    expect(JSON.parse(reconstructFullJson(view))._documents[0].text).toBe(text);
  });

  it("from a recommendation to the step and the substep that carry it out, with what they take from it", async () => {
    const view = await run(), at = carriedIn(view.artifacts.blueprint);
    expect(at.R1).toEqual([{ step: 2, title: "Pilot", takes: "What step 2 takes from R1", if_false: "Step 2 would be planned differently", substeps: ["2a"] }]);
    expect(reconstructFullMarkdown(view)).toContain("| R1: Pilot one district | 2: Pilot | 2a |");
    expect(handlesOf(view.artifacts)).toMatchObject({ C1: { text: "Edge inference cuts latency" }, "corpus:1": { text: "Grid latency under 200 ms" }, "animus:1": { text: "No covert data capture" }, "pattern:quantum_foresight": { label: "Quantum Foresight Model" } });
    expect(reconstructFullMarkdown(view)).toContain("- **C1** gives What step 1 takes from C1. If it did not hold: Step 1 would be planned differently");
  });

  it("a live Refresh is exported with its record and what code settled about the sources", async () => {
    h.sources.of = { "https://journal.example.org/physics": { standing: "missing", note: "the site has no such page (404)" } };
    const view = await run({ refreshEnabled: true }), md = reconstructFullMarkdown(view);
    expect(md).toMatch(/26 findings were reported and 25 admitted\. Of 26 sources, code confirmed 25, .* and threw out 1\./);
    expect(md).toContain("## Live research record");
    expect(md).toContain("the site has no such page (404)");
  });

  it("a title is the first thing the operator wrote, short enough to be one", () => {
    expect(titleOf({ query_text: "\n\n## **Vision** of a relay\nmore" })).toBe("Vision of a relay");
    expect(titleOf({ query_text: "word ".repeat(60) }).length).toBeLessThanOrEqual(112);
    expect(titleOf({})).toBe("Untitled run");
  });
});