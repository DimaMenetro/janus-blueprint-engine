import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Zap } from "lucide-react";
import { useTheme } from "@/components/theme/ThemeProvider";
import { light, dark, glassCard, glassError, accentOf, fluid } from "@/components/ui/LiquidGlass";
import { protocolLabel, DEFAULT_PROFILE } from "@/lib/janus/protocolRegistry";
import { executeJanus } from "@/lib/janus/browserAdapter";
import { isOperator } from "@/lib/janus/operatorAccess";
import { useExecution } from "@/components/janus/ExecutionContext";
import { useAuth } from "@/lib/AuthContext";
import QueryForm from "@/components/janus/QueryForm";
import DocumentsSection from "@/components/janus/documents/DocumentsSection";
import { useDocuments } from "@/components/janus/documents/useDocuments";
import { usePromptDraft } from "@/components/janus/prompt/usePromptDraft";
import RunSummary from "@/components/janus/prompt/RunSummary";
import ExecutionModeSelector from "@/components/janus/ExecutionModeSelector";
import ParameterGrid from "@/components/janus/ParameterGrid";
import ModelAllocationSelector from "@/components/janus/ModelAllocationSelector";

/**
 * The Prompt page. On a wide screen the material and the settings stand side by side and the settings stay in view; on a
 * narrow one the material comes first, then what the run will be, then the button.
 */
export default function NewQuery() {
  const navigate = useNavigate();
  const { isDark } = useTheme();
  const t = isDark ? dark : light;
  const { user } = useAuth();
  const operator = isOperator(user); // execution is operator-only (containment); the engine enforces it

  const [queryText, setQueryText] = useState("");
  const [executionMode, setExecutionMode] = useState("standard");
  const [outputMode, setOutputMode] = useState("Blueprint");
  const [blueprintLevel, setBlueprintLevel] = useState("L2");
  const [noveltyDial, setNoveltyDial] = useState("medium");
  const [refresh, setRefresh] = useState(false);
  // The model allocation of the run about to start: a profile plus the operator's per-role changes.
  const [modelSelection, setModelSelection] = useState({ profile: DEFAULT_PROFILE, overrides: {} });
  const [running, setRunning] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const { drive } = useExecution();
  const documents = useDocuments();
  const draft = usePromptDraft(user, queryText, setQueryText);
  const refreshEnabled = refresh && executionMode === "full"; // live research belongs to the Full mode

  const handleExecute = async () => {
    setRunning(true);
    setErrorMessage("");
    try {
      // Progress is not tracked here: the execution observer re-reads durable stage state after every change.
      const result = await drive(hooks => executeJanus(
        { queryText, documents: documents.ready, executionMode, outputMode, blueprintLevel, noveltyDial, refreshEnabled, modelSelection },
        { ...hooks, onDurableChange: async (id) => { draft.forget(); await hooks.onDurableChange(id); } })); // from here on the run holds the query
      navigate(`/results?id=${result.runId}`);
    } catch (err) {
      setRunning(false);
      setErrorMessage(err.message || String(err));
    }
  };
  const card = { ...glassCard(t), padding: "clamp(16px, 2.6vw, 26px)" };
  const rise = (delay) => ({ initial: { opacity: 0, y: 10 }, animate: { opacity: 1, y: 0 }, transition: { delay } });

  return (
    <div style={{ maxWidth: 1240, margin: "0 auto", padding: "clamp(22px, 4vw, 40px) clamp(14px, 3vw, 28px) 40px" }}>
      <motion.div {...rise(0)} style={{ marginBottom: "clamp(18px, 3vw, 28px)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 4 }}>
          <Zap aria-hidden="true" style={{ width: 28, height: 28, color: accentOf(isDark), flexShrink: 0 }} />
          <h1 style={{ fontSize: fluid(24, 34), fontWeight: 700, color: t.title, letterSpacing: "-0.6px", lineHeight: 1.15, margin: 0 }}>Janus Blueprint Engine</h1>
        </div>
        <p style={{ fontSize: 13, color: t.subtitle, margin: 0 }}>{protocolLabel()}</p>
      </motion.div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.55fr)_minmax(340px,1fr)] lg:items-start">
        <motion.div {...rise(0.05)} style={{ ...card, display: "flex", flexDirection: "column", gap: 20 }}>
          {draft.restored && (
            <p role="status" style={{ margin: 0, display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10, fontSize: 13, color: t.subtitle }}>
              This is the query you were writing on this device.
              <button type="button" onClick={() => { setQueryText(""); draft.forget(); }} style={{ background: "none", border: "none", padding: "6px 2px", fontSize: 13, fontWeight: 600, color: accentOf(isDark), cursor: "pointer" }}>Start empty</button>
            </p>
          )}
          <QueryForm value={queryText} onChange={setQueryText} onFiles={documents.add} t={t} isDark={isDark} />
          <DocumentsSection documents={documents} t={t} isDark={isDark} />
        </motion.div>

        <motion.div {...rise(0.1)} className="lg:sticky lg:top-[84px]" style={{ ...card, display: "flex", flexDirection: "column", gap: 24 }}>
          <ExecutionModeSelector value={executionMode} onChange={setExecutionMode} t={t} isDark={isDark} />
          <ParameterGrid outputMode={outputMode} setOutputMode={setOutputMode} blueprintLevel={blueprintLevel} setBlueprintLevel={setBlueprintLevel}
            noveltyDial={noveltyDial} setNoveltyDial={setNoveltyDial} refreshEnabled={refresh} setRefreshEnabled={setRefresh} showRefresh={executionMode === "full"} t={t} isDark={isDark} />
          <ModelAllocationSelector value={modelSelection} onChange={setModelSelection} refresh={refreshEnabled} t={t} isDark={isDark} />
          <RunSummary text={queryText} documents={documents} mode={executionMode} refresh={refreshEnabled} operator={operator} running={running} onExecute={handleExecute} t={t} isDark={isDark} />
          {errorMessage && (
            <div role="alert" style={{ ...glassError(t), padding: "16px 18px", color: isDark ? "#fca5a5" : "#b91c1c" }}>
              <p style={{ margin: "0 0 4px", fontSize: 15, fontWeight: 600 }}>The run did not start</p>
              <p style={{ margin: 0, fontSize: 13, lineHeight: 1.5, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{errorMessage}</p>
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
}