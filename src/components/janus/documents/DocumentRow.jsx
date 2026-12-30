import { motion, useReducedMotion } from "framer-motion";
import { Eye, RotateCw, X } from "lucide-react";
import { bytesSaid, wordsIn } from "@/lib/janus/documentReading";

// One colour per kind of file, readable on its own tint in both themes.
const KIND = {
  pdf: { light: ["#b91c1c", "#fee2e2"], dark: ["#fca5a5", "rgba(248,113,113,0.18)"] },
  docx: { light: ["#1d4ed8", "#dbeafe"], dark: ["#93c5fd", "rgba(96,165,250,0.18)"] },
  html: { light: ["#92400e", "#fef3c7"], dark: ["#fcd34d", "rgba(251,191,36,0.18)"] },
  md: { light: ["#6d28d9", "#ede9fe"], dark: ["#c4b5fd", "rgba(167,139,250,0.18)"] },
  other: { light: ["#334155", "#e2e8f0"], dark: ["#cbd5e1", "rgba(148,163,184,0.18)"] },
};

/**
 * One attached document: its kind, name and size, and how far reading it has come. `item` = { key, name, bytes, ext, state, error, doc };
 * state is reading | ready | failed. The same row shows a stored document on a finished run (without `onRemove`).
 */
export default function DocumentRow({ item, onRead, onRemove, onRetry, t, isDark }) {
  const still = useReducedMotion();
  const [ink, tint] = (KIND[item.ext] || KIND.other)[isDark ? "dark" : "light"];
  const { state, doc } = item, failed = state === "failed", reading = state === "reading";
  const said = failed ? item.error : reading ? "Reading…"
    : [doc.pages ? `${doc.pages} page${doc.pages === 1 ? "" : "s"}` : null, `${wordsIn(doc.text).toLocaleString("en-US")} words`, ...(doc.notes || [])].filter(Boolean).join(" · ");
  const action = { width: 40, height: 40, display: "grid", placeItems: "center", background: "none", border: "none", borderRadius: 999, padding: 0, color: t.subtitle, cursor: "pointer" };

  return (
    <li style={{ display: "grid", gridTemplateColumns: "auto minmax(0, 1fr) auto", gridTemplateAreas: '"kind name actions" "kind state state"', columnGap: 12, rowGap: 2, alignItems: "center",
      padding: "8px 6px 12px 12px", borderRadius: 16, background: failed ? t.errorBg : isDark ? "rgba(255,255,255,0.05)" : "rgba(255,255,255,0.6)",
      border: `1px solid ${failed ? t.errorBorder : isDark ? "rgba(255,255,255,0.09)" : "rgba(148,163,184,0.32)"}` }}>
      <span aria-hidden="true" style={{ gridArea: "kind", width: 42, height: 48, display: "grid", placeItems: "center", borderRadius: 9, background: tint, color: ink, fontSize: 10, fontWeight: 700, letterSpacing: "0.04em" }}>
        {(item.ext || "file").toUpperCase().slice(0, 4)}
      </span>
      <div style={{ gridArea: "name", display: "flex", alignItems: "baseline", gap: 8, minWidth: 0 }}>
        <span title={item.name} style={{ fontSize: 14, fontWeight: 600, color: t.title, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0 }}>{item.name}</span>
        <span style={{ fontSize: 12, color: t.subtitle, flexShrink: 0 }}>{bytesSaid(item.bytes)}</span>
      </div>
      <div style={{ gridArea: "actions", display: "flex" }}>
        {state === "ready" && onRead && <button type="button" onClick={() => onRead(item)} aria-label={`Read ${item.name} as Janus reads it`} style={action}><Eye style={{ width: 17, height: 17 }} /></button>}
        {failed && onRetry && <button type="button" onClick={() => onRetry(item.key)} aria-label={`Try to read ${item.name} again`} style={action}><RotateCw style={{ width: 16, height: 16 }} /></button>}
        {onRemove && <button type="button" onClick={() => onRemove(item.key)} aria-label={`Remove ${item.name}`} style={action}><X style={{ width: 16, height: 16 }} /></button>}
      </div>
      <div style={{ gridArea: "state", paddingRight: 8 }}>
        {!(state === "ready" && !onRemove) && (
          <div role="progressbar" aria-label={`Reading ${item.name}`} aria-valuetext={said} style={{ height: 6, borderRadius: 999, overflow: "hidden", background: isDark ? "rgba(255,255,255,0.09)" : "rgba(100,116,139,0.18)", marginBottom: 6 }}>
            {reading && !still
              ? <motion.div animate={{ x: ["-100%", "260%"] }} transition={{ duration: 1.3, repeat: Infinity, ease: "easeInOut" }} style={{ width: "38%", height: "100%", borderRadius: 999, background: ink }} />
              : <motion.div initial={{ width: "0%" }} animate={{ width: reading ? "45%" : "100%" }} transition={{ duration: 0.5 }} style={{ height: "100%", borderRadius: 999, background: failed ? (isDark ? "#f87171" : "#dc2626") : ink }} />}
          </div>
        )}
        <p aria-live="polite" style={{ margin: 0, fontSize: 12, lineHeight: 1.45, color: failed ? (isDark ? "#fca5a5" : "#b91c1c") : t.subtitle }}>{said}</p>
      </div>
    </li>
  );
}