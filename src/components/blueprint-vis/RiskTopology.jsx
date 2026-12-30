import { useMemo } from "react";
import { risksByImpact } from "@/lib/janus/planGraph";
import VisSection from "@/components/blueprint-vis/VisSection";

const RINGS = [["high", "High", 74], ["med", "Medium", 126], ["low", "Low", 176]];
const COLOUR = { high: ["#b91c1c", "#f87171"], med: ["#b45309", "#fbbf24"], low: ["#15803d", "#4ade80"], other: ["#475569", "#cbd5e1"] };
const SAID = { high: "High impact", med: "Medium impact", low: "Low impact" };

/**
 * The risks around the goal: the nearer a risk stands, the harder it hits. From the donor (3f25d14c). Each number is a risk of
 * the register, written out in full beside the drawing, with its mitigation and the sign that it is happening.
 */
export default function RiskTopology({ risks, t, isDark }) {
  const by = useMemo(() => risksByImpact(risks), [risks]);
  const placed = RINGS.flatMap(([key, , r], ring) => by[key].map((x, i, all) => {
    const angle = -Math.PI / 2 + ring * 0.55 + (2 * Math.PI * i) / all.length;
    return { ...x, key, x: 200 + r * Math.cos(angle), y: 200 + r * Math.sin(angle), size: Math.min(13, (Math.PI * r) / all.length - 1) };
  }));
  const listed = [...placed, ...by.other.map(x => ({ ...x, key: "other" }))];
  if (!listed.length) return null;
  const tone = (key) => COLOUR[key][isDark ? 1 : 0], line = isDark ? "rgba(148,163,184,0.35)" : "rgba(71,85,105,0.3)";

  return (
    <VisSection title="Risks around the goal" t={t} isDark={isDark} note={`${listed.length} on the register. ${placed.length ? "The nearer a risk stands to the goal, the harder it hits." : ""}`}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "clamp(18px, 3vw, 34px)", alignItems: "flex-start" }}>
        {placed.length > 0 && (
          <svg viewBox="0 0 400 400" role="img" aria-label={`Risks by impact: ${RINGS.map(([k, name]) => `${by[k].length} ${name.toLowerCase()}`).join(", ")}`} style={{ width: 380, maxWidth: "100%", flexShrink: 0, margin: "0 auto" }}>
            {RINGS.map(([k, name, r]) => (
              <g key={k}><circle cx={200} cy={200} r={r} fill="none" stroke={line} strokeDasharray="4 4" />
                <text x={200} y={200 + r + 14} textAnchor="middle" fontSize={11} fontWeight={600} fill={t.subtitle} stroke={isDark ? "#14161d" : "#eef2f8"} strokeWidth={4} paintOrder="stroke">{name}</text></g>
            ))}
            {placed.map(p => <line key={`l${p.n}`} x1={200} y1={200} x2={p.x} y2={p.y} stroke={line} strokeDasharray="2 4" />)}
            <circle cx={200} cy={200} r={25} fill={isDark ? "#1c202c" : "#ffffff"} stroke={line} />
            <text x={200} y={204} textAnchor="middle" fontSize={12} fontWeight={650} fill={t.title}>Goal</text>
            {placed.map(p => (
              <g key={p.n}><circle cx={p.x} cy={p.y} r={p.size} fill={isDark ? "#1c202c" : "#ffffff"} stroke={tone(p.key)} strokeWidth={2} />
                <text x={p.x} y={p.y + 4} textAnchor="middle" fontSize={12} fontWeight={700} fill={tone(p.key)}>{p.n}</text></g>
            ))}
          </svg>
        )}
        <ol style={{ listStyle: "none", margin: 0, padding: 0, flex: "1 1 300px", minWidth: 0 }}>
          {listed.map(r => (
            <li key={r.n} className="janus-keep" style={{ display: "flex", gap: 12, padding: "12px 0", borderBottom: `1px solid ${isDark ? "rgba(255,255,255,0.07)" : "rgba(100,116,139,0.2)"}` }}>
              <span style={{ flexShrink: 0, minWidth: 22, fontSize: 14, fontWeight: 700, color: tone(r.key) }}>{r.n}</span>
              <div style={{ minWidth: 0, fontSize: 14, lineHeight: 1.5, overflowWrap: "anywhere" }}>
                <p style={{ margin: 0, fontWeight: 600, color: t.title }}>{r.risk}</p>
                <p style={{ margin: "2px 0 0", fontSize: 12, fontWeight: 600, color: tone(r.key) }}>{SAID[r.key] || r.impact || "Impact not stated"}</p>
                {r.key !== "other" && !["high", "med", "medium", "low"].includes(String(r.impact).toLowerCase()) && <p style={{ margin: "3px 0 0", color: t.text }}>{r.impact}</p>}
                {r.mitigation && <p style={{ margin: "5px 0 0", color: t.text }}><strong>Mitigation:</strong> {r.mitigation}</p>}
                {r.trigger && <p style={{ margin: "3px 0 0", color: t.text }}><strong>Sign that it is happening:</strong> {r.trigger}</p>}
              </div>
            </li>
          ))}
        </ol>
      </div>
    </VisSection>
  );
}