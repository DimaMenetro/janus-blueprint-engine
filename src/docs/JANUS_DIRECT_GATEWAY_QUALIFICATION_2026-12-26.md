# Janus Direct-Gateway Qualification (2026-12-26)

Directive: `JANUS_OPERATOR_DIRECTIVE_2026-12-26_DIRECT_GATEWAY.md` (§II–IV).
**Status: the standalone route is qualified; measurement M1 is prepared and passed a dry run against the live app. No paid call has been made. M1 waits for DIMA's authorization.**

Legend: [O] observed in this session · [D] documented · [I] inference · [U] unknown.

## 1. The route: `base44 exec`
- [D] Standalone scripts run locally under Deno with a pre-authenticated SDK client as the global `base44`, with the signed-in user's permissions, not the service role (Standalone scripts guide; CLI `exec` reference).
- [O] Base44 CLI 0.3.16 launches the piped script as `deno run --allow-all --node-modules-dir=none --config <temp>/deno.json <wrapper>`, with `BASE44_APP_ID`, `BASE44_ACCESS_TOKEN` (an app-user token for the signed-in CLI user) and `BASE44_APP_BASE_URL`. The wrapper imports `npm:@base44/sdk` (newest unless `--sdk-version`). Full Deno permissions: the script can write local evidence and handle Ctrl-C. Without `--privileged` there is no service role.
- [O] The SDK's user mode, `base44.aiGateway.connection()`, returns `{ baseURL: https://base44.app/api/apps/6978a10dbc9d7c7a927c09b8/ai/openai/v1, token, headers: {} }` (SDK 0.8.71). It builds the endpoint and the authentication. It runs no function and sets no timeout.
- [I] The measured call goes from the operator's machine straight to the Gateway. No backend function is in the path, so the 5-minute function ceiling does not apply. No browser page is in the path, so sleep and tab lifecycle do not apply. What remains is exactly what the directive names: the Gateway's own limit [U].
- No new production architecture: one standalone file outside the app (`tools/janusGatewayMeasurement.js`) and one diagnostic ledger entity (`GatewayMeasurement`, admin-only, holds no run data). The engine, compiler, runner, records and qualification pipeline are untouched. The ledger schema reached the live app with DIMA's publish of 2026-12-26 18:59 UTC.

## 2. Visibility and authorization (verified 2026-12-26)
- [O] App visibility `workspace_with_login` (only workspace members can open it, after logging in). DIMA owns the app and is an app admin.
- [D] The Gateway's user mode accepts signed-in user tokens on apps shared privately or with the workspace. This app qualifies. A public app would need the service role; nothing was circumvented, nothing needed to be.
- [O] Non-inference access: `GET {baseURL}/models` with the user-mode token returned HTTP 200 in 132 ms (exec environment) and again in 125 ms inside the dry run, listing 74 models including the archived model `claude-sonnet-5`. No model ran; nothing was billed.
- [O] The prompt file is fetched with `CreateFileSignedUrl`, and the evidence is uploaded with `UploadPrivateFile`, both with the user token. Both work today. [I] If the scan's "Prevent unauthorized credit usage" protection for Core integrations is turned on, these calls would be refused: the dry run would then stop at the prompt download before any write or call, and an authorized run would report the uploads as FAILED while keeping the local files.

## 3. The workload (M1, record `6b3010a6785b026cedc81b29`, label `M1-cogito-6b08eb20`)
- Run `6b08eb2047fbbf443c0543ed` (Master Vision, Full, L3, query 194,920 characters). Stage Cogito r1 `6b0a0bb71c93926929f08791`, template `stage-compiler/2026-11-26.5`, protocol 2.0.
- Exact recorded dependencies: refresh r1 `6b08eb24ad887b0eafd78182`, corpus r1 `6b08eb3db49b5b2f7f7197f5` (36,245 characters of output).
- [O] Compiled with the canonical `compileStage` from those revisions and `configOf(run)`. All of `stageEngine.verifyContinuation`'s identity checks pass: protocol, template, dependencies succeeded and active, no external evidence, model recorded.
- [O] Prompt: 251,948 characters, 258,983 bytes, sha256 `2e8ba624816f9b9979ce6d12cbb5fbcfef93fd0f7695ca2298189e14eefb180d`. Input fingerprint recomputed = archived = `sha256:f8b400393fa37a47e37e5c1c8f7d6950794203f0fae99d071cf9da9007e4f3ea`. The other two stalled runs reproduce theirs too (`ea532106…`, `aecb73c2…`): the compiler is byte-faithful to all three archived workloads.
- [O] The prompt is stored privately. The dry run downloaded it and reproduced the fingerprint again.
- Request = `invokeJanusStage`'s: model from the revision (`claude-sonnet-5`, role domain), reasoning effort high, 32,000 output tokens, the prompt as the single user message. Plus `stream: true` with usage, which the directive's evidence needs (first and last events, silences, interruptions). The function's own request is not streamed.
- [O] Existing evidence untouched: attempt `6b0a0bb872f9ba149b400b51` (claimed 2026-11-27T23:01:14Z, in flight, no transport, no model call); the run still running with its slot held; the two other runs likewise. Verified unchanged after the dry run.
- Why it is a qualifying workload [I]: this same Cogito workload never finished inside a function's lifetime (two attempts ended with the function, about 300 s). On this model the Corpus calls streamed about 82 tokens/s, so a 25–32k-token Cogito answer needs about 5–7 minutes. If M1 completes, it very likely completes past 300 s.

## 4. The diagnostic: `tools/janusGatewayMeasurement.js`
Guarantees (stated in the file and held by its tests): a dry run unless `AUTHORIZED_MEASUREMENT` names the label; one label is one call, ever (a conditional claim, prepared → in_flight, before the request is sent; a claimed record is never called again); the exact workload or nothing (sha256 and fingerprint must both reproduce); no timer, deadline, retry or automatic abort of the call (the only abort is the operator's Ctrl-C); nothing of any run is written; the token is never printed or stored.

| directive category | how it is recorded |
|---|---|
| total request duration | `timing.total_ms` (send → terminal answer or end of connection) |
| delay to first response | `timing.headers_ms`, `first_byte_ms`, `first_event_ms`, `first_content_ms`, `first_reasoning_ms` |
| idle-stream interruption | `unresolved` / `stream_interrupted`; `interruption.phase`, `at_ms`, `trailing_silence_ms`, bytes received, observed error; `timing.largest_silence_ms` and `flow_per_30s` show the silences before it |
| provider failure | `settled` / `provider_failure`: HTTP status and full error body, or the error event |
| output-cap exhaustion | `settled` / `output_cap_exhausted`: finish reason `length`, with usage |
| persistence failure | `persistence`: local files, uploads, heartbeat writes and failures, `final_write {ok, attempts, error}`; `summary.json` is always written locally first |
| no response at all | `unresolved` / `no_response` (phase `before_headers`) |
| operator stop | `unresolved` / `local_process_interrupted` |

Also recorded: answering model(s), response id(s), `x-request-id` and `cf-ray`, finish reason, usage exactly as reported, `[DONE]`, the first event and the last three, the complete answer (local file and private upload, with sha256), the raw event log written as it arrives, a heartbeat every 15 s. Anything not reported is listed in `response.not_reported`, never filled in.

Validation [O]:
- 17 tests (`tools/janusGatewayMeasurement.test.js`) against a simulated Gateway: dry run calls and writes nothing; the claim precedes the call; the exact request; every classification; refusal before any write for each workload mismatch, a non-operator, an access refusal, a model not listed, another label, a used label, a lost claim; a failed final write kept in the local summary; the fingerprint function identical to the engine's; no run writes, no elevated client, exactly two timers and one abort (the operator's).
- Real Deno 2.9.6 with real HTTP streaming against a local stand-in Gateway: a 299 KB prompt arrived byte-identical with the exact parameters; a 16 s silence was measured as 16.0 s and the heartbeat wrote at 15 s, settled completed; a connection broken mid-stream gave `unresolved` / `stream_interrupted` with Deno's own error ("error reading a body from connection"); SIGINT gave `unresolved` / `local_process_interrupted` with all evidence kept.
- Real dry run of the unmodified script against the live app (exec environment): operator admin; model list 200; record found `prepared`; prompt downloaded; sha256 and fingerprint reproduced; evidence folder writable; the record not written (updated = created); runs and stalled attempt unchanged; the token absent from all output.
- Full suite 334/334 in 18 files, lint clean, production build passes. No inherited test changed.
- Why `tools/` and not `src/`: placed first under `src/lib/janus/diagnostics`, the tool failed two inherited engine guards (one model-call site; no Core integration calls in src; no timers or abort in the engine). Those guards are right about the app, and the tool is not the app. It was moved out with its code byte-identical; the guards are untouched.

## 5. How DIMA runs M1
Needs: Deno 2, the Base44 CLI (`npm install -g base44`), `base44 login` with DIMA's account, a computer that stays awake for the whole call, a stable connection.
1. Put `tools/janusGatewayMeasurement.js` in a folder (from the GitHub sync or copied from the code view).
2. Dry run: `cat janusGatewayMeasurement.js | base44 exec --app-id 6978a10dbc9d7c7a927c09b8`. It must print the verification lines and "Dry run complete". If it reports 0 records, the CLI is reading another data environment: stop and tell Kytheion, change nothing.
3. Authorize: change `const AUTHORIZED_MEASUREMENT = "";` to `const AUTHORIZED_MEASUREMENT = "M1-cogito-6b08eb20";` and run again (macOS: `caffeinate -i sh -c 'cat janusGatewayMeasurement.js | base44 exec --app-id 6978a10dbc9d7c7a927c09b8'`). A progress line prints every 15 s. Do not close the terminal. Press Ctrl-C once only if you must stop: it is recorded as a local interruption, the call may continue upstream, and it is never repeated.
4. Afterwards the record (label `M1-cogito-6b08eb20`) and `./janus-gateway-measurement-M1-cogito-6b08eb20/` hold everything. Kytheion reads the record.
- Cost [I]: one Cogito-size call on the allocated model, about 88k input tokens (inferred from the Corpus calls' 75.6k tokens for a smaller prompt) and up to 32k output tokens. The three Corpus calls of this benchmark cost 80 credits each.

## 6. What each outcome decides (fixed before the call)
- `settled` / `completed` with `total_ms` > 300,000: one Gateway request carried the complete workload past five minutes. Per §III, this advances the existing transport decision (the direct call path of `janus-pipeline-expansion`, DIMA's reserved decisions D1/D2), with one engine, one compiler, one call seam and one record shape.
- `settled` / `output_cap_exhausted`: the Gateway carried the request to the output limit; the duration is still measured. Separately, Cogito wanted more than 32k output tokens, which is DIMA's decision; output ambition is not reduced.
- `settled` / `completed` under 300 s: the call did not reach the suspected ceiling, so the ceiling stays unmeasured. A second measurement needs a new label and DIMA's authorization.
- `unresolved` near 300 s with bytes flowing to the end: consistent with a Gateway-side request limit near five minutes [I, not proof]. A direct path would then not lift the limit; the options are DIMA's, and §III rules out decomposition merely for the substrate.
- `unresolved` after a long trailing silence: an idle-stream interruption; the record shows where the stream went quiet. It does not attribute the cause.
- `settled` / `provider_failure`: the provider's own words are recorded; nothing is inferred beyond them.
- Persistence failure: the outcome stands in `summary.json`; the record stays `in_flight`; Kytheion reconciles from the local file, never by repeating the call.

## 7. Implications for the plan (for DIMA)
- T2b (per-step expansion) was justified in the continuity state by the 5-minute ceiling. §III forbids cognitive stage decomposition merely to accommodate a substrate limitation. T2b now stands only on cognitive merit; M1 informs whether the ceiling exists on the direct path. Reserved for DIMA.
- `janus-pipeline-expansion` holds the preliminary attempt-record fields only (Demetrios). If M1 qualifies the Gateway, completing the direct page transport there is the next implementation step, under its existing authorization and data-isolation requirements.
- [I] Another host for the same engine exists: the engine bundled into one file and scheduled from `base44 exec` would leave both the browser and the function out of the path. It needs a computer rather than a phone, and it is a second host to maintain. Not a candidate without DIMA's decision.
- Still deferred: capture of the documented 504 `Timeout` end, so such an attempt is not left unresolved forever.

## 8. Unknown
- [U] The Gateway's maximum request duration. M1 measures one point: whether this request survives past 300 s.
- [U] Whether the requested reasoning effort is applied; the transport does not report it.
- [U] Whether streamed chunks carry the answering model; M1 records what arrives.
- [U] Whether DIMA's network imposes its own idle limits; a long trailing silence would show it, not attribute it.
