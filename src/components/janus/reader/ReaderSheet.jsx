import { useMemo, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { ListTree, X } from "lucide-react";
import { glassSurface } from "@/components/ui/LiquidGlass";

const FONT = "-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Segoe UI', Roboto, sans-serif";

function Outline({ sections, onJump, t }) {
  const top = useMemo(() => Math.min(...sections.map(s => s.level)), [sections]);
  return (
    <nav aria-label="Sections" style={{ overflowY: "auto", padding: "14px 10px calc(24px + env(safe-area-inset-bottom, 0px))", flex: 1 }}>
      <p style={{ margin: "0 10px 8px", fontSize: 12, fontWeight: 600, color: t.subtitle }}>{sections.length} section{sections.length === 1 ? "" : "s"}</p>
      {sections.map(s => (
        <button key={s.offset} type="button" onClick={() => onJump(s.offset)}
          style={{ display: "block", width: "100%", textAlign: "left", background: "none", border: "none", borderRadius: 10, cursor: "pointer", padding: `8px 10px 8px ${10 + Math.min(s.level - top, 3) * 14}px`,
            fontSize: 13, lineHeight: 1.4, fontWeight: s.level === top ? 600 : 500, color: s.level === top ? t.title : t.text }}>
          {s.title}
        </button>
      ))}
    </nav>
  );
}

/**
 * Room for a long text: the whole screen, its sections beside it (over it on a narrow screen), and whatever tools the text
 * needs. Focus stays inside, Escape closes, and closing changes nothing.
 */
export default function ReaderSheet({ open, onClose, title, detail, tools, sections = [], onJump, children, t, isDark }) {
  const [outline, setOutline] = useState(false);
  const button = { ...glassSurface(t, { density: "focused" }), borderRadius: 999, height: 40, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6, color: t.title, fontSize: 13, fontWeight: 600, cursor: "pointer" };
  const line = `1px solid ${isDark ? "rgba(255,255,255,0.08)" : "rgba(148,163,184,0.35)"}`;
  return (
    <Dialog.Root open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Content aria-describedby={undefined}
          style={{ position: "fixed", inset: 0, zIndex: 200, display: "flex", flexDirection: "column", background: t.page, color: t.text, fontFamily: FONT, outline: "none" }}>
          <header style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10, borderBottom: line, padding: "calc(10px + env(safe-area-inset-top, 0px)) calc(16px + env(safe-area-inset-right, 0px)) 10px calc(16px + env(safe-area-inset-left, 0px))" }}>
            <div style={{ flex: "1 1 180px", minWidth: 0 }}>
              <Dialog.Title style={{ margin: 0, fontSize: 16, fontWeight: 650, color: t.title, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{title}</Dialog.Title>
              {detail && <p style={{ margin: "2px 0 0", fontSize: 12, color: t.subtitle, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{detail}</p>}
            </div>
            <Dialog.Close asChild><button type="button" aria-label="Close" style={{ ...button, width: 40, order: 2 }}><X style={{ width: 16, height: 16 }} /></button></Dialog.Close>
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, order: 1 }}>
              {sections.length > 0 && (
                <button type="button" className="lg:!hidden" aria-expanded={outline} onClick={() => setOutline(!outline)} style={{ ...button, padding: "0 14px" }}>
                  <ListTree style={{ width: 15, height: 15 }} />Sections
                </button>
              )}
              {tools}
            </div>
          </header>
          <div style={{ flex: 1, minHeight: 0, display: "flex", position: "relative" }}>
            {sections.length > 0 && (
              <aside className={`${outline ? "flex" : "hidden lg:flex"} max-lg:absolute max-lg:inset-0 max-lg:z-10 lg:w-[300px]`}
                style={{ flexDirection: "column", flexShrink: 0, borderRight: line, background: outline ? t.page : "transparent" }}>
                <Outline sections={sections} t={t} onJump={(offset) => { setOutline(false); onJump(offset); }} />
              </aside>
            )}
            <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>{children}</div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}