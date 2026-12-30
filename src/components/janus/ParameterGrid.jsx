import { Switch } from "@/components/ui/switch";
import { glassSurface } from "@/components/ui/LiquidGlass";
import GlassSelect from "@/components/janus/GlassSelect";

const OUTPUT = ["Blueprint", "Research Plan", "Product Spec", "Technical Architecture"].map(v => ({ value: v, label: v }));
const LEVEL = [{ value: "L1", label: "L1 · Simple" }, { value: "L2", label: "L2 · Detailed" }, { value: "L3", label: "L3 · Complete" }];
const NOVELTY = [{ value: "low", label: "Low · Conservative" }, { value: "medium", label: "Medium · Balanced" }, { value: "high", label: "High · Innovative" }];

/** What the run produces and how it searches. Live Refresh belongs to the Full mode (`showRefresh`). */
export default function ParameterGrid({ outputMode, setOutputMode, blueprintLevel, setBlueprintLevel, noveltyDial, setNoveltyDial, refreshEnabled, setRefreshEnabled, showRefresh, t, isDark }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 16 }}>
      <GlassSelect label="Output" value={outputMode} onChange={setOutputMode} t={t} isDark={isDark} options={OUTPUT} />
      <GlassSelect label="Blueprint level" value={blueprintLevel} onChange={setBlueprintLevel} t={t} isDark={isDark} options={LEVEL} />
      <GlassSelect label="Novelty" value={noveltyDial} onChange={setNoveltyDial} t={t} isDark={isDark} options={NOVELTY} />
      {showRefresh && (
        <div style={{ gridColumn: "1 / -1" }}>
          <label style={{ ...glassSurface(t), padding: "13px 16px", display: "flex", alignItems: "center", gap: 14, cursor: "pointer" }}>
            <span style={{ flex: 1 }}>
              <span style={{ display: "block", fontSize: 14, fontWeight: 600, color: t.title }}>Live Refresh</span>
              <span style={{ display: "block", fontSize: 12, lineHeight: 1.5, color: t.subtitle, marginTop: 2 }}>
                {refreshEnabled
                  ? "Before it reasons, Janus researches your problem on the web across all 25 subdomains. Code opens every source it names. This adds 6 model calls, and the run stops if nothing can be confirmed."
                  : "Off: Janus reasons from what its models learned in training, and says so."}
              </span>
            </span>
            <Switch checked={refreshEnabled} onCheckedChange={setRefreshEnabled} aria-label="Live Refresh" />
          </label>
        </div>
      )}
    </div>
  );
}