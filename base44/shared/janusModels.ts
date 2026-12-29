// The models Janus may request, as the server enforces them. This list is the same as MODELS in
// src/lib/janus/protocolRegistry.js (the server cannot import browser code; a test keeps the two identical).
// The function takes a stage revision's model from the revision record and accepts it only if it is here.
export const AUTHORIZED_MODELS = ['claude_opus_5_6', 'claude_sonnet_5_6', 'gpt_6_3_astra', 'claude_opus_5_5', 'claude-sonnet-5', 'claude_opus_4_8', 'gpt_6_2_astra', 'gemini_3_8_flash'];
// Never requested, whatever a record says.
export const PROHIBITED_MODEL_PREFIXES = ['gemini_3_1'];
// Highest effort the Gateway accepted in the recorded probes; "max" was rejected.
export const REASONING_EFFORTS = ['high', 'medium', 'low'];

export const isAuthorizedModel = (id) => typeof id === 'string' && AUTHORIZED_MODELS.includes(id)
  && !PROHIBITED_MODEL_PREFIXES.some((p) => id.startsWith(p));

// LIVE RESEARCH (Refresh). One cognitive role may reach the web: research. Which revision has it is written on the
// revision when it is created, like its model; a request or a prompt cannot ask for it. Only the models that an actual
// Gateway call has shown to return live, sourced research may hold it (the same list as in the registry).
export const RESEARCH_ROLE = 'research';
export const RESEARCH_MODELS = ['claude_opus_5_5', 'gemini_3_8_flash'];
export const mayServe = (spec) => isAuthorizedModel(spec?.requested) && (spec.role !== RESEARCH_ROLE || RESEARCH_MODELS.includes(spec.requested));
// The Gateway accepted this option as an empty object in the recorded probes and rejected every setting inside it.
export const optionsFor = (spec) => (spec?.role === RESEARCH_ROLE ? { web_search_options: {} } : {});