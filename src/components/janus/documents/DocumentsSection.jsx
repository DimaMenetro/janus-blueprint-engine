import { useState } from "react";
import { Paperclip } from "lucide-react";
import { glassSurface } from "@/components/ui/LiquidGlass";
import DocumentDropzone from "@/components/janus/documents/DocumentDropzone";
import DocumentRow from "@/components/janus/documents/DocumentRow";
import TextReader from "@/components/janus/reader/TextReader";

const count = (n) => n.toLocaleString("en-US");

/**
 * The documents of the prompt. Closed, it is one button, and every attached document stays in sight; open, it is the drop
 * area. A file refused while it is closed opens it, so the reason is never hidden.
 */
export default function DocumentsSection({ documents, t, isDark }) {
  const [open, setOpen] = useState(false);
  const [read, setRead] = useState(null);
  const { items, refusals, remove, retry } = documents;
  const doc = read && items.find(i => i.key === read)?.doc;

  return (
    <>
      {open || refusals.length ? (
        <DocumentDropzone documents={documents} onRead={(i) => setRead(i.key)} onClose={() => { documents.dismiss(); setOpen(false); }} t={t} isDark={isDark} />
      ) : (
        <div>
          {items.length > 0 && (
            <ul aria-label="Attached documents" style={{ listStyle: "none", margin: "0 0 12px", padding: 0, display: "flex", flexDirection: "column", gap: 10 }}>
              {items.map(i => <DocumentRow key={i.key} item={i} onRead={(x) => setRead(x.key)} onRemove={remove} onRetry={retry} t={t} isDark={isDark} />)}
            </ul>
          )}
          <button type="button" onClick={() => setOpen(true)}
            style={{ ...glassSurface(t, { density: "focused" }), borderRadius: 999, height: 44, padding: "0 20px", display: "inline-flex", alignItems: "center", gap: 8, fontSize: 14, fontWeight: 600, color: t.title, cursor: "pointer" }}>
            <Paperclip style={{ width: 16, height: 16 }} />{items.length ? "Attach more" : "Attach documents"}
          </button>
        </div>
      )}
      {doc && <TextReader title={doc.name} detail={`As Janus reads it · ${count(doc.text.length)} characters`} text={doc.text} plain={doc.method === "text" && !/\.(md|markdown)$/i.test(doc.name)} onClose={() => setRead(null)} t={t} isDark={isDark} />}
    </>
  );
}