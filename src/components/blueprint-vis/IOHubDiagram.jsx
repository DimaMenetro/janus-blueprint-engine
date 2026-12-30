import { ArrowRight } from "lucide-react";

/**
 * What a step takes in and what it hands on, on either side of it. From the donor (3f25d14c), which drew it as a picture and
 * cut every label at 32 characters: here the texts stand in full, and on a narrow screen the three parts stand under each other.
 */
export default function IOHubDiagram({ step, t, isDark }) {
  const inputs = step.inputs || [], outputs = step.outputs || [];
  if (!inputs.length && !outputs.length) return null;
  const [IN, OUT] = isDark ? ["#93c5fd", "#86efac"] : ["#1d4ed8", "#15803d"], ink = isDark ? "148,163,184" : "71,85,105";
  const side = (items, name, colour) => (
    <div style={{ flex: "1 1 200px", minWidth: 0 }}>
      <p style={{ margin: "0 0 6px", fontSize: 12, fontWeight: 650, color: colour }}>{name}</p>
      <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
        {items.map((x, i) => <li key={i} style={{ padding: "5px 0 5px 12px", borderLeft: `2px solid ${colour}66`, fontSize: 14, lineHeight: 1.45, color: t.text, overflowWrap: "anywhere" }}>{typeof x === "string" ? x : JSON.stringify(x)}</li>)}
      </ul>
    </div>
  );
  return (
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "12px 18px" }}>
      {inputs.length > 0 && side(inputs, "Takes in", IN)}
      <span aria-hidden="true" style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "8px 14px", borderRadius: 13, fontSize: 13, fontWeight: 650, color: t.title, background: `rgba(${ink},0.12)`, border: `1px solid rgba(${ink},0.3)` }}>
        Step {step.step}<ArrowRight style={{ width: 14, height: 14 }} />
      </span>
      {outputs.length > 0 && side(outputs, "Hands on", OUT)}
    </div>
  );
}