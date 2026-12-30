import { useMemo } from "react";
import { Formatted } from "@/components/janus/reader/LongText";
import { fields, filled } from "@/lib/janus/recordMarkdown";

/**
 * WHAT A RECORD HOLDS THAT ITS SCREEN DOES NOT NAME. A layout shows the fields it was written for; a contract gains others.
 * Every tab ends with this, given the fields it already shows (`skip`), so that nothing Janus established is invisible
 * because a screen is older than it. `only`: just these fields, in this order. `bare`: inside a card that has its own frame.
 */
export default function Recorded({ record, only, skip = [], title, bare = false }) {
  const text = useMemo(() => {
    const part = only ? Object.fromEntries(only.filter(k => filled(record?.[k])).map(k => [k, record[k]])) : record;
    return fields(part, { skip }).trim();
  }, [record, only?.join("|"), skip.join("|")]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!text) return null;
  const body = <div className="janus-prose text-slate-700 dark:text-slate-200" style={{ "--janus-title": "currentColor", fontSize: 14, lineHeight: 1.6 }}><Formatted text={text} /></div>;
  if (bare) return <div className="mt-3">{body}</div>;
  return (
    <section className="bg-white/[0.10] dark:bg-white/[0.05] border border-white/60 dark:border-white/35 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.4)] rounded-lg p-4">
      {title && <h4 className="font-semibold text-slate-900 dark:text-white mb-3">{title}</h4>}
      {body}
    </section>
  );
}