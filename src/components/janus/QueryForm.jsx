import { useDeferredValue, useEffect, useId, useMemo, useRef, useState } from "react";
import { Maximize2 } from "lucide-react";
import { glassSurface, accentOf } from "@/components/ui/LiquidGlass";
import Segments from "@/components/janus/reader/Segments";
import { Formatted } from "@/components/janus/reader/LongText";
import PromptWorkspace from "@/components/janus/prompt/PromptWorkspace";
import { PROMPT_VIEWS, PROMPT_PLACEHOLDER, promptSaid } from "@/components/janus/prompt/promptText";
import { sectionsIn } from "@/lib/janus/longText";

// Past this length the field keeps its largest height instead of measuring itself on every key, and reading needs the workspace.
const LONG = 20000;

/**
 * The prompt editor. It grows with what is written, takes files that are dropped or pasted into it (`onFiles`), shows the
 * text as it reads, and opens the whole screen for a long one. The text is one value throughout: no view keeps its own copy.
 */
export default function QueryForm({ value, onChange, onFiles, t, isDark }) {
  const [view, setView] = useState("write");
  const [open, setOpen] = useState(false);
  const [drag, setDrag] = useState(false);
  const area = useRef(null), id = useId();
  const later = useDeferredValue(value), long = value.length > LONG;
  const headings = useMemo(() => sectionsIn(later).length, [later]);
  const accent = accentOf(isDark);

  useEffect(() => {
    const el = area.current;
    if (!el || view !== "write") return;
    el.style.height = "auto";
    el.style.height = long ? "54vh" : `${Math.min(el.scrollHeight + 2, window.innerHeight * 0.54)}px`;
  }, [value, view, long, open]);

  const taken = (e, files) => { if (!files?.length || !onFiles) return; e.preventDefault(); onFiles(files); };
  const read = () => { if (long) { setView("read"); setOpen(true); } else setView("read"); };

  return (
    <div onDragOver={(e) => { if (onFiles && [...(e.dataTransfer?.types || [])].includes("Files")) { e.preventDefault(); setDrag(true); } }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setDrag(false); }} onDrop={(e) => { setDrag(false); taken(e, e.dataTransfer?.files); }}>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10, marginBottom: 10 }}>
        <label htmlFor={id} style={{ fontSize: 15, fontWeight: 650, color: t.title, marginRight: "auto" }}>Query</label>
        <Segments label="Write or read the query" options={PROMPT_VIEWS} value={open ? "write" : view} onChange={(v) => (v === "read" ? read() : setView(v))} t={t} isDark={isDark} />
        <button type="button" onClick={() => setOpen(true)} aria-label="Open the query on the whole screen"
          style={{ ...glassSurface(t, { density: "focused" }), borderRadius: 999, width: 40, height: 40, display: "grid", placeItems: "center", color: t.title, cursor: "pointer" }}>
          <Maximize2 style={{ width: 15, height: 15 }} />
        </button>
      </div>
      {view === "write" || open ? (
        <textarea id={id} ref={area} value={value} placeholder={drag ? "Drop to attach" : PROMPT_PLACEHOLDER} onChange={(e) => onChange(e.target.value)} onPaste={(e) => taken(e, e.clipboardData?.files)}
          style={{ ...glassSurface(t), display: "block", width: "100%", minHeight: 180, resize: "vertical", padding: "15px 17px", fontSize: 16, lineHeight: 1.6, fontWeight: 450, color: t.title, fontFamily: "inherit",
            outline: drag ? `2px solid ${accent}` : "none", outlineOffset: 2 }} />
      ) : (
        <div className="janus-prose" style={{ ...glassSurface(t), "--janus-title": t.title, color: t.text, minHeight: 180, maxHeight: "54vh", overflowY: "auto", padding: "15px 17px" }}>
          {value.trim() ? <Formatted text={value} /> : <p style={{ color: t.subtitle }}>Nothing written yet.</p>}
        </div>
      )}
      <p style={{ margin: "8px 2px 0", fontSize: 12, color: t.subtitle }}>{promptSaid(later, headings)}</p>
      <PromptWorkspace open={open} onClose={() => { setOpen(false); if (long) setView("write"); }} value={value} onChange={onChange} view={view} onView={setView} t={t} isDark={isDark} />
    </div>
  );
}