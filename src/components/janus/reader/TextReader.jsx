import { useMemo, useRef, useState } from "react";
import { BookOpenText, FileText } from "lucide-react";
import ReaderSheet from "@/components/janus/reader/ReaderSheet";
import LongText from "@/components/janus/reader/LongText";
import Segments from "@/components/janus/reader/Segments";
import { sectionsIn } from "@/lib/janus/longText";

const VIEWS = [{ value: "formatted", label: "Formatted", icon: BookOpenText }, { value: "exact", label: "Exact text", icon: FileText }];

/** Read one text: a document as it was read, or the query of a run. `text` null: closed. `plain`: opens as exact text. */
export default function TextReader({ title, detail, text, plain = false, onClose, t, isDark }) {
  const [view, setView] = useState(plain ? "exact" : "formatted");
  const reader = useRef(null);
  const sections = useMemo(() => sectionsIn(text), [text]);
  return (
    <ReaderSheet open={typeof text === "string"} onClose={onClose} title={title} detail={detail} sections={sections} onJump={(offset) => reader.current?.jump(offset)} t={t} isDark={isDark}
      tools={<Segments label="How the text is shown" options={VIEWS} value={view} onChange={setView} t={t} isDark={isDark} />}>
      <LongText ref={reader} text={text || ""} exact={view === "exact"} label={title} t={t} />
    </ReaderSheet>
  );
}