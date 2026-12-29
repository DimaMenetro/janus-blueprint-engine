/**
 * JANUS BLUEPRINT EDITS — one addressing scheme and one operation algebra over a finished Blueprint (pure, no I/O).
 *
 * WHY. Asking a model to return a long document with only the intended changes is the operation models are worst at:
 * the Master Vision benchmark rejected 13 of 14 such answers, and frontier models still corrupt about a quarter of
 * a document over repeated delegated edits (DELEGATE-52, 2026). So the model never writes the document. It states
 * INTENT (what changes, where, why) and this file is the only writer:
 *   - what no operation addresses cannot change, so preservation is a property of the mechanism, not a check;
 *   - what changed is computed here, with what it replaced, so a declaration and the reality cannot differ;
 *   - an operation that addresses nothing is refused with the exact reason. Nothing is ever guessed.
 *
 * ADDRESSES. Every piece of the Blueprint is shown to the model as "address: content" and is addressed exactly as
 * shown. An entry of a list is addressed by a LABEL, never by a position: a step by its number, an entry with an id
 * by its id (M2, A1, K3), a reference by its value (C1, corpus:2), any other entry by e1, e2, … Labels are fixed when
 * the base is opened and survive every operation: removing e2 does not turn e3 into e2.
 *
 * THE ALGEBRA CONSERVES SUBSTANCE. set, extend, add, remove, move, merge. Splitting a step is add + move; joining two
 * is merge, where code unites their lists. Large restructurings are compositions of these, so they stay possible
 * without ever passing through a rewrite of the whole.
 */
export const OPERATIONS_METHOD = "operations";

const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const arr = (v) => (Array.isArray(v) ? v : []);
const said = (s) => typeof s === "string" && /[\p{L}\p{N}]/u.test(s);
const clone = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const few = (xs, n = 40) => (!xs.length ? "none" : xs.length > n ? `${xs.slice(0, n).join(", ")}, … (${xs.length} in all)` : xs.join(", "));

/** Lists whose entries are references: each is addressed by its own value. */
export const REFERENCE_LISTS = new Set(["derived_from", "carries", "fulfils", "components", "built_from", "verifies", "depends_on_steps", "where"]);
/** The field that names an entry of a list, where it is not `id`. */
const NAMED_BY = { steps: "step", substeps: "substep", requirement_dispositions: "requirement", recommendation_dispositions: "recommendation", dependence: "on" };
const nameField = (list) => NAMED_BY[list] || "id";
/** Decided by code or by the operator, never by an edit. Keyed by address, or by list and field. */
const OWNED = {
  objective: "it is the operator's objective, read from the query",
  refinement: "code writes the refinement record",
  "steps.confidence": "code sets it to the weakest confidence of what the step cites. Change derived_from (with its dependence) instead",
};
/** Entries that stay on the record whatever happens to them. */
const KEPT = {
  alternative_approaches: "every alternative that was seriously compared stays on the record",
  requirement_dispositions: "every requirement of the operator keeps its disposition. Set it instead",
  recommendation_dispositions: "every recommendation keeps its disposition. Set it instead",
  steps: "a step is not deleted. Merge it into the step that takes over its work, so nothing it holds is lost",
};
const REQUIRED_TEXT = new Set(["goal", "title", "instructions", "validation"]);

/** One value as readable text: what an operation replaced is kept on the record in this form. */
export function plain(v) {
  if (Array.isArray(v)) return v.map(plain).filter(Boolean).join(" | ");
  if (isObj(v)) return Object.entries(v).filter(([, x]) => plain(x)).map(([k, x]) => `${k}: ${plain(x)}`).join("; ");
  return v === null || v === undefined ? "" : String(v);
}

// ── Labels ─────────────────────────────────────────────────────────
const usable = (x) => (typeof x === "number" || typeof x === "string") && /^[^[\]\n"']{1,40}$/.test(String(x)) && String(x).trim() === String(x);
/** The label an entry carries by itself, or null when it has none. */
function ownLabel(list, entry) {
  if (!isObj(entry)) return REFERENCE_LISTS.has(list) && usable(entry) ? String(entry) : null;
  const own = entry[nameField(list)];
  // A substep is often named by a sentence: only a short mark ("2a", "1.3") is a label.
  return usable(own) && !(list === "substeps" && String(own).length > 8) ? String(own) : null;
}
const nextOrdinal = (labels) => labels.reduce((n, l) => Math.max(n, /^e\d+$/.test(l) ? Number(l.slice(1)) : 0), 0) + 1;

/** An opened Blueprint: a private copy plus the label of every list entry, kept in step with every change. */
function open(base) {
  const root = clone(base) || {};
  const labels = new WeakMap();
  const labelsOf = (list) => { if (!labels.has(list)) labels.set(list, []); return labels.get(list); };
  const read = (v, name) => {
    if (Array.isArray(v)) {
      const own = v.map(x => ownLabel(name, x));
      labels.set(v, v.map((_, i) => (own[i] !== null && own.indexOf(own[i]) === own.lastIndexOf(own[i]) ? own[i] : `e${i + 1}`)));
      v.forEach(x => read(x, name));
    } else if (isObj(v)) Object.entries(v).forEach(([k, x]) => read(x, k));
  };
  /** Put `entry` at the end of `list`. Its label is its own, or the next ordinal, which is never reused. */
  const push = (list, name, entry) => {
    const known = labelsOf(list), own = ownLabel(name, entry);
    const label = own !== null && !known.includes(own) ? own : `e${nextOrdinal(known)}`;
    list.push(entry); known.push(label); read(entry, name);
    return label;
  };
  const drop = (list, i) => { labelsOf(list).splice(i, 1); return list.splice(i, 1)[0]; };
  read(root, "");
  return { root, labelsOf, push, drop };
}

// ── The addressed document the model reads ─────────────────────────
/** The Blueprint as "address: content" lines. The record of an earlier refinement is not content and is left out. */
export function renderAddressed(blueprint) {
  const state = open(blueprint), out = [];
  const walk = (v, at, name) => {
    if (Array.isArray(v)) {
      if (!v.length) return;
      if (REFERENCE_LISTS.has(name) && v.every(x => !isObj(x))) { out.push(`${at}: ${v.join(", ")}`); return; }
      const labels = state.labelsOf(v);
      v.forEach((x, i) => {
        if (at === "steps") out.push("");
        if (isObj(x)) Object.entries(x).filter(([k, y]) => !(k === nameField(name) && String(y) === labels[i])).forEach(([k, y]) => walk(y, `${at}[${labels[i]}].${k}`, k));
        else out.push(`${at}[${labels[i]}]: ${x}`);
      });
    } else if (isObj(v)) Object.entries(v).forEach(([k, x]) => walk(x, `${at}.${k}`, k));
    else if (v !== null && v !== undefined && v !== "") out.push(`${at}: ${v}`);
  };
  Object.entries(state.root).filter(([k]) => k !== "refinement").forEach(([k, v]) => walk(v, k, k));
  return out.join("\n").trim();
}

// ── Reading an address ─────────────────────────────────────────────
function segments(at) {
  const s = String(at).trim().replace(/^blueprint\./, "");
  const re = /\.?([A-Za-z0-9_-]+)|\[\s*["']?([^\]"']+?)["']?\s*\]/y;
  const out = [];
  for (let i = 0; i < s.length;) {
    re.lastIndex = i;
    const m = re.exec(s);
    if (!m) return null;
    out.push(m[1] ?? m[2]);
    i = re.lastIndex;
  }
  return out.length ? out : null;
}
/**
 * Follow an address. Returns the place, whether or not something is there yet:
 *   parent, key, value   where it is and what it holds;
 *   schema, path, name   what may stand there, its exact address, and the list or field it belongs to;
 *   inList               it is an entry of a list;   field   "<list>.<field>" for a field of an entry
 * or { error } saying exactly what is wrong and what exists instead.
 */
function locate(state, schema, at) {
  const segs = segments(at);
  if (!segs) return { error: `"${at}" is not an address` };
  let place = { parent: null, key: null, value: state.root, schema, path: "", name: "", field: "" };
  for (const seg of segs) {
    const { value, schema: s, path, name, parent } = place;
    if (Array.isArray(value)) {
      const labels = state.labelsOf(value), i = labels.indexOf(seg);
      if (i < 0) return { error: `there is no entry "${seg}" in ${path}. Its entries are ${few(labels, 30)}` };
      place = { parent: value, key: i, value: value[i], schema: s?.items, path: `${path}[${seg}]`, name, field: "" };
    } else if (s?.type === "object") {
      if (!s.properties?.[seg]) return { error: `${path ? `${path} has` : "a Blueprint has"} no field "${seg}". Its fields are ${few(Object.keys(s.properties || {}))}` };
      if (!isObj(value)) return { error: `${path} does not exist yet. Set it as a whole first` };
      place = { parent: value, key: seg, value: value[seg], schema: s.properties[seg], path: path ? `${path}.${seg}` : seg, name: seg, field: Array.isArray(parent) ? `${name}.${seg}` : "", list: Array.isArray(parent) ? name : null };
    } else return { error: `${path} is a single value: it has no part "${seg}"` };
  }
  return { ...place, inList: Array.isArray(place.parent) };
}
/** Why the place may not be edited, or null. An entry's own name is never edited: every reference to it would dangle. */
const lockedBy = (t) => OWNED[t.path] || OWNED[t.field]
  || (t.list && t.name === nameField(t.list) && ownLabel(t.list, t.parent) !== null ? "it names the entry, and every reference to it would dangle" : null);
const locked = (t) => { const why = lockedBy(t); return why ? { error: `${t.path} is not edited: ${why}` } : null; };

// ── Values ─────────────────────────────────────────────────────────
/** The schema's documented normalizations, applied to what an operation brings in. */
function coerce(v, s) {
  if (s?.type === "number" && typeof v === "string" && v.trim() !== "" && !Number.isNaN(Number(v))) return Number(v);
  if (s?.enum?.includes("med") && v === "medium") return "med";
  if (s?.enum?.includes("Contested") && v === "Probable") return "Contested";
  if (Array.isArray(v) && s?.items) return v.map(x => coerce(x, s.items));
  if (isObj(v) && s?.properties) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, coerce(x, s.properties[k])]));
  return v;
}
/** The first thing wrong with a value's type. `partial`: fields of an entry that already exists, so none is required. */
function typeError(v, s, at, partial = false) {
  if (s?.type === "string") return typeof v !== "string" ? `${at} takes one text value` : s.enum && !s.enum.includes(v) ? `${at} must be one of ${s.enum.join(", ")}` : null;
  if (s?.type === "number") return typeof v === "number" ? null : `${at} takes a number`;
  if (s?.type === "array") return Array.isArray(v) ? v.map((x, i) => typeError(x, s.items, `${at}, entry ${i + 1}`)).find(Boolean) || null : `${at} takes a list`;
  if (s?.type !== "object") return null;
  if (!isObj(v)) return `${at} takes an object with the fields ${few(Object.keys(s.properties || {}))}`;
  const missing = partial ? null : arr(s.required).find(k => v[k] === undefined || v[k] === null || v[k] === "");
  if (missing) return `${at} needs "${missing}"`;
  const unknown = Object.keys(v).find(k => !s.properties?.[k]);
  if (unknown) return `${at} has no field "${unknown}". Its fields are ${few(Object.keys(s.properties || {}))}`;
  return Object.entries(v).map(([k, x]) => typeError(x, s.properties[k], `${at}.${k}`)).find(Boolean) || null;
}
const CITES = { derived_from: ["handles", "a handle of the prior material"], carries: ["handles", "a handle of the prior material"], on: ["handles", "a handle of the prior material"],
  fulfils: ["requirements", "a requirement id of the operator"], verifies: ["requirements", "a requirement id of the operator"] };
/** A reference a value brings in must exist, when the caller supplies what exists. */
function referenceError(v, name, ctx) {
  if (isObj(v)) return Object.entries(v).map(([k, x]) => referenceError(x, k, ctx)).find(Boolean) || null;
  if (Array.isArray(v) && v.some(isObj)) return v.map(x => referenceError(x, name, ctx)).find(Boolean) || null;
  const [set, what] = CITES[name] || [];
  const stranger = ctx[set] ? (Array.isArray(v) ? v : [v]).map(String).find(x => !ctx[set].has(x)) : undefined;
  return stranger === undefined ? null : `cites ${stranger}, which is not ${what}`;
}

/** Give a new entry the name its list needs, refusing one that is taken: references must stay unambiguous. */
const ID_LETTER = { acceptance: "A", components: "M", phases: "P", alternative_approaches: "K" };
function named(existing, name, entry) {
  if (!isObj(entry) || (name !== "steps" && !ID_LETTER[name])) return { entry };
  const taken = existing.map(x => String(x?.[nameField(name)] ?? ""));
  const next = Math.max(0, ...taken.map(x => Number(x.replace(/^\D+/, "")) || 0)) + 1;
  if (name === "steps") {
    if (entry.step === undefined) return { entry: { step: next, ...entry } };
    if (!Number.isInteger(entry.step) || entry.step < 1) return { error: `a step number is a whole number from 1. The next free one is ${next}` };
    return taken.includes(String(entry.step)) ? { error: `step ${entry.step} already exists. The next free number is ${next}` } : { entry };
  }
  if (!entry.id) return { entry: { id: `${ID_LETTER[name]}${next}`, ...entry } };
  return taken.includes(entry.id) ? { error: `${entry.id} already exists in ${name}. The next free id is ${ID_LETTER[name]}${next}` } : { entry };
}

// ── The operations ─────────────────────────────────────────────────
// Each checks everything first and writes last: an operation is applied whole or refused whole.
const joined = (old, added) => (/\n/.test(old + added) || added.length > 160 ? `${old}\n\n${added}` : `${old} ${added}`);
/** Not a mistake, only without effect: what the operation asks for is already so (`idle`). */
const nothing = (path) => ({ error: `${path} already says exactly this: nothing would change`, idle: true });

/**
 * Fields given are changed, fields not given stay. A list inside is only enlarged this way: its entries have their own
 * addresses, so an entry the value leaves out is a mistake to be named, never a silent removal. Returns { error } or
 * { write } — the writes, not yet made.
 */
function objectWrites(state, target, value, s, path, list) {
  const writes = [], touched = [];
  for (const [k, v] of Object.entries(value)) {
    if (same(v, target[k])) continue;
    const at = `${path}.${k}`, sub = s.properties[k];
    const why = lockedBy({ path: at, field: list ? `${list}.${k}` : "", list, name: k, parent: target });
    if (why) return { error: `${at} is not edited: ${why}` };
    touched.push(k);
    if (sub.type === "array" && arr(target[k]).length) {
      const lost = target[k].findIndex(x => !v.some(y => same(x, y)));
      if (lost >= 0) return { error: `${at} is a list with entries of its own. Add to it, or set, move or remove ${at}[${state.labelsOf(target[k])[lost]}] by its address` };
      writes.push(() => v.filter(y => !target[k].some(x => same(x, y))).forEach(y => state.push(target[k], k, clone(y))));
    } else if (sub.type === "array") writes.push(() => { target[k] = []; v.forEach(y => state.push(target[k], k, clone(y))); });
    else if (sub.type === "object" && isObj(target[k])) {
      const inner = objectWrites(state, target[k], v, sub, at, null);
      if (inner.error) return inner;
      writes.push(...inner.writes);
    } else writes.push(() => { target[k] = clone(v); if (isObj(v)) Object.entries(v).filter(([, x]) => Array.isArray(x)).forEach(([kk, x]) => { target[k][kk] = []; x.forEach(y => state.push(target[k][kk], kk, clone(y))); }); });
  }
  return { writes, touched };
}

const OPS = {
  set(state, t, op, ctx) {
    const no = locked(t);
    if (no) return no;
    const type = t.schema?.type, value = coerce(op.value, t.schema);
    if (type === "array") {
      const lost = Array.isArray(value) ? arr(t.value).filter(x => !value.some(y => same(x, y))).length : arr(t.value).length;
      if (lost || !Array.isArray(value)) return { error: `${t.path} is a list${arr(t.value).length ? ` with the entries ${few(state.labelsOf(t.value), 30)}` : ""}. Address the entry you mean, or add to the list: replacing it whole would drop what it holds` };
      return OPS.add(state, t, { ...op, value: value.filter(y => !arr(t.value).some(x => same(x, y))) }, ctx);
    }
    const wrong = typeError(value, t.schema, t.path, isObj(t.value)) || referenceError(value, t.name, ctx);
    if (wrong) return { error: wrong };
    if (type === "object") {
      const target = isObj(t.value) ? t.value : {};
      const plan = objectWrites(state, target, value, t.schema, t.path, t.inList ? t.name : null);
      if (plan.error) return plan;
      if (!plan.touched.length) return nothing(t.path);
      const before = plain(Object.fromEntries(plan.touched.map(k => [k, target[k]])));
      plan.writes.forEach(write => write());
      if (!isObj(t.value)) t.parent[t.key] = target;
      return { what: isObj(t.value) ? `changed ${plan.touched.join(", ")}` : "written", before };
    }
    if (value === "") return { error: `${t.path}: an empty value says nothing. To take an entry out, remove it` };
    if (t.value === value) return nothing(t.path);
    if (t.inList && t.parent.includes(value)) return { error: `${t.path}: the list already holds this entry` };
    const before = plain(t.value);
    t.parent[t.key] = value;
    if (t.inList && ownLabel(t.name, value) !== null) state.labelsOf(t.parent)[t.key] = ownLabel(t.name, value);
    return { what: before ? "rewritten" : "written", before };
  },

  extend(state, t, op, ctx) {
    if (t.schema?.type === "array") return OPS.add(state, t, op, ctx);
    if (t.schema?.type !== "string" || t.schema.enum) return { error: `${t.path} is not a text that can be extended` };
    if (!said(t.value)) return OPS.set(state, t, op, ctx);
    const no = locked(t);
    if (no) return no;
    if (!said(op.value)) return { error: `${t.path} takes the text to add` };
    if (t.value.includes(op.value.trim())) return nothing(t.path);
    t.parent[t.key] = joined(t.value, op.value.trim());
    return { what: "extended" };
  },

  add(state, t, op, ctx) {
    if (t.schema?.type === "string" && !t.schema.enum) return OPS.extend(state, t, op, ctx);
    if (t.schema?.type !== "array") return { error: `${t.path} is not a list: set the field you mean` };
    if (/_dispositions$/.test(t.name)) return { error: `${t.path}: ${KEPT[t.name]}` };
    const given = coerce(Array.isArray(op.value) ? op.value : [op.value], t.schema), held = arr(t.value), staged = [];
    if (!given.length) return { error: `${t.path}: nothing to add` };
    for (const raw of given) {
      if (raw === "") return { error: `${t.path}: an empty entry adds nothing` };
      if ([...held, ...staged].some(x => same(x, raw))) continue; // the list holds it already; the others are still added
      const { entry, error } = named([...held, ...staged], t.name, raw); // code names what the operation left unnamed
      const wrong = error || typeError(entry, t.schema.items, `a new entry of ${t.path}`) || referenceError(isObj(entry) ? entry : [entry], t.name, ctx);
      if (wrong) return { error: wrong };
      staged.push(entry);
    }
    if (!staged.length) return { error: `${t.path} already holds this entry: nothing would change`, idle: true };
    if (!Array.isArray(t.value)) t.parent[t.key] = [];
    const labels = staged.map(x => state.push(t.parent[t.key], t.name, clone(x)));
    return { what: `added ${labels.map(l => `${t.path}[${l}]`).join(", ")}` };
  },

  remove(state, t, op) {
    if (t.value === undefined || t.value === null) return { error: `there is nothing at ${t.path}` };
    if (!said(op.why)) return { error: `removing ${t.path} needs its reason in "why"` };
    const before = plain(t.value);
    if (!t.inList) {
      const no = locked(t);
      if (no) return no;
      if (t.schema?.type !== "string" || REQUIRED_TEXT.has(t.name)) return { error: `${t.path} is a part of the Blueprint and is not removed. Set it, or remove its entries` };
      delete t.parent[t.key];
      return { what: "removed", before, removal: true };
    }
    if (KEPT[t.name]) return { error: `${t.path} is not removed: ${KEPT[t.name]}` };
    const label = state.labelsOf(t.parent)[t.key], steps = arr(state.root.steps);
    const inPhase = t.path.startsWith("phases[") ? steps.filter(s => s.phase === label).map(s => s.step) : [];
    if (inPhase.length) return { error: `${t.path} still has step ${inPhase.join(", ")}. Give them their new phase first` };
    state.drop(t.parent, t.key);
    // A component that no longer exists is not left standing in the steps that built it.
    const stood = t.path.startsWith("architecture.components[") ? steps.filter(s => arr(s.components).includes(label)) : [];
    stood.forEach(s => state.drop(s.components, s.components.indexOf(label)));
    return { what: `removed${stood.length ? `, and its mention in step ${stood.map(s => s.step).join(", ")}` : ""}`, before, removal: !REFERENCE_LISTS.has(t.name) || isObj(t.value) };
  },

  move(state, t, op, ctx) {
    if (!t.inList) return { error: `${t.path} is not an entry of a list: only entries move` };
    if (KEPT[t.name]) return { error: `${t.path} is not moved: ${KEPT[t.name]}` };
    const to = locate(state, ctx.schema, op.to);
    if (to.error) return { error: `"to": ${to.error}` };
    if (to.schema?.type !== "array") return { error: `"to" is the address of a list, for example steps[2].${t.name}` };
    if (to.value === t.parent) return { error: `${t.path} is already in ${to.path}` };
    if (OWNED[to.path] || KEPT[to.name] || (to.name !== t.name && (isObj(t.value) || to.schema.items?.type !== "string"))) return { error: `an entry of ${t.name} does not go into ${to.path}` };
    if (arr(to.value).some(x => same(x, t.value))) return { error: `${to.path} already holds this entry` };
    const entry = state.drop(t.parent, t.key);
    if (!Array.isArray(to.value)) to.parent[to.key] = [];
    return { what: `moved to ${to.path}[${state.push(to.parent[to.key], to.name, entry)}]` };
  },

  /** Two steps become one. Code unites every list, so nothing either held is lost; the model may rewrite the texts. */
  merge(state, t, op, ctx) {
    const isStep = (x) => x.inList && x.name === "steps" && x.path.startsWith("steps[");
    if (!isStep(t)) return { error: 'merge joins steps: "at" is the step that ends, "to" the step that takes over its work' };
    const to = locate(state, ctx.schema, op.to);
    if (to.error) return { error: `"to": ${to.error}` };
    if (!isStep(to) || to.value === t.value) return { error: '"to" is another step' };
    const allowed = ["title", "purpose", "instructions", "validation", "time_estimate", "effort_level", "phase"], texts = op.value ?? {};
    if (!isObj(texts) || Object.entries(texts).some(([k, v]) => !allowed.includes(k) || !said(v))) return { error: `the value of a merge may rewrite only the texts ${allowed.join(", ")}` };
    const from = t.value, into = to.value, gone = from.step, kept = into.step;
    const before = plain({ [`step ${gone}`]: from, ...(Object.keys(texts).length ? { [`step ${kept}`]: Object.fromEntries(Object.keys(texts).map(k => [k, into[k]])) } : {}) });
    Object.entries(from).filter(([k]) => !["step", "confidence", "title"].includes(k)).forEach(([k, v]) => {
      if (Array.isArray(v)) {
        if (!Array.isArray(into[k])) into[k] = [];
        v.filter(x => !into[k].some(y => same(x, y)) && !(k === "depends_on_steps" && x === kept)).forEach(x => state.push(into[k], k, clone(x)));
      } else if (said(v) && !said(into[k])) into[k] = v;
      else if (["purpose", "instructions", "validation"].includes(k) && said(v) && texts[k] === undefined && !into[k].includes(v)) into[k] = `${into[k]}\n\n${v}`;
    });
    Object.assign(into, texts);
    state.drop(t.parent, t.key);
    // Every reference to the step that ended now means the step that took over its work.
    const redirect = (list, name) => {
      if (!arr(list).includes(gone)) return;
      state.drop(list, list.indexOf(gone));
      if (!list.includes(kept)) state.push(list, name, kept);
    };
    state.root.steps.forEach(s => {
      redirect(s.depends_on_steps, "depends_on_steps");
      if (arr(s.depends_on_steps).includes(s.step)) state.drop(s.depends_on_steps, s.depends_on_steps.indexOf(s.step));
    });
    [...arr(state.root.requirement_dispositions), ...arr(state.root.recommendation_dispositions)].forEach(d => redirect(d.where, "where"));
    return { what: `merged into steps[${kept}]`, before };
  },
};

const ALIASES = { replace: "set", update: "set", append: "extend", insert: "add", delete: "remove" };
/** One operation as it is applied and recorded: a known name, and only the parts it uses. */
function reading(raw) {
  if (!isObj(raw)) return { error: "an operation is an object with op, at and why" };
  const asked = String(raw.op ?? "").trim().toLowerCase(), name = ALIASES[asked] || asked;
  if (!OPS[name]) return { error: `"${raw.op ?? ""}" is not an operation. Use ${Object.keys(OPS).join(", ")}` };
  if (!said(raw.at)) return { error: '"at" is missing: the address the operation is for' };
  if (["set", "extend", "add"].includes(name) && (raw.value === undefined || raw.value === null)) return { error: '"value" is missing' };
  if (["move", "merge"].includes(name) && !said(raw.to)) return { error: '"to" is missing' };
  const cited = [raw.finding, raw.findings].flatMap(f => (Array.isArray(f) ? f : typeof f === "string" ? f.split(/\s*,\s*/) : [])).filter(said);
  return { op: name, at: raw.at, ...(raw.value !== undefined && raw.value !== null ? { value: raw.value } : {}), ...(said(raw.to) ? { to: raw.to } : {}),
    ...(cited.length ? { findings: [...new Set(cited)] } : {}), ...(said(raw.why) ? { why: raw.why } : {}) };
}

/** A value as text that does not depend on the order its fields were written in. */
const ordered = (v) => JSON.stringify(v ?? null, (_, x) => (isObj(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));
/** Whether two operations ask for the same change, however each was written (another name for it, another form of the address). */
export function sameOperation(a, b) {
  const [x, y] = [a, b].map(o => { const r = reading(o); return r.error ? null : ordered([r.op, segments(r.at), r.to ? segments(r.to) : null, r.value]); });
  return x !== null && x === y;
}
/** The findings an operation names, as a list. */
export const findingsOf = (op) => arr(reading(op).findings);

/**
 * Apply `operations` to `base`, in order, each on the result of those before it. A refusal never affects another
 * operation. `ctx`: { schema, handles, requirements, findings } — the Blueprint's schema and the sets of things an
 * operation may cite; a set that is not supplied is not checked (an accepted operation is replayed without them).
 * Returns { blueprint, accepted, refused, changes }: `accepted` is what must be replayed, with its exact address;
 * `changes` says, for each of them, what it did and what it replaced; a refusal marked `idle` asked for something that
 * is already so.
 * Pure: the same base and operations always give the same result, which is what makes the record replayable.
 */
export function applyOperations(base, operations, ctx) {
  const { refinement: _earlier, ...content } = base || {};
  const state = open(content), accepted = [], refused = [], changes = [];
  arr(operations).forEach((raw, i) => {
    const op = reading(raw);
    const refuse = (reason, idle) => { refused.push({ number: i + 1, operation: raw, reason, ...(idle ? { idle } : {}) }); };
    if (op.error) { refuse(op.error); return; }
    const stranger = ctx.findings ? arr(op.findings).find(f => !ctx.findings.has(f)) : undefined;
    if (stranger) { refuse(`cites ${stranger}, which is not a finding it was given`); return; }
    if (!op.findings && !op.why) { refuse('needs the finding it answers, or its reason in "why"'); return; }
    const t = locate(state, ctx.schema, op.at);
    const done = t.error ? t : OPS[op.op](state, t, op, ctx);
    if (done.error) { refuse(done.error, done.idle); return; }
    accepted.push({ ...op, at: t.path });
    changes.push({ path: t.path, what: done.what, ...(op.findings ? { finding: op.findings.join(", ") } : {}), ...(op.why ? { reason: op.why } : {}),
      ...(done.before ? { before: done.before } : {}), ...(done.removal ? { removal: true } : {}) });
  });
  return { blueprint: state.root, accepted, refused, changes };
}