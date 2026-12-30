import { useDeferredValue, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronUp, Search } from "lucide-react";
import ReaderSheet from "@/components/janus/reader/ReaderSheet";
import LongText from "@/components/janus/reader/LongText";
import Segments from "@/components/janus/reader/Segments";
import { findAll, sectionsIn } from "@/lib/janus/longText";
import { PROMPT_VIEWS, PROMPT_PLACEHOLDER, promptSaid } from "@/components/janus/prompt/promptText";

/** Put the caret (or a selection) at `offset` and bring its line into view. The line's height is measured on a copy of the text before it. */
function goTo(area, offset, length = 0) {
  if (!area) return;
  area.focus({ preventScroll: true });
  area.setSelectionRange(offset, offset + length);
  const style = getComputedStyle(area), copy = document.createElement("div");
  ["font", "letterSpacing", "lineHeight", "padding", "boxSizing", "tabSize"].forEach(k => { copy.style[k] = style[k]; });
  Object.assign(copy.style, { position: "absolute", visibility: "hidden", top: 0, left: 0, width: `${area.clientWidth}px`, whiteSpace: "pre-wrap", overflowWrap: "break-word" });
  copy.textContent = `${area.value.slice(0, offset)}.`;
  document.body.appendChild(copy);
  area.scrollTop = Math.max(0, copy.scrollHeight - parseFloat(style.paddingBottom) - area.clientHeight * 0.3);
  copy.remove();
}

/** The prompt with the whole screen: write or read it, go to a section, find a word. It edits the same text as the page. */
export default function PromptWorkspace({ open, onClose, value, onChange, view, onView, t, isDark }) {
  const [needle, setNeedle] = useState("");
  const [at, setAt] = useState(-1);
  const area = useRef(null), reader = useRef(null);
  const later = useDeferredValue(value);
  const sections = useMemo(() => (open ? sectionsIn(later) : []), [later, open]);
  const hits = useMemo(() => (open ? findAll(later, needle) : []), [later, needle, open]);
  const writing = view === "write";
  const step = (by) => {
    if (!hits.length) return;
    const n = (at + by + hits.length) % hits.length;
    setAt(n);
    goTo(area.current, hits[n], needle.length);
  };
  const small = { width: 34, height: 34, display: "grid", placeItems: "center", background: "none", border: "none", borderRadius: 999, color: t.title, cursor: hits.length ? "pointer" : "default", opacity: hits.length ? 1 : 0.4 };

  return (
    <ReaderSheet open={open} onClose={onClose} title="Query" detail={promptSaid(later, sections.length)} sections={sections} t={t} isDark={isDark}
      onJump={(offset) => (writing ? goTo(area.current, offset) : reader.current?.jump(offset))}
      tools={<>
        {writing && (
          <div style={{ display: "inline-flex", alignItems: "center", gap: 2, height: 40, padding: "0 4px 0 12px", borderRadius: 999, background: isDark ? "rgba(255,255,255,0.06)" : "rgba(100,116,139,0.12)" }}>
            <Search aria-hidden="true" style={{ width: 14, height: 14, color: t.subtitle, flexShrink: 0 }} />
            <input value={needle} aria-label="Find in the query" placeholder="Find" onChange={(e) => { setNeedle(e.target.value); setAt(-1); }}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); step(e.shiftKey ? -1 : 1); } }}
              style={{ width: "clamp(84px, 16vw, 170px)", background: "none", border: "none", outline: "none", fontSize: 16, color: t.title, padding: "0 6px", fontFamily: "inherit" }} />
            {needle && <span aria-live="polite" style={{ fontSize: 12, color: t.subtitle, whiteSpace: "nowrap" }}>{hits.length ? `${at + 1 || "–"} of ${hits.length}` : "none"}</span>}
            <button type="button" aria-label="Previous match" onClick={() => step(-1)} style={small}><ChevronUp style={{ width: 15, height: 15 }} /></button>
            <button type="button" aria-label="Next match" onClick={() => step(1)} style={small}><ChevronDown style={{ width: 15, height: 15 }} /></button>
          </div>
        )}
        <Segments label="Write or read the query" options={PROMPT_VIEWS} value={view} onChange={onView} t={t} isDark={isDark} />
      </>}>
      {writing ? (
        <textarea ref={area} value={value} onChange={(e) => onChange(e.target.value)} aria-label="Query" placeholder={PROMPT_PLACEHOLDER}
          style={{ flex: 1, minHeight: 0, width: "100%", maxWidth: 900, margin: "0 auto", resize: "none", border: "none", outline: "none", background: "transparent", color: t.title, fontFamily: "inherit",
            fontSize: 16, lineHeight: 1.65, padding: "20px clamp(18px, 5vw, 40px) calc(40px + env(safe-area-inset-bottom, 0px))" }} />
      ) : <LongText ref={reader} text={value} label="Query" t={t} />}
    </ReaderSheet>
  );
}