import { useId, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { AlertCircle, X } from "lucide-react";
import { glassSurface, glassBtn, accentOf } from "@/components/ui/LiquidGlass";
import DocumentRow from "@/components/janus/documents/DocumentRow";
import DocumentStack from "@/components/janus/documents/DocumentStack";
import { ACCEPTED_FILES, FORMATS_SAID, LARGEST_SAID } from "@/lib/janus/documentReading";

/**
 * Attach documents to a run: drop them, or choose them. A file is read the moment it arrives, so what the operator sees here
 * is what Janus will read, and no second press is needed before the run may start. Closing the panel detaches nothing.
 */
export default function DocumentDropzone({ documents, onRead, onClose, t, isDark }) {
  const { items, refusals, add, remove, clear, retry } = documents;
  const [drag, setDrag] = useState(false);
  const [help, setHelp] = useState(false);
  const input = useRef(null);
  const helpId = useId();
  const still = useReducedMotion();
  const accent = accentOf(isDark);
  const round = { width: 40, height: 40, display: "grid", placeItems: "center", borderRadius: 999, cursor: "pointer", color: t.title, ...glassSurface(t, { density: "focused" }), padding: 0 };
  const over = (e) => { e.preventDefault(); setDrag(true); };

  return (
    <section aria-label="Attach documents" onKeyDown={(e) => { if (e.key === "Escape") setHelp(false); }}
      style={{ ...glassSurface(t), borderRadius: 24, padding: "clamp(14px, 2.4vw, 22px)" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: 14 }}>
        <h3 style={{ margin: 0, fontSize: 17, fontWeight: 600, letterSpacing: "-0.2px", color: t.title }}>Attach documents</h3>
        <button type="button" onClick={onClose} aria-label="Close. Attached documents stay attached." style={{ ...round, borderRadius: 999 }}>
          <X style={{ width: 16, height: 16 }} />
        </button>
      </div>

      <motion.div initial="rest" animate={drag ? "fan" : "rest"} whileHover={still ? undefined : "fan"}
        onClick={() => input.current?.click()} onDragEnter={over} onDragOver={over}
        onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setDrag(false); }}
        onDrop={(e) => { e.preventDefault(); setDrag(false); if (e.dataTransfer?.files?.length) add(e.dataTransfer.files); }}
        style={{
          display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", gap: 10, cursor: "pointer",
          padding: "clamp(24px, 5vw, 40px) 18px", borderRadius: 18, transition: "background 0.2s ease, border-color 0.2s ease",
          background: drag ? `${accent}1f` : isDark ? "rgba(255,255,255,0.03)" : "rgba(255,255,255,0.35)",
          border: `1.5px ${drag ? "solid" : "dashed"} ${drag ? accent : isDark ? "rgba(148,163,184,0.45)" : "rgba(71,85,105,0.4)"}`,
        }}>
        <DocumentStack isDark={isDark} />
        <p style={{ margin: 0, fontSize: 15, fontWeight: 500, lineHeight: 1.45, color: t.title }}>
          Drag and drop, or{" "}
          <button type="button" onClick={(e) => { e.stopPropagation(); input.current?.click(); }}
            style={{ font: "inherit", fontWeight: 600, color: accent, background: "none", border: "none", padding: "6px 2px", margin: "-6px 0", cursor: "pointer", textDecoration: "underline", textUnderlineOffset: 3 }}>
            choose files
          </button>
        </p>
        <p style={{ margin: 0, fontSize: 13, lineHeight: 1.45, color: t.subtitle }}>{FORMATS_SAID}. Up to {LARGEST_SAID} each.</p>
        <input ref={input} type="file" multiple accept={ACCEPTED_FILES} tabIndex={-1} aria-hidden="true"
          onClick={(e) => e.stopPropagation()} onChange={(e) => { add(e.target.files); e.target.value = ""; }}
          style={{ position: "absolute", width: 1, height: 1, opacity: 0, pointerEvents: "none" }} />
      </motion.div>

      <div role="alert">
        {refusals.map((message) => (
          <div key={message} style={{ display: "flex", alignItems: "flex-start", gap: 8, marginTop: 12, padding: "10px 12px", borderRadius: 14, fontSize: 13, lineHeight: 1.45,
            background: t.errorBg, border: `1px solid ${t.errorBorder}`, color: isDark ? "#fca5a5" : "#b91c1c" }}>
            <AlertCircle style={{ width: 16, height: 16, flexShrink: 0, marginTop: 2 }} />
            <span>{message}</span>
          </div>
        ))}
      </div>

      {items.length > 0 ? (
        <ul style={{ listStyle: "none", margin: "14px 0 0", padding: 0, display: "flex", flexDirection: "column", gap: 10 }}>
          {items.map((item) => <DocumentRow key={item.key} item={item} onRead={onRead} onRemove={remove} onRetry={retry} t={t} isDark={isDark} />)}
        </ul>
      ) : <p style={{ margin: "14px 0 0", textAlign: "center", fontSize: 13, color: t.subtitle }}>No documents attached yet.</p>}

      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12, marginTop: 18 }}>
        <div style={{ position: "relative" }}>
          {help && (
            <div id={helpId} role="note" style={{ position: "absolute", bottom: "calc(100% + 10px)", left: 0, width: "max-content", maxWidth: "min(300px, 76vw)", padding: "12px 14px", borderRadius: 16, fontSize: 13, lineHeight: 1.5, zIndex: 5,
              color: t.text, background: isDark ? "rgba(22,26,36,0.98)" : "rgba(255,255,255,0.98)", border: `1px solid ${isDark ? "rgba(255,255,255,0.14)" : "rgba(148,163,184,0.45)"}`, boxShadow: "0 12px 36px rgba(15,23,42,0.18)" }}>
              Janus reads the full text of every document, with its headings, lists and tables, as part of your query. Images are not read, and a scanned PDF holds no text. The text is kept with the run; the file itself is not.
            </div>
          )}
          <button type="button" aria-label="What Janus reads of a document" aria-expanded={help} aria-controls={help ? helpId : undefined}
            onClick={() => setHelp(!help)} onBlur={() => setHelp(false)} style={{ ...round, borderRadius: 999, fontSize: 16, fontWeight: 600 }}>?</button>
        </div>
        <div style={{ display: "flex", gap: 10, marginLeft: "auto" }}>
          {items.length > 1 && (
            <button type="button" onClick={clear} style={{ ...glassSurface(t, { density: "focused" }), borderRadius: 999, height: 44, padding: "0 20px", fontSize: 14, fontWeight: 600, color: t.title, cursor: "pointer" }}>Remove all</button>
          )}
          <button type="button" onClick={onClose} style={{ ...glassBtn(t), height: 44, padding: "0 26px", fontSize: 14, cursor: "pointer" }}>Done</button>
        </div>
      </div>
    </section>
  );
}