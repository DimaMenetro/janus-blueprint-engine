import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { layersOf, longestChain } from "@/lib/janus/planGraph";
import VisSection from "@/components/blueprint-vis/VisSection";

const EFFORT = { low: ["#15803d", "#4ade80"], medium: ["#b45309", "#fbbf24"], med: ["#b45309", "#fbbf24"], high: ["#b91c1c", "#f87171"] };

/**
 * The plan as it flows: what waits for what, and what can run at the same time. From the donor (3f25d14c), redrawn: the lines
 * are vector, so they print; they are measured again whenever the page changes width; a step lights up its own connections
 * on focus and touch, not only under a mouse; and the longest chain is marked. `onStep(n)` opens a step.
 */
export default function DependencyFlowGraph({ steps, onStep, t, isDark }) {
  const { layers, edges, unknown, circular } = useMemo(() => layersOf(steps), [steps]);
  const chain = useMemo(() => longestChain(steps), [steps]);
  const [held, setHeld] = useState(null);
  const [lines, setLines] = useState({ width: 0, height: 0, paths: [] });
  const box = useRef(null);

  useLayoutEffect(() => {
    const draw = () => {
      const area = box.current?.getBoundingClientRect();
      if (!area?.width) return;
      const at = (id) => { const r = box.current.querySelector(`[data-step="${id}"]`)?.getBoundingClientRect(); return r && { x: r.left - area.left + r.width / 2, top: r.top - area.top, bottom: r.bottom - area.top }; };
      setLines({ width: area.width, height: area.height, paths: edges.map(e => {
        const a = at(e.from), b = at(e.to);
        if (!a || !b) return null;
        const y1 = a.bottom + 2, y2 = b.top - 7, mid = (y1 + y2) / 2;
        return { ...e, d: `M${a.x} ${y1} C${a.x} ${mid} ${b.x} ${mid} ${b.x} ${y2}`, tip: `${b.x - 4},${y2} ${b.x + 4},${y2} ${b.x},${y2 + 6}` };
      }).filter(Boolean) });
    };
    if (!box.current) return undefined; // a plan without steps draws nothing
    draw();
    const watch = new ResizeObserver(draw);
    watch.observe(box.current);
    return () => watch.disconnect();
  }, [edges]);

  if (!layers.length) return null;
  const onChain = (e) => chain.includes(e.from) && chain.indexOf(e.to) === chain.indexOf(e.from) + 1;
  const ink = isDark ? "148,163,184" : "71,85,105";
  const gaps = [...unknown.map(u => `Step ${u.step} waits for step ${u.on}, which is not in the plan.`), ...circular.map(c => `Steps ${c.from} and ${c.to} wait for each other.`)];

  return (
    <VisSection title="How the plan flows" t={t} isDark={isDark}
      note={`${steps.length} step${steps.length === 1 ? "" : "s"} in ${layers.length} stage${layers.length === 1 ? "" : "s"}.${edges.length ? ` Steps side by side can run at the same time. The longest chain is ${chain.join(" → ")}.` : " No step says that it waits for another."}`}>
      <div ref={box} style={{ position: "relative", padding: "4px 0" }}>
        <svg aria-hidden="true" width={lines.width} height={lines.height} style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "visible" }}>
          {lines.paths.map(p => {
            const lit = held && (p.from === held || p.to === held), strong = lit || (!held && onChain(p));
            const colour = lit ? (isDark ? "#a78bfa" : "#2563eb") : `rgba(${ink},${strong ? 0.75 : held ? 0.18 : 0.4})`;
            return <g key={`${p.from}-${p.to}`}><path d={p.d} fill="none" stroke={colour} strokeWidth={strong ? 2 : 1.25} strokeDasharray={strong ? undefined : "4 4"} /><polygon points={p.tip} fill={colour} /></g>;
          })}
        </svg>
        {layers.map((row, i) => (
          <div key={i} className="janus-keep" style={{ position: "relative", display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 14, marginBottom: i < layers.length - 1 ? 44 : 0 }}>
            {row.map(s => {
              const id = String(s.step), key = chain.includes(id), effort = EFFORT[String(s.effort_level || "").toLowerCase()];
              const near = !held || held === id || edges.some(e => (e.from === held && e.to === id) || (e.to === held && e.from === id));
              const meta = [s.time_estimate, s.effort_level && `${s.effort_level} effort`].filter(Boolean).join(" · ");
              return (
                <button key={id} type="button" data-step={id} onClick={() => onStep?.(s.step)} onMouseEnter={() => setHeld(id)} onMouseLeave={() => setHeld(null)} onFocus={() => setHeld(id)} onBlur={() => setHeld(null)}
                  aria-label={`Step ${id}: ${s.title}${s.depends_on_steps?.length ? `. Waits for ${s.depends_on_steps.join(", ")}` : ""}`}
                  style={{ width: "min(230px, 100%)", minHeight: 58, textAlign: "left", padding: "11px 14px", borderRadius: 16, cursor: onStep ? "pointer" : "default", opacity: near ? 1 : 0.45, transition: "opacity 0.2s ease, border-color 0.2s ease",
                    background: isDark ? "rgba(30,34,46,0.92)" : "rgba(255,255,255,0.92)", border: `1px solid ${held === id ? (isDark ? "#a78bfa" : "#2563eb") : `rgba(${ink},${key ? 0.6 : 0.28})`}`, boxShadow: "0 2px 10px rgba(15,23,42,0.06)" }}>
                  <span style={{ display: "flex", gap: 9 }}>
                    <span style={{ flexShrink: 0, minWidth: 23, height: 23, padding: "0 5px", display: "grid", placeItems: "center", borderRadius: 7, fontSize: 12, fontWeight: 700, color: key ? (isDark ? "#0c0d12" : "#fff") : t.title, background: key ? (isDark ? "#cbd5e1" : "#475569") : `rgba(${ink},0.15)` }}>{id}</span>
                    <span style={{ fontSize: 13, fontWeight: 600, lineHeight: 1.35, color: t.title, overflowWrap: "anywhere" }}>{s.title}</span>
                  </span>
                  {meta && <span style={{ display: "block", marginTop: 6, fontSize: 12, color: t.subtitle }}>{effort && <span aria-hidden="true" style={{ display: "inline-block", width: 7, height: 7, borderRadius: 9, marginRight: 6, background: effort[isDark ? 1 : 0] }} />}{meta}</span>}
                </button>
              );
            })}
          </div>
        ))}
      </div>
      {gaps.map(g => <p key={g} style={{ margin: "12px 0 0", fontSize: 13, color: isDark ? "#fca5a5" : "#b91c1c" }}>{g}</p>)}
    </VisSection>
  );
}