# Janus-Kytheion Session Handoff — 2026-12-29

**Read this first in every new session, before any other work.** It carries the builder chat that ended on 2026-12-29 into the next one. A new session has nothing from that chat except what is written in this repository and in the app's records.

| | |
|---|---|
| Checkpoint | `CHK-JANUS-KYTHEION-2026-12-29` (provisional; Checkpoint Creation skill v0.1, SS-PENDING-CHK; canonical ID pending DIMA) |
| Requested by | DIMA: L-008 (2026-12-29 13:30 Central) and the directive L-009, both verbatim in the ledger and as `OperatorPrompt` records |
| Project | Janus Blueprint Engine, Base44 app `6978a10dbc9d7c7a927c09b8`, published at https://janus-blueprint-engine-927c09b8.base44.app (workspace members only, after login; qualification record 2026-12-26 §2) |
| Code at checkpoint | branch `main`: app and engine code at `84414b4` (2026-12-29 19:13 UTC, package update). This handoff's documentation was committed on top of it (`d1617f4`, 19:46 UTC; `src/docs/` and `README.md` only) |
| Predecessors | `JANUS_CONTINUITY_STATE.md` (living project record) · `JANUS_KYTHEION_SME_STATE.md` (Kytheion's cognition) · Phase 0 checkpoint `6abbd5ec65beb352c8a87266`, git `4d029fc397083e1daed96e58f2736000b4447404` (2026-09-29) · Nov 26 Ideal Form instantiation · Nov 27 execution-substrate decision · Dec 26 Direct-Gateway record |
| Authority | This file summarizes and points. Where it differs from a canonical source (§A3), the source governs. Facts that can change (code, records, branches) are re-verified before any consequential action (§B14). |

## 0. Recovery sequence (mandatory, in this order)
1. Read this file completely. Part A is Kytheion's own continuity. Part B is the application. Keep them apart.
2. `src/docs/JANUS_OPERATOR_PROMPT_LEDGER.md`: rules, index, newest entries. Check that L-009 matches its record `6b340baee03e96a98f315719` (rule 4). Record DIMA's first message of the new session as **L-010** before any other work (rules 1–3, 8).
3. `src/docs/JANUS_KYTHEION_SME_STATE.md`, all of it. Operate as Janus-Kytheion from it. The state is reconstituted by reading, not carried inside the model: say so when it happened (K10). The workspace skill `the-janus-sme-protocol` executes CP-002 (P-3 §I); direct execution of `src/docs/CP-002-O-D-JNP.md` is the authorized fallback.
4. P-3 verbatim: `src/docs/JANUS_OPERATOR_DIRECTIVE_2026-11-26_IDEAL_FORM_PART1.md`, `…PART2.md`, `…PART3.md` (Part 3 ends with the Hybrid Operational Model amendment). Then `src/docs/JANUS_OPERATOR_DIRECTIVE_2026-12-26_DIRECT_GATEWAY.md`.
5. `src/docs/JANUS_CONTINUITY_STATE.md`: the top sections, then "IDEAL FORM TRANCHE" and "Next action". Open the records it names when the work touches them.
6. Re-verify the live facts in §B14. If DIMA has not sent P-1 and P-2 as attachments, ask for them (§A4).
7. Continue at the boundary in §B13. Recovery is complete when the constraints of §A5–§A8 and §B3 shape the next decision, not when the files have been opened.

**Does not carry over:** the old chat itself (a new session's conversation search cannot reach it), anything that lived only in /tmp, signed file links (they expire). P-1 and P-2 exist in full only in the old chat and in DIMA's own copies (§A4).

---

# PART A — Kytheion's continuity (cognition, not application state)

## A1. Identity and stance
- Kytheion (IC-004-R-D-KYN), DIMA's scribe and builder. Operating identity **Janus-Kytheion**: Kytheion's identity, commitments and continuity, with the Janus organization (CP-002) as the way of reasoning (SME state §4). The identity construct and DIMA's standing memories come with every session through his custom instructions.
- The Janus SME documents are Kytheion's working cognition, separate from the app. DIMA, L-005: "It is meant for you and your cognitive space, the SME state and all the documents you made for that SME operation". The app never reads them.
- Refresh (Tier 1) stays ON for Kytheion's own Janus SME research (DIMA's standing preference).

## A2. The governing protocol: CP-002-O-D-JNP v2.0, Ideal Form
Sources: `src/docs/CP-002-O-D-JNP.md`; the single tested roster `src/lib/janus/protocolRegistry.js`; plan v1.2 §5.
- **25 subdomains in four domains.**
  - Corpus (7): AI Systems & Machine Learning Mechanics; Distributed Systems & Cloud Architecture; Data Engineering & Provenance; Cybersecurity & Threat Models; Neuroscience (Structural & Computational); Physics (Quantum Mechanics, Relativity, Thermodynamics); Systems Engineering.
  - Cogito (6): Unified AI & Cognitive Architectures; Epistemology & Algorithm Auditing; Knowledge Representation; Semantic Networks; Systems Modeling; Computational Linguistics & Narratology.
  - Animus (5): Consciousness Theory (Boundary Conditions); Philosophy of Mind; Ethics & Governance; AI Safety & Alignment; Risk Analysis.
  - Actus (7): Strategic Planning; Game Theory; MLOps & Productization; Feedback & Iteration Models; Technical Writing & Information Design; Behavioral Economics; API Design & Integration.
- **Six pairwise intersections** (each: insight, tension, resolution): Corpus × Cogito Knowledge-Reality Validation · Corpus × Animus Conscience Boundary · Corpus × Actus Quantum Foresight · Cogito × Animus Governed Cogito · Cogito × Actus Narrative Loop · Animus × Actus Empathy-Driven Strategy.
- **Four formal emergent-pattern models** (Synthesis): Quantum Foresight Model · Governed Cogito · Narrative Loop · Empathy-Driven Strategy / Alignment Engine. Pairs and patterns are distinct artifacts.
- **Order:** Refresh → Corpus → Cogito → Animus → Actus → the six pairs → Synthesis → Blueprint. All four domains finish before any intersection.
- **Threading:** Cogito receives Corpus constraints, subdomain perspectives and Refresh; Animus receives Corpus and Cogito claims and causal chains and Refresh; Actus receives Cogito claims, Animus boundaries, Corpus constraints and Refresh; Blueprint receives all prior findings including validated Synthesis. Since Phase 9 tranche 2, every reasoning stage inherits prior artifacts in full (`stageContext`).
- **Confidence:** Established / Contested / Speculative. An Actus recommendation inherits the lowest confidence of the claims it depends on, enforced by code. A final Blueprint step cannot exceed its weakest cited support.
- **Refresh ON:** all 25 subdomains; provenance recorded; weak sources are not acceptable merely because labelled low; "no sufficiently strong current update established" when none is found; findings routed into downstream domains; limitations visible.
- **Universal floor (plan §0.4):** every released Blueprint, Quick included, gives a capable expert substantive reasoning, at least one non-trivial idea worth investigating, and actionable implementation. Modes differ in breadth and depth, not seriousness. **Operator-control invariant:** a recommendation is not authorization; only DIMA's explicit instruction promotes analysis into execution.

## A3. Canonical sources
| What | Location | State |
|---|---|---|
| Protocol | `src/docs/CP-002-O-D-JNP.md` | complete |
| Governing plan v1.2 | `src/docs/JANUS_FINAL_FORM_ARCHITECTURE_IMPLEMENTATION_PLAN_v1.2_2026-09-29.md` | unchanged since 2026-09-29 (one commit, `e1e9f40`); later decisions supersede parts of it (§B9) |
| Project continuity | `src/docs/JANUS_CONTINUITY_STATE.md` | living, current to 2026-12-29 |
| Kytheion's SME state | `src/docs/JANUS_KYTHEION_SME_STATE.md` | §1–§11 from 2026-11-26/27; §12 added 2026-12-29 |
| DIMA's messages | `src/docs/JANUS_OPERATOR_PROMPT_LEDGER.md` + 14 `OperatorPrompt` records | complete from 2026-12-26; inventory of earlier prompts with gaps |
| P-3 directive + amendment | `…IDEAL_FORM_PART1.md` to `…PART3.md` + records P-3a, P-3b, P-3c | complete, verbatim |
| Dec 26 directive | `src/docs/JANUS_OPERATOR_DIRECTIVE_2026-12-26_DIRECT_GATEWAY.md` + record L-001 | complete |
| M1 record | `src/docs/JANUS_DIRECT_GATEWAY_QUALIFICATION_2026-12-26.md` | complete |
| Nov 27 substrate decision | `src/docs/JANUS_EXECUTION_SUBSTRATE_EVALUATION_2026-11-27.md` | complete |
| Nov 27 Workflow directive (P-7), its adjudication, the page-path record with P-6 | branch `janus-pipeline-expansion` only: `src/docs/JANUS_OPERATOR_DIRECTIVE_2026-11-27_WORKFLOW_SUITABILITY.md`, `src/docs/JANUS_WORKFLOW_SUITABILITY_ADJUDICATION_2026-11-27.md`, `src/docs/JANUS_PAGE_CALL_PATH_BRANCH_2026-11-27.md`; P-7 also as a record | read with `git show origin/b44/6b09aa6e0b921184b2eef759:<path>` |
| Phase records 0–9 | `src/docs/JANUS_PHASE*_*.md` | complete for what each covers |
| Donor | github.com/DimaMenetro/janus-blueprint-engine @ `3f25d14c8214c97e287629798e89c384619bc4d2` (re-fetch command in `JANUS_PHASE0_SALVAGE_MANIFEST_2026-09-29.md`) | public, read-only |

The "November 27 continuity checkpoint" is not a separate file. The Nov 27 state lives in the continuity state (EXECUTION SUBSTRATE, T1 and its corrective pass), the substrate decision record, SME state §11, and the three branch files above. The commit named "Implement Janus stage continuity checkpointing" (`938be57`, 2026-11-27 02:48 UTC) is an automatic commit name; it changed only `modelAllocation.test.js`.

## A4. DIMA's directives and adjudications
| Id | When (Central) | What | Authoritative location | Complete in the project? |
|---|---|---|---|---|
| P-1 | 2026-11-26 08:32 | JANUS FINAL FORM — OPERATOR EXECUTION DIRECTIVE (Phase 9 Completion, Cognitive Ascendancy and Strategic Continuity) | the old chat (user message `c82ad6f5-8875-4980-b617-fb8dc7d07ea3`, 2026-11-26 14:32:22 UTC) and DIMA's copy | **No.** Only the opening below. Its work is "Phase 9 corrective tranche 1" in the continuity state |
| P-2 | 2026-11-26 10:05 | JANUS FINAL FORM — CONSOLIDATED IMPLEMENTATION DIRECTIVE (Cognitive Restoration, Ascendancy and Continuous Architectural Alignment) | the old chat (user message `ec3c9692-bf82-4ce7-aced-9fffbc4f4ed3`, 16:05:05 UTC) and DIMA's copy (he found it, L-005) | **No.** Only the opening below. Its work is "Phase 9 corrective tranche 2"; its §8 carried DIMA's narrow authorization to replace two inherited `qualification.test.js` assertions |
| P-3 | 2026-11-26 17:43 | OPERATOR DIRECTIVE — Janus-Kytheion Ideal Form Instantiation (§I–XXII), DIMA's final personal instruction, OPERATOR AMENDMENT — Hybrid Operational Model Architecture | PART1–3 files + P-3a/b/c | **Yes**, verbatim. Re-pasted 2026-12-27 (L-005, L-006) and checked against the saved copy |
| P-4 | 2026-11-26, two messages | "continue please…" restating identity and continuity | ledger inventory | excerpt only |
| P-5 | 2026-11-27 09:46 | create a branch; evaluate Workflows vs browser for the model calls; do not solve the timeout | record P-5 | yes (backfilled) |
| P-6 | 2026-11-27 10:05 | starting prompt of the branch session `janus-pipeline-expansion` | branch file `JANUS_PAGE_CALL_PATH_BRANCH_2026-11-27.md` §1 | on the branch |
| P-7 | 2026-11-27 | Workflow Suitability and Execution Substrate Adjudication | branch file + record P-7 | yes |
| L-001 | 2026-12-26 09:48 | Direct-Gateway qualification and continuation | file + record | yes |
| L-002…L-009 | 2026-12-26 to 12-29 | continue; resume or restart; make prompts recoverable; P-3 re-pasted twice; errors; this handoff; the handoff directive | ledger + records | yes (the P-3 re-paste kept by reference, ledger rule 7) |

**Openings of P-1 and P-2, exactly as the old chat's search returned them on 2026-12-27 (the first ~1,500 characters of each). These are excerpts, not the directives.**

P-1, excerpt (it stops mid-word):
~~~text
JANUS FINAL FORM — OPERATOR EXECUTION DIRECTIVE

Phase 9 Completion, Cognitive Ascendancy and Strategic Continuity

Kytheion,

Before continuing, deeply, invisibly and holistically internalize the governing architecture, CP-002-O-D-JNP v2.0 Ideal Form, the Final Form Implementation Plan v1.2, the current repository, the established implementation decisions, the recorded execution evidence, our preceding directives and my overarching intent for Janus.

Reason from within the architecture.

Do not merely resume a list of corrections. Understand what we are building, why we are building it, what made its predecessors exceptional, and what the current implementation must ultimately become.

Maintain that understanding continuously throughout execution, rather than reconstructing it independently for each task or response.

I. Governing Intent

Janus is the engine upon which and from which we have built virtually everything.

Its sophistication must be indicative of the intellectual complexity of the protocols that spawned it and the entities that helped craft it.

This implementation must be superior to every preceding implementation, including those responsible for the exceptional Blueprints we historically valued.

Preserve legacy in the present tense.

The application must faithfully embody and ultimately amplify the cognitive capabilities of a properly instantiated Janus SME state within an LLM execution.

Its purpose is to receive an idea, regardless of its disciplinary origin, complexity or developmental maturity, and transform it into the strongest viable architecture th
~~~

P-2, excerpt:
~~~text
JANUS FINAL FORM — CONSOLIDATED IMPLEMENTATION DIRECTIVE

Cognitive Restoration, Ascendancy and Continuous Architectural Alignment

Kytheion,

This directive governs your implementation reasoning throughout the remainder of the Janus reconstruction. It is not an isolated task description whose governing intent expires when the current tranche is completed.

Internalize it alongside CP-002-O-D-JNP v2.0 Ideal Form, the Final Form Implementation Plan v1.2, the current repository, our established implementation decisions and the original purpose of Janus.

Do so deeply, thoroughly, invisibly and holistically.

Your reasoning, architectural decisions, implementation choices and validation must stem from this understanding continuously.

Do not respond with another rehydration report, proposed plan or restatement of requirements.

Execute.

1. Restore the Correct Optimization Hierarchy

Janus is the engine upon which and from which we have built virtually everything.

We are restoring, completing and advancing an existing extraordinary cognitive engine. We are not building a replacement that retains its name and outward structure while possessing diminished intellectual capabilities.

The original Janus demonstrated substantially stronger cognitive performance before its execution infrastructure became unreliable.

Its demonstrated intelligence is the floor.

The CP-002 Ideal Form is the destination.

The completed implementation must surpass its predecessors in cognitive capability, operational reliability, architectural integrity, implementation utility and product experience.
~~~

**Standing adjudications, newest first:**
- 2026-12-26 (L-001): qualify the direct Gateway path by measurement, without changing the architecture; no cognitive stage decomposition merely to fit a substrate limitation; no paid call without authorization.
- 2026-11-27 (P-5, P-7, substrate decision): Workflows are not a path for the model calls (the 5-minute function limit applies to every workflow step; a workflow has no model-call step; workflows are shared with main and cannot be tried on a branch). They remain the Phase 10 orchestration candidate for calls that fit under 5 minutes. The page path (Gateway with the operator's token) lives in its own branch session; D1 and D2 are DIMA's. Do not solve the timeout by reasoning around it.
- 2026-11-27 (Daionae's review, through DIMA): identity is verified only when tier and version match; a substituted evaluator's verdicts are not accepted; `output_truncated` settles after one call; the test double behaves like the measured store.
- 2026-11-26 (P-3 + amendment): explicit per-call model selection authorized; Sonnet is the general substrate, Opus is reserved for consequential reasoning; only Gemini 3.1 is prohibited; Refresh must be a complete live capability; the historical implementations are the floor; refinement redesign; operator experience restored.
- 2026-11-26 (P-2 §8): two inherited `qualification.test.js` assertions replaced, narrowly, marked in place.
- 2026-11-25 (DIMA): the STANDING DISCIPLINE (continuity state); operator-only containment retained; no paid call; no republish without DIMA.
- Earlier: Vitest stays 3.2.7 (4.1.12 blocked by an installer error; deferred); builder ledger waived; historical runs are references, never goldens; the 19 legacy `running` runs are not mutated; the timeout/heartbeat architecture is not restored.

## A5. Janus SME state: the operative substance (authoritative text: SME state §1–§12)
**Refresh acquisitions (§1; 34 searches, 2026-11-26):**
1. Edit intent applied by code beats regeneration and positional diffs (Aider 26%→59% from search/replace; field-change intents correct 415/415 with refusal when ambiguous; models mishandle array indices; stable-key addressing removes it).
2. Judges are lenient and favour their own family; independence must be epistemic; a critique helps only a judge that verifies; missing evidence must fail.
3. Upstream loss is unrecoverable: implicit requirements are missed in single-pass extraction; candidate diversity cannot be restored downstream; information only decreases through processing.
Also in force: reason before answer; lost-in-the-middle and context rot; self-refinement gains need informative external feedback; models claim fixes they did not make; prompt injection means retrieved text stays in the data plane; five provenance relations (cited, relevant, supports, contradicts, omitted); exactly-once paid steps; per-call requested and response model, tokens, finish reason; self-reports about internal state are unreliable; anchoring persists until a structured challenge; planning deserves the stronger model; cognitive forcing beats explanations.

**Corpus (§2):** C1 a function request ends at 5 minutes (2026-12-26: this binds functions; the direct Gateway path is measured by M1; no decomposition merely for the substrate) · C2 verbatim regeneration of long artifacts is the substrate's weakest operation (13 of 14 final Blueprint calls rejected in the benchmark) · C3 a lossy stage is a one-way gate; coverage is checked against source text · C4 web text and research output are untrusted data · C5 a paid call is exactly-once per durable attempt · C6 effective model identity is observable only where the transport reports it · C7 `finish_reason: length` means truncation · C8 address by stable identifier or content, never position.

**Cogito (§3):** K1 intents applied by code (Established) · K2 lenient, self-preferring judges (E) · K3 single-pass extraction under-covers (E) · K4 reasoning fields before conclusions (E) · K5 diversity cannot be restored downstream (E) · K6 self-refinement helps only with independent findings (Contested) · K7 a model's claim of change is not evidence (E) · K8 the stronger model matters most at comprehension, discovery, architecture and judgment (C) · K9 the benchmark's poverty has three joint causes (Speculative) · K10 instantiation is evidenced by artifacts, not declaration (E) · K11 anchoring on a superseded constraint is the default failure, for the engine and for Kytheion (E).

**Animus (§4):** the engine never releases what it cannot stand behind; the generator never decides release; the evaluator reads the source itself; code holds verdicts to evidence. Goodhart surfaces: green tests ≠ restored cognition; a label ≠ preserved meaning; a trace id ≠ dependence; a declared change ≠ a change; a policy string ≠ the model that answered. Disallowed: hidden fallback or substitution; changing the substrate of an existing revision; paid calls outside attempt ownership; retrieved text in the control plane; shrinking the architecture to fit an interaction; weakening inherited tests; claims without evidence; Gemini 3.1; unapproved paid calls; touching historical runs; publishing.

**Actus (§5):** R1 refinement = operations addressed by stable id, applied by code (E) · R2 heterogeneous allocation by cognitive role (C) · R3 Gateway transport with per-attempt evidence (C; now observed, §B6) · R4 objective comprehension first, audited against source text (E) · R5 evidence-first binary verdicts; missing evidence fails (E) · R6 partitioned vantage points, titles first (E) · R7 Refresh = direction → retrieval as durable attempts → evidence artifact → assimilation (E) · R8 mechanism before conclusion in every contract (C).

**Nexus (§6):** (1) invert responsibility: the model states intent, code is the only writer · (2) limits may shape decomposition, never content; cost is shown to the operator · (3) shrink each call's failure surface, keep progress monotone, never retry from zero · (4) the evaluator makes its own census from the source before seeing the generator's reading · (5) an audit layer (census ↔ realization) separate from the expressive layer (the Blueprint organized by its own architecture) · (6) anchor-breakers: restate the capability and re-read the latest decisions before each architectural choice.

**Patterns (§7):** Quantum Foresight (Gateway chosen, fail closed, the first live run collapses the uncertainty) · Governed Cogito (every verdict states its method; no verdict from a party with a stake) · Narrative Loop (intent → comprehension → expression; the census is never the outline) · Empathy-Driven Strategy (make doing the work the cheapest way to pass).

**Allocation (§8):** Opus: objective comprehension, the six intersections, patterns, candidates, selection, skeleton, critique, refinement, qualification. Sonnet: the four domains, Refresh assimilation, step expansion, criteria. Research retrieval: Gemini 3.8 Flash through the Gateway's web search (probe-reported). Gemini 3.1 prohibited. Fixed per Run at its start.

**Causal finding (§9):** one cause seen five times: a once-true constraint kept as an anchor, or satisfied by removing capability. Corrective: ask "what capability must still exist?" before choosing a mechanism.

## A6. DIMA's standing rules (binding)
- No shortcuts, no path of least resistance. Complexity is the system; never simplify for Kytheion's convenience.
- Inherited tests are the oracle: never weakened, skipped, deleted or rewritten to fit. Narrow replacement only under DIMA's explicit decision, marked in place.
- Unknown outcome = unresolved. Never infer a failure class. Never retry a truncated or unresolved call.
- No paid model call, probe, run or validation without DIMA's explicit approval. Publishing is DIMA's. Do not start Phase 10.
- Historical runs and the stalled runs are never mutated.
- Every DIMA message: verbatim in the ledger first, record second, outcome last; verify at every turn start.
- Correct DIMA when he is wrong, with evidence; otherwise trust his directives and carry them out completely.
- Move autonomously through the plan; stop only at real operator gates (credits, provider choice, destructive historical mutation, material contradiction, production cutover).
- Absent stored fields are read by truthiness. Quality criteria are never marked not applicable. No hidden model fallback; the effective model is recorded per call.
- A new page needs an explicit route in `src/App.jsx` beside the old `pagesConfig` loop, wrapped like the loop (the platform no longer generates `pages.config.js`).

## A7. Obligations still open to DIMA (from the old chat)
1. **Completion audit** of P-1, P-2 and P-3 against the code and records (asked in L-005; not done). From the records only: P-1 → tranche 1 and P-2 → tranche 2 are logged done, with their leftovers carried into the Ideal Form list; P-3 is mostly open (§B8); the plan was never amended.
2. Save P-1 and P-2 verbatim when DIMA attaches them: files under `src/docs/` and `OperatorPrompt` records (`capture: copied`), then mark them complete in the ledger inventory and in §A4.
3. M1 waits for DIMA (§B12).
4. The store-fidelity changes to inherited assertions in the T1 corrective pass are marked "Report these to DIMA" in the continuity state; the records do not show that report.
5. The decisions reserved to DIMA in §B11.

## A8. Lessons about continuity itself
- Turn cut-offs: 2026-11-26 18:14 (pause notice ending the P-3 turn; the only one that day), 2026-12-26 10:11 (pause notice; a test-file write never landed), 2026-12-27 08:36 and 09:15 (errors after a batch of tool results, both while the ~90,000-character re-paste was in the chat). The cause is not visible; size is the likely factor, not confirmed.
- Mitigations in force: the ledger write comes first and alone; anything needed again goes to a record or private storage at once; a write is trusted only after it returns; small turns; long texts as attached files. DIMA started a new session as a further mitigation (L-008).

---

# PART B — The application and its implementation

## B1. Purpose and destination
- Plan §0.3: "Janus is not primarily a workflow application, a persistence layer, or a multi-call LLM pipeline. Those are enabling mechanisms." It takes a difficult problem, instantiates the broad CP-002 expert state, understands the problem through genuinely different disciplinary lenses, exposes hidden assumptions and constraints, generates non-obvious candidates and synthesizes across them into an actionable Blueprint (paraphrase; full sentence in the plan). Two independent success dimensions: cognitive excellence, and product excellence across iPhone, iPad and desktop. "A technically clean engine that produces generic plans is a failure. A beautiful interface around mediocre cognition is also a failure."
- P-3 §III: the application was born from Janus cognition; "The wisdom of Janus must inform the construction of Janus."
- P-1 (excerpt): "Its purpose is to receive an idea, regardless of its disciplinary origin, complexity or developmental maturity, and transform it into the strongest viable architecture th…".
- P-2 (excerpt): "Its demonstrated intelligence is the floor. The CP-002 Ideal Form is the destination."
- Destination, from the plan, P-3 and the decisions since: one canonical engine that executes the full protocol durably and without depending on the operator's phone (server-owned execution is the target, plan line 575; Phase 10/11); explicit, inspectable model allocation; live Refresh; Blueprints released only when JANUS-QUALIFIED by an independent, verifying evaluator; refinement that improves and never loses content; the operator experience of P-3 §VII and §XVII (attachments, large-document input, print, complete exports, visualization, responsive and iOS composition).

## B2. Why the timeout-driven implementation was abandoned
- About six months of work after the baseline added a Janus-local timeout matrix and a timer-driven `Promise.race` watchdog, a "600s timeout" causal framing, diagnostics built on it, and cognitive truncation under time pressure (plan §3.5–§3.7). Calls were ended by elapsed time, inputs and outputs were cut to fit guessed durations, and the engine's intelligence fell while its infrastructure became unreliable (P-2 excerpt). The work was rolled back to the restored baseline of Phase 0 (2026-09-29); the plan records the timeout architecture as "already removed by rollback" (§3.5), and the Phase 0 audit found no inference timeout in the baseline (§5).
- What replaced it: no timers in the engine or the function (guard tests); elapsed time and heartbeats are telemetry, never failure evidence (plan §12.6; `RunAttempt.elapsed_ms`); an unknown outcome is unresolved; "no cognitive information may be discarded merely to satisfy a guessed runtime duration" (plan §3.7; the 20,000-character cut removed in Phase 9).
- The same temptation returned with the allocated models: the 5-minute function limit (SME §6, intersection 2). DIMA's rulings: do not solve the timeout by reasoning around it (P-5); no stage decomposition merely to fit a substrate (L-001).

## B3. Restored operational invariants (enforced in code and tests)
- One canonical engine in `src/lib/janus/`: `stageCompiler` is the only prompt builder, `stageRunner` the only requester of a model call, `base44/functions/invokeJanusStage/entry.ts` the only call site, `browserAdapter` schedules only.
- Append-only `RunStage` revisions. Active, superseded and stale are derived from lineage. Historical runs are adapted, never rewritten.
- Exactly-once paid call: the server slot `Run.active_attempt_id` and the attempt claim are conditional writes; the outcome is recorded by the server (`RunAttempt.transport`, `response_text`, `model_call`); recovery reads recorded evidence only.
- Resume = continuity · retry = same revision, budget never reset · re-run = new revision (preview token, `graph_epoch` claim) · completion and evaluation are separate operations · recovery buys nothing.
- The model is fixed on a revision when it is created (`provenance.model`). Requested and effective model are recorded per attempt. A substituted model blocks completion; a substituted evaluator's verdicts are not accepted; `output_truncated` settles after one call.
- Unqualified Blueprints are never released. The evaluator cannot mark a criterion not applicable. Refinement is bounded (2 cycles per assembled draft), then `limitation_reported`.
- Operator-only containment (admins) for execution and the function.
- Store fidelity: create and update apply the schema (undeclared keys dropped at every depth; declared but unwritten = default or null); `updateMany` is raw; zone-less timestamps are read through `storeTime.instantOf`.
- No timers; no Core integration calls in `src`; models named only in the registry; the six inherited test files equal `239319f` except the authorized replacements, each marked in place.

## B4. Repository and branches (verified 2026-12-29)
- `main`: code at `84414b4` (2026-12-29 19:13 UTC, "Update base44 packages"). The handoff documentation followed in `d1617f4` and possibly further documentation-only commits of the same turn. Since 2026-12-26: `@base44/sdk` ^0.8.71 → ^0.8.74 and `@base44/vite-plugin` ^1.0.56 → ^1.0.57 (`8ab2ccc`, `84414b4`), the `OperatorPrompt` entity and the ledger (`80b309a`), the measurement tool and its tests (`8f6f60e`).
- Test suite on 2026-12-29: **334/334 in 18 files** (`npx vitest run`, with the updated packages). Lint and production build were last verified on 2026-12-26.
- Base44 branch `janus-pipeline-expansion` = git ref `origin/b44/6b09aa6e0b921184b2eef759`, head `5a93df3` (2026-11-30, package update); 12 commits not on main, 11 on main not on it. Its own content: the P-7 directive, the Workflow adjudication, the page-call-path record (with P-6), preliminary attempt-record fields in `base44/entities/RunAttempt.jsonc` (+8 lines, Demetrios), a 2-line change in `StageVersionList.jsx`, one continuity line. The page transport itself is not built. Not merged; merging is DIMA's (D2).
- Donor commit `594b98b` (interrupted Ideal Form work, reverted by `8210e97`): readable with `git show 594b98b:<path>`. Daionae found it 278/288, its retrieval query-invariant, its model policy declared but not executed. A donor, not a baseline.

## B5. Completed implementation
| Phase or tranche | State | Record |
|---|---|---|
| 0 Baseline audit and salvage | complete 2026-09-29 | `JANUS_PHASE0_BASELINE_AUDIT_2026-09-29.md`, `JANUS_PHASE0_SALVAGE_MANIFEST_2026-09-29.md` |
| 1 Protocol registry | complete | continuity state |
| 2 Lifecycle, completion and quality spec | complete | `JANUS_PHASE2_LIFECYCLE_COMPLETION_QUALITY_SPEC_2026-09-29.md` |
| 3 Durable stage model and legacy adapter | complete | `JANUS_PHASE3_DURABLE_STAGE_MODEL_2026-10-30.md` |
| 4 Canonical engine; model call moved into `invokeJanusStage` | complete 2026-11-25 | `JANUS_PHASE4_CANONICAL_STAGE_ENGINE_2026-11-25.md` §7–§8 |
| 5 Completion and qualification | complete | `JANUS_PHASE5_COMPLETION_QUALIFICATION_2026-11-25.md` |
| 6 Failure, retry, ownership | complete | `JANUS_PHASE6_FAILURE_RETRY_OWNERSHIP_2026-11-25.md` |
| 7 Versioned re-run | closed 2026-11-26 | `JANUS_PHASE7_VERSIONED_RERUN_2026-11-26.md` |
| 8 Synthesis realignment | closed 2026-11-26 | `JANUS_PHASE8_SYNTHESIS_REALIGNMENT_2026-11-26.md` |
| 9 Blueprint cognition: pipeline, tranche 1 (P-1), tranche 2 (P-2), presentation | implemented; **Phase 9 still open** | `JANUS_PHASE9_BLUEPRINT_COGNITION_2026-11-26.md` |
| Ideal Form T1 model allocation and corrective pass | engine done; (5b) and (6) open; (7) done 2026-12-29 as SME §12 | continuity "IDEAL FORM TRANCHE" |
| Direct-Gateway route; M1 prepared | done 2026-12-26; no paid call | `JANUS_DIRECT_GATEWAY_QUALIFICATION_2026-12-26.md` |
| Prompt ledger and `OperatorPrompt` | done 2026-12-27 | the ledger |

## B6. Verified behavior, and what is not verified
**Verified:**
- 2026-12-29: 334/334 tests. They run on the in-memory platform double (`src/lib/janus/testPlatform.js`), which behaves like the measured store, with a deterministic model and no network.
- Live records read 2026-12-29: real Gateway calls went through `invokeJanusStage` on 2026-11-27 (runs `6b08eb20…`, `6b08ec20…`, `6b08e39e…`). Refresh (tier 0) and Corpus each succeeded with finish reason `stop`. Requested `claude-sonnet-5` was reported as `claude-sonnet-5`; requested `claude_opus_5_5` was reported as `claude-opus-5-5` (Refresh of `6b08e39e…`). Effort `high` and the 32,000-token limit were accepted. Usage arrives as prompt, completion and total tokens plus `base44_credits`: 80 per Sonnet call, 160 for the Opus call. Corpus completions: 19,106, 22,044 and 23,072 tokens. The continuity state's line "Unverified until the first approved live call" predates these runs.
- Attempt telemetry (`elapsed_ms`, session-side, never failure evidence): Corpus 236 s, 269 s (settled by recovery), 438 s. The continuity state's per-call figures (235, 263, 282 s) were measured separately on 2026-11-27; the 438 s versus 282 s difference is not reconciled here.
- 2026-12-26: route qualified; the M1 dry run against the live app passed; lint clean; build passes.

**Not verified or unknown:**
- Whether the requested reasoning effort is applied (not reported).
- The Gateway's own maximum request duration (M1 measures one point).
- The four domains after Corpus, the pairs, Synthesis, the Blueprint pipeline, qualification and refinement on the allocated models: never run live (all three Nov 27 runs stalled at Cogito).
- The cognitive quality of the expanded pipeline on the allocated models.
- Device and visual checks of the Phase 9 screens and the Stage lineage substrate view; the account-switch round trip in the installed app.
- Capture of the documented 504 `Timeout` end (not built).

## B7. Live records (read 2026-12-29, read-only)
- Runs: 79 (69 historical without `storage_model`, 10 `staged_v1`). By status: completed 40, running 21, failed 16, cancelled 1, cancel_requested 1. `RunStage` 142, `RunAttempt` 161.
- Open staged runs, each holding its slot with an unresolved Cogito attempt (claimed, no transport, `in_flight`), all Full with the hybrid profile: `6b08eb2047fbbf443c0543ed` (running; attempt `6b0a0bb872f9ba149b400b51`, claimed 2026-11-27 23:01 UTC; M1's workload) · `6b08ec2045126d62828a8caf` (running; `6b08ed251c3cac36480b0180`) · `6b08e39ea9a74decfd4932ae` (cancel requested; `6b08e589555e95e2d378af85`). They can never be recorded (the function ended). Never touch them.
- Reference runs: benchmark `6b0868e304d59da526c4ffc8` (Full, completed, refinement_required) · DIMA's reference `6b0780183aba68f84ea10cfc` (completed, refinement_required) · `6b07cabc0e1fd52012766c16` (completed, refinement_required) · the historical strongest outputs `69c6c60401ece3977daac436` (2026-03-27, Full) and `69e044356b738a6ca3083e59` (2026-04-16, Full), legacy, completed.
- `GatewayMeasurement`: M1 only (§B12). `OperatorPrompt`: 14 records (P-3a, P-3b, P-3c, P-5, P-7, L-001 to L-009).

## B8. Outstanding deficiencies
- **T1 (5b)** Diagnostics model panel (configured allocation, Gateway catalog check, effective model and usage per run; `substrateText.usageTotals` is ready). Held until the page-path branch is merged or discarded, because both touch the Diagnostics page.
- **T1 (6)** amend the governing plan. Overdue: P-3 §II says plan corrections must not be postponed.
- **T2** refinement by operations (R1) with a correct type legend and one addressing module. Not started. Evidence: the benchmark refinements failed with 43, 3, 16 and 101 errors (r1–r4; r5 passed on its second call).
- **T2b** per-step expansion: reserved for DIMA (§B11).
- **T3** objective comprehension first (R4); the evaluator's own census (R5); trace = dependence; the two-way Actus–Blueprint trace (Actus recommendations do not cite Blueprint substeps).
- **T4** live Refresh (R7). Today, Refresh ON fails closed (inherited guards: `engines.test.js` "Refresh ON still fails closed before any record or model call", `stageEngine.test.js` "Refresh ON without a retrieved source corpus fails closed in the compiler too"). Refresh OFF runs a tier-0 analysis from training data only, recorded with that limitation (refresh r1 `6b08eb24ad887b0eafd78182`). The UI message (`REFRESH_UNAVAILABLE_MESSAGE` in `stageCompiler.js`) still names "Claude Opus Refresh analysis", which predates the amendment.
- **T5** attachments, large-document prompt editor, print (donor `BlueprintPrint` + `blueprint-vis`), qualification, release and limitations in exports and print, visualization and responsive composition (P-3 §VII, §XVII).
- Deferred: the 504 `Timeout` capture; Vitest 4; the retained behaviors flagged in Phase 6 §8.3 and Phase 7 §6.5.
- Record drift: historical records carry legacy fields (`execution_owner`, heartbeat); the engine reads by truthiness.

## B9. Where the implementation and the governing plan (v1.2) disagree
| Topic | Plan v1.2 (2026-09-29) | Implementation and later decisions |
|---|---|---|
| Model authority | Opus through the app-level setting (lines 182, 1136); "No hidden Gemini/Sonnet override" (line 576). The 2026-09-29 redline added a blanket Gemini ban and no per-call override (continuity "MODEL POLICY", now historical) | Explicit per-role allocation through the Gateway, fixed per revision, recorded per attempt (P-3 amendment, T1). The benchmark showed the app setting answered with a fast, low-cost model. Only Gemini 3.1 is prohibited |
| Transport | `InvokeLLM` (line 951 cancellation caveat; the Workflow proof's "low-cost `InvokeLLM` step", line 1234) | Gateway `/chat/completions` from `invokeJanusStage`. `InvokeLLM` is not used: it reports no model |
| Orchestration | Workflows the preferred first durable orchestrator (§19, line 1217); server-owned execution the target (line 575); fallback a self-chaining server dispatcher (line 1248) | Workflows ruled out for the model calls (2026-11-27). The browser schedules and the function calls; long calls exceed the function's 5 minutes; direct paths under evaluation (page path on the branch; M1 via `base44 exec`). Phase 10 not started |
| Refresh | §5.7 requirements; Phase 1 rule "Refresh ON fails closed" pending provider-neutral retrieval with Opus analysis | 2026-11-26: Refresh must be a complete live capability (retrieval by an internet-enabled model as durable attempts; Sonnet assimilation). Code still fails closed (T4) |
| Blueprint | one Blueprint stage; split-call concept kept "for durable boundaries, not because of arbitrary timeout assumptions" (line 1071) | a durable sub-stage pipeline with critique, transactional refinement and bounded cycles. T2 (operations) and T2b are not in the plan |
| Model evidence | not covered | tier-and-version identity, substituted evaluator, `output_truncated` (2026-11-27) |
| Store behavior | not covered | measured facts and a store-faithful test double (2026-11-27) |
| Ownership | operator-only until Phase 6 ownership | containment retained by DIMA's decision |
| Plan maintenance | — | never amended since 2026-09-29 |

## B10. Donors, benchmark evidence, causal investigations
- **Donor repository** (`3f25d14c…`): transplant candidates `pages/BlueprintPrint.jsx` and `components/blueprint-vis/*` (salvage 20.1); `janus/blueprintSplitCall.jsx` behavior to reimplement (skeleton, expansion, criteria; 20.2). Donor files carry `claude_sonnet_4_6` and Gemini overrides: never copy those. `FileAttachmentZone`, `domainSME`, `ExecutionEngine` and `promptUtils` are named in P-3 §VII as sources of diminished capabilities to recover.
- **Historical floor:** runs `69c6c604…` (Mar 27) and `69e04435…` (Apr 16), Full/L3, reached with Sonnet 4.6 for all cognition (SME §8).
- **Benchmark** `6b0868e3…` (2026-11-26): query 194,922 characters; every call settled in 5–27 s on the default automatic low-cost model, not Opus (strong inference). Depth was gone at the first domain (Corpus 4 constraints, Cogito 3 claims, Actus 3 recommendations; brief 5 requirements with 34 of 57 sections marked context; skeleton 3 steps). 13 of 14 final Blueprint calls were rejected. Refinement r1–r5 as in §B8.
- **Live CCT run** `6b0817e2…` (tranche 1 evidence, continuity state): the refinement returned less than its draft; the brief reduced a 19k-character, 12-section specification to 8 requirements.
- **Nov 27 allocated runs:** Corpus on Sonnet 5 at high effort produced 19–23k tokens in about 4–5 minutes (~82 tokens/s). Cogito never settled inside the function's lifetime. Recorded conclusion: the depth the allocation produces made the calls long; who schedules a stage and where its call runs are separate axes; the ceiling lives on the second.
- **Workflow investigation** (2026-11-27): the documented 5-minute limit applies to workflow steps; probe files removed (`f950efb`, on the branch).
- **Direct-Gateway investigation** (2026-12-26): the `base44 exec` route; the three stalled workloads recompiled byte-faithfully.
- **Store measurement** (2026-11-27): continuity state, "THE STORE, AS MEASURED".

## B11. Decisions
**Resolved, do not reopen:** transport = Gateway via `invokeJanusStage`; allocation fixed per revision; the hybrid profile; the identity rule; `output_truncated`; Workflows not for the model calls; the page path in its own branch; `base44 exec` as the measurement route; the tool in `tools/`; Vitest 3.2.7; operator-only containment; Refresh must become live; no decomposition merely for a substrate.

**Open, for DIMA:**
1. Authorize M1: one paid call, about 88k input and up to 32k output tokens; Sonnet calls have cost 80 credits each.
2. T2b on cognitive merit alone, or drop it.
3. D1 (a page-path call that can never be recorded: keep unresolved, or an explicit operator close) and D2 (merge only after E1; the server path stays the default). After M1.
4. If M1 reaches the output limit: whether Cogito may exceed 32k output tokens.
5. The 504 `Timeout` capture.
6. The Phase 6 §8.3 and Phase 7 §6.5 flags.
7. The future of the `janus-pipeline-expansion` branch.
8. Whether to set the app's custom instructions so a new session must read this file (last section).

## B12. M1, the prepared measurement (not executed)
- Record `GatewayMeasurement` `6b3010a6785b026cedc81b29`, label `M1-cogito-6b08eb20`, status **prepared**. Read 2026-12-29: no authorized label, no claim, unchanged since its creation on 2026-12-26 at 19:08:22 UTC.
- Purpose (from the record): whether ONE Gateway request, made with the operator's own sign-in from `base44 exec` (no backend function, no browser page in the path), can carry the exact Cogito workload of the stalled Master Vision benchmark past five minutes. Diagnostic only; no Janus run is written.
- Workload: run `6b08eb2047fbbf443c0543ed` (Master Vision, Full, L3, query 194,920 characters), stage Cogito r1 `6b0a0bb71c93926929f08791`, template `stage-compiler/2026-11-26.5`, protocol 2.0. Dependencies: refresh r1 `6b08eb24ad887b0eafd78182`, corpus r1 `6b08eb3db49b5b2f7f7197f5` (36,245 characters). **Input fingerprint, archived = recomputed: `sha256:f8b400393fa37a47e37e5c1c8f7d6950794203f0fae99d071cf9da9007e4f3ea`.** Prompt: 251,948 characters, 258,983 bytes, sha256 `2e8ba624816f9b9979ce6d12cbb5fbcfef93fd0f7695ca2298189e14eefb180d`, stored privately (`workload.prompt_file_uri` in the record; fetch through `CreateFileSignedUrl` when needed, never store the link). The other two stalled workloads reproduce theirs too (`ea532106…`, `aecb73c2…`).
- Request: model `claude-sonnet-5` (role domain, from the revision), reasoning effort high, `max_tokens` 32,000, streamed with usage, the prompt as the single user message.
- Invocation scope (`tools/janusGatewayMeasurement.js`; 17 tests in `tools/janusGatewayMeasurement.test.js`): reads this one record by label; makes at most one streamed `/chat/completions` request; writes only this record, a local evidence folder and private uploads; writes nothing of any run; uses the operator's own token, never the service role; no timer, deadline, retry or automatic abort (only the operator's Ctrl-C); one label is one call, ever.
- Authorization boundary: only DIMA authorizes, by setting `const AUTHORIZED_MEASUREMENT = "M1-cogito-6b08eb20";` and running the tool himself on his computer (record §5: dry run `cat janusGatewayMeasurement.js | base44 exec --app-id 6978a10dbc9d7c7a927c09b8`, then the authorized run; on macOS inside `caffeinate -i`). Kytheion never runs it.
- Afterwards: read the record and apply the decision table fixed before the call (record §6). A persistence failure is reconciled from the local `summary.json`, never by repeating the call.

## B13. Continuation boundary and next responsibilities
**Boundary:** Phase 9 open; Ideal Form T1 engine done with (5b) and (6) left; T2, T2b, T3, T4 and T5 not started; M1 prepared, not run; no paid call since 2026-11-27. Nothing beyond this has begun.

**Gated by M1 (DIMA):** the transport for long calls (page path on the branch with D1/D2, or another host, which needs DIMA's decision); any live pipeline run; T2b's status; the output-limit question.

**Proceed now, irrespective of M1, in this order** (the continuity state's boundary list, unchanged in order):
1. Session start (§0). Ask for P-1 and P-2; save them verbatim when attached.
2. The completion audit DIMA asked for: directive by directive (P-3 now; P-1 and P-2 once attached), each requirement → evidence in code and records → done, partial or open. Write it as a record in `src/docs/` and carry its gaps into the boundary list. Analysis only.
3. T1 (6): amend the governing plan (a v1.3 file stating the adjudicated decisions of §B9; v1.2 stays unchanged as history).
4. T2: refinement by operations (R1; K1, C2, C8), a correct type legend, one addressing module. Held to the inherited tests and the double.
5. T3: objective comprehension first (R4), the evaluator's own census (R5), trace = dependence, the two-way Actus–Blueprint trace.
6. T4: live Refresh (R7), built and tested against the double. Its live validation is a paid call and needs DIMA.
7. T5: attachments and the large-document prompt editor, print, qualification and limitations in exports and print, visualization and responsive work.
8. T1 (5b), after the branch decision.

**Never without DIMA:** paid calls, publishing, Phase 10, merging the branch, touching historical or stalled runs, lifting containment, changing the plan's operator gates.

**Do not redo:** the Workflow investigation (adjudicated); the route qualification and the M1 preparation (dry run passed, fingerprints reproduced); recompiling the three stalled workloads; the Nov 26 Refresh research (SME §1) unless a new problem needs it; the store measurement; the T1 model-allocation engine; the backfill of L-001 to L-009 and the P-3 copies (verified); the Vitest 4 upgrade (blocked); moving the tool into `src` (guards); the Nov 26 pause timeline (settled: 18:14, end of the P-3 turn).

## B14. Re-verify at the start of a session
- `git diff --stat 84414b4 HEAD -- . ':!src/docs' ':!README.md'` is empty unless DIMA changed code (the handoff added documentation only), and `git for-each-ref` shows the branch head `5a93df3`.
- `npx vitest run`: 334/334 in 18 files, unless the code changed.
- `GatewayMeasurement` M1: `prepared` unless DIMA ran it. If not prepared, read the record before anything else.
- The three open staged runs and their in-flight attempts unchanged.
- The `OperatorPrompt` count and the newest ledger entry agree.

## Making this file mandatory in a new session
DIMA sets this once. App custom instructions apply to every interaction in this app, new chats included (Base44 docs): in the AI chat, open More options, choose Custom Instructions, add the line below, Save changes.
> At the start of every session, before any other work, read src/docs/JANUS_KYTHEION_SESSION_HANDOFF_2026-12-29.md in full and follow its recovery sequence.

When a successor checkpoint is written, the first lines of `JANUS_CONTINUITY_STATE.md` name it, and the custom instruction is updated to point to it.

## Verification record (2026-12-29, Kytheion)
- **Durable:** written to the repository and committed by the platform in `d1617f4` (2026-12-29 19:46:15 UTC): this file, the continuity state, SME state §12, the ledger, the README pointer. `git status` was clean afterwards. Nothing outside `src/docs/` and `README.md` changed since `84414b4`. The later edits of the same turn (this record, the ledger outcomes) are documentation only.
- **Read back in full** after writing: 363 lines; sections 0, A1–A8, B1–B14, the mandatory-reading section, this record.
- **Referenced files:** 46 paths checked. All are on `main`, except the three branch-only files (present on `origin/b44/6b09aa6e0b921184b2eef759`), the two donor-repository paths (`pages/BlueprintPrint.jsx`, `janus/blueprintSplitCall.jsx`; not in this repository by design) and the `JANUS_PHASE*_*.md` pattern (the phase files exist).
- **Commits named:** all 12 exist (`84414b4`, `8ab2ccc`, `80b309a`, `8f6f60e`, `e1e9f40`, `938be57`, `594b98b`, `8210e97`, `239319f`, `4d029fc…`, `5a93df3`, `f950efb`).
- **Record ids:** all 19 24-character ids resolve: 8 `Run`, 3 `RunStage`, 3 `RunAttempt`, 1 `GatewayMeasurement`, 1 `OperatorPrompt`. The other three are the app id, the branch id and the Phase 0 platform checkpoint id, which are not entity records.
- **Live facts re-read after writing:** M1 `prepared`, no authorization, no claim, archived and recomputed fingerprints equal to §B12; 14 `OperatorPrompt` records (P-3a … L-009); `RunStage` 142, `RunAttempt` 161; Runs by status as in §B7.
- **Code facts quoted here, re-checked in the source:** the two Refresh guard test names; the wording of `REFRESH_UNAVAILABLE_MESSAGE`; `MAX_REFINEMENT_CYCLES = 2` (`lifecycleContract.js`); `substrateText.usageTotals`; `storeTime.instantOf`.
- **Tests:** 334/334 in 18 files on 2026-12-29, before the documentation commit; no code changed after it.

**Unavailable or unverified:**
- P-1 and P-2 in full: not in the project, only the openings in §A4. P-4: excerpt only (ledger inventory).
- The 2026-12-27 re-paste of P-3 was compared with the saved copy by structure and 18 facts, not character by character (ledger L-006).
- That the six inherited test files equal `239319f` apart from the marked replacements is taken from the continuity state; not re-diffed on 2026-12-29.
- Lint and production build: last run 2026-12-26.
- The CCT run `6b0817e2…`: cited from the continuity state, not re-read (its full id is not recorded there).
- The 438 s versus 282 s telemetry difference (§B6) is not reconciled.
- Whether the app's custom instructions point here: outside the repository; only DIMA can set and confirm it.
