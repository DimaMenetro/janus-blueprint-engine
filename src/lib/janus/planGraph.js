/**
 * THE PLAN AS A GRAPH (pure). A step stands one layer below the last of the steps it waits for, so what can run at the same
 * time stands side by side. A dependence on a step that does not exist, or one that closes a circle, is not drawn as if it
 * were sound: it is reported.
 */
const arr = (v) => (Array.isArray(v) ? v : []);

export function layersOf(steps) {
  const all = arr(steps).filter(s => s && s.step !== undefined && s.step !== null), by = new Map(all.map(s => [String(s.step), s]));
  const edges = [], unknown = [], layer = new Map(), open = new Set(), circular = [];
  all.forEach(s => [...new Set(arr(s.depends_on_steps).map(String))].forEach(d => (by.has(d) && d !== String(s.step) ? edges.push({ from: d, to: String(s.step) }) : unknown.push({ step: String(s.step), on: d }))));
  const needs = (id) => edges.filter(e => e.to === id).map(e => e.from);
  const place = (id) => {
    if (layer.has(id)) return layer.get(id);
    open.add(id);
    let at = 0;
    needs(id).forEach(d => { if (open.has(d)) { circular.push({ from: d, to: id }); return; } at = Math.max(at, place(d) + 1); });
    open.delete(id);
    layer.set(id, at);
    return at;
  };
  all.forEach(s => place(String(s.step)));
  const layers = [];
  all.forEach(s => (layers[layer.get(String(s.step))] ||= []).push(s));
  const loops = (e) => circular.some(c => c.from === e.from && c.to === e.to);
  return { layers: layers.filter(Boolean), edges: edges.filter(e => !loops(e)), unknown, circular };
}
/** The longest chain of steps that wait for each other: what decides how long the plan takes at least. */
export function longestChain(steps) {
  const { layers, edges } = layersOf(steps), best = new Map();
  layers.flat().forEach(s => {
    const id = String(s.step), before = edges.filter(e => e.to === id).map(e => best.get(e.from) || []);
    best.set(id, [...before.reduce((a, b) => (b.length > a.length ? b : a), []), id]);
  });
  return [...best.values()].reduce((a, b) => (b.length > a.length ? b : a), []);
}
const IMPACT = { high: "high", critical: "high", severe: "high", med: "med", medium: "med", moderate: "med", low: "low", minor: "low" };
/** Risks by impact. Historical runs wrote impact in words of their own: what is not one of the three is said as it was written. */
export function risksByImpact(risks) {
  const out = { high: [], med: [], low: [], other: [] };
  arr(risks).forEach((r, i) => { const word = String(r?.impact ?? "").toLowerCase().trim(); out[IMPACT[word] || IMPACT[word.split(/[^a-z]/)[0]] || "other"].push({ ...r, n: i + 1 }); });
  return out;
}