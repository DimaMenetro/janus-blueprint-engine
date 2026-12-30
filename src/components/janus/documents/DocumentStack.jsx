import { motion } from "framer-motion";

const SHEETS = [
  { light: "#c4b5fd", dark: "#7c6bd6", rest: { rotate: -7, x: -9, y: 0 }, fan: { rotate: -20, x: -34, y: -2 } },
  { light: "#93c5fd", dark: "#4d7fc4", rest: { rotate: 9, x: 9, y: 0 }, fan: { rotate: 20, x: 34, y: -2 } },
  { light: "#ffffff", dark: "#dbe2ec", rest: { rotate: 1, x: 0, y: 0 }, fan: { rotate: 0, x: 0, y: -8 }, lines: true },
];

// Three sheets, neatly piled at rest. They fan out while the drop area is hovered or a file is held over it (the parent's variant).
export default function DocumentStack({ isDark }) {
  return (
    <div aria-hidden="true" style={{ position: "relative", width: 108, height: 74, marginBottom: 2 }}>
      {SHEETS.map((s, i) => (
        <motion.span key={i} variants={{ rest: s.rest, fan: s.fan }} transition={{ type: "spring", stiffness: 260, damping: 18 }}
          style={{ position: "absolute", left: "50%", top: "50%", width: 48, height: 60, margin: "-30px 0 0 -24px", borderRadius: 8, transformOrigin: "center bottom",
            background: isDark ? s.dark : s.light, border: `1px solid ${isDark ? "rgba(12,13,18,0.55)" : "rgba(51,65,85,0.28)"}`, boxShadow: "0 4px 12px rgba(15,23,42,0.12)" }}>
          {s.lines && [22, 28, 26, 16].map((w, n) => <span key={n} style={{ position: "absolute", left: 9, top: 13 + n * 9, width: w, height: 3, borderRadius: 2, background: n ? "#b6c2d2" : "#7c8ba1" }} />)}
        </motion.span>
      ))}
    </div>
  );
}