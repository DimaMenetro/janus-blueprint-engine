import { useDeferredValue, useMemo } from "react";
import { Play } from "lucide-react";
import { motion } from "framer-motion";
import { glassBtn } from "@/components/ui/LiquidGlass";
import { MATERIAL_LIMIT, materialSize, outlineOf } from "@/lib/janus/material";
import { stagePlan } from "@/lib/janus/executionState";
import { isDeterministicStage } from "@/lib/janus/blueprintPipeline";

const n = (x) => x.toLocaleString("en-US");

/** Why the run cannot start yet, in the order the operator would fix it; null when it can. */
function obstacle({ operator, text, documents, size }) {
  if (!operator) return "View only. Executing Janus needs the admin account: use the account button at the top to switch.";
  if (documents.reading) return "A document is still being read.";
  if (documents.failed) return "A document could not be read. Try it again or remove it: a run never starts without something you attached.";
  if (size > MATERIAL_LIMIT) return `This is more than one run takes (${n(MATERIAL_LIMIT)} characters). Beyond that the last stages could not read all of it, and nothing is ever cut. Remove a document, or split the undertaking into several runs.`;
  return text.trim() ? null : documents.ready.length ? "Say what Janus should do with the documents." : "Write the query, or attach it as a document.";
}

/** What is about to run: how much Janus will read, how many model calls that takes at least, and the button. */
export default function RunSummary({ text, documents, mode, refresh, operator, running, onExecute, t, isDark }) {
  const later = useDeferredValue(text), { ready } = documents;
  const size = materialSize(later, ready), share = Math.min(1, size / MATERIAL_LIMIT), over = size > MATERIAL_LIMIT;
  const sections = useMemo(() => outlineOf({ queryText: later, documents: ready.map((d, i) => ({ id: `D${i + 1}`, ...d })) }).length, [later, ready]);
  const calls = stagePlan(mode, { refresh }).filter(k => !isDeterministicStage(k)).length + 1;
  const stop = obstacle({ operator, text, documents, size });
  const blocked = !!stop || running;
  const red = isDark ? "#fca5a5" : "#b91c1c";

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, fontSize: 13, color: t.text }}>
          <span>Material</span><span style={{ fontVariantNumeric: "tabular-nums", color: over ? red : t.text }}>{n(size)} of {n(MATERIAL_LIMIT)} characters</span>
        </div>
        <div aria-hidden="true" style={{ height: 6, borderRadius: 999, overflow: "hidden", marginTop: 6, background: isDark ? "rgba(255,255,255,0.09)" : "rgba(100,116,139,0.18)" }}>
          <div style={{ width: `${Math.max(share * 100, size ? 1.5 : 0)}%`, height: "100%", borderRadius: 999, background: over ? (isDark ? "#f87171" : "#dc2626") : isDark ? "#a78bfa" : "#3b82f6", transition: "width 0.3s ease" }} />
        </div>
        <p style={{ margin: "8px 0 0", fontSize: 12, lineHeight: 1.5, color: t.subtitle }}>
          {sections ? `${n(sections)} section${sections === 1 ? "" : "s"}: Janus has to account for each one. ` : ""}At least {calls} model calls, more only when an answer has to be corrected.
        </p>
      </div>
      <motion.button type="button" whileTap={blocked ? undefined : { scale: 0.98 }} onClick={onExecute} disabled={blocked}
        style={{ ...glassBtn(t), height: 50, width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 8, fontSize: 15, opacity: blocked ? 0.55 : 1, cursor: blocked ? "not-allowed" : "pointer" }}>
        <Play style={{ width: 17, height: 17 }} />{running ? "Running…" : "Execute Janus"}
      </motion.button>
      {stop && <p role="status" style={{ margin: 0, fontSize: 13, lineHeight: 1.5, color: over || documents.failed ? red : t.subtitle }}>{stop}</p>}
    </div>
  );
}