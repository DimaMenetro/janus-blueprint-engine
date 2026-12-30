import { forwardRef, memo, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import { blocksOf, piecesOf } from "@/lib/janus/longText";

// A picture in a document may live on someone else's server: it is named, never fetched. Links open outside the app.
const MARKDOWN = {
  img: ({ alt, src }) => <em>[image: {alt || src || "not named"}]</em>,
  a: ({ href, children }) => <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>,
};

export function Formatted({ text }) {
  const blocks = useMemo(() => blocksOf(text), [text]);
  return blocks.map((b, i) => (b.page ? <div key={i} className="page">Page {b.page}</div>
    : b.rows ? (
      <div key={i} className="table"><table>
        {b.head && <thead><tr>{b.head.map((c, n) => <th key={n}>{c}</th>)}</tr></thead>}
        <tbody>{b.rows.map((r, n) => <tr key={n}>{r.map((c, m) => <td key={m}>{c}</td>)}</tr>)}</tbody>
      </table></div>
    ) : <div key={i} className="md"><ReactMarkdown components={MARKDOWN}>{b.md}</ReactMarkdown></div>));
}

/** One piece of the text. It is built once it comes near the screen; until then it holds its place. */
const Piece = memo(function Piece({ piece, exact, root, hold }) {
  const [near, setNear] = useState(false);
  const el = useRef(null);
  useEffect(() => {
    if (near) return undefined;
    const watch = new IntersectionObserver(([e]) => { if (e.isIntersecting) setNear(true); }, { root: root.current, rootMargin: "1400px 0px" });
    watch.observe(el.current);
    return () => watch.disconnect();
  }, [near, root]);
  return (
    <div ref={(node) => { el.current = node; hold(piece.offset, node); }} style={near ? undefined : { minHeight: Math.ceil(piece.text.length / 78) * 26 }}>
      {near && (exact ? <pre style={{ whiteSpace: "pre-wrap", background: "none", padding: 0, margin: 0, fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", fontSize: "0.88em" }}>{piece.text}</pre> : <Formatted text={piece.text} />)}
    </div>
  );
});

/**
 * A long text in its own scrolling area: formatted, or exactly as Janus reads it (`exact`). `ref.jump(offset)` brings the
 * section that begins there to the top.
 */
const LongText = forwardRef(function LongText({ text, exact = false, t, label }, ref) {
  const pieces = useMemo(() => piecesOf(text), [text]);
  const root = useRef(null), places = useRef(new Map());
  const hold = useRef((offset, node) => { if (node) places.current.set(offset, node); else places.current.delete(offset); }).current;
  useImperativeHandle(ref, () => ({ jump: (offset) => {
    const piece = pieces.reduce((best, p) => (p.offset <= offset ? p : best), pieces[0]);
    // The pieces around the target are built as they come near, which moves it: it is brought back for a few frames.
    let frames = 14;
    const go = () => { places.current.get(piece?.offset)?.scrollIntoView({ block: "start" }); if ((frames -= 1) > 0) requestAnimationFrame(go); };
    go();
  } }), [pieces]);

  return (
    <div ref={root} tabIndex={0} role="region" aria-label={label} style={{ flex: 1, minHeight: 0, overflowY: "auto", WebkitOverflowScrolling: "touch", outline: "none" }}>
      <div className="janus-prose" style={{ "--janus-title": t.title, color: t.text, maxWidth: 820, margin: "0 auto", padding: "22px clamp(18px, 5vw, 48px) calc(60px + env(safe-area-inset-bottom, 0px))" }}>
        {pieces.map(p => <Piece key={`${p.offset}:${p.text.length}`} piece={p} exact={exact} root={root} hold={hold} />)}
      </div>
    </div>
  );
});
export default LongText;