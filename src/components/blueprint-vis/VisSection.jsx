/** The frame of one diagram or panel of the Blueprint: its name, one sentence on how to read it, the thing itself. */
export default function VisSection({ id, title, note, children, t, isDark }) {
  return (
    <section id={id} style={{ marginBottom: "clamp(26px, 4vw, 40px)", scrollMarginTop: 90 }}>
      <h3 style={{ margin: 0, paddingBottom: 8, fontSize: 17, fontWeight: 650, letterSpacing: "-0.2px", color: t.title, borderBottom: `1px dashed ${isDark ? "rgba(148,163,184,0.3)" : "rgba(71,85,105,0.28)"}` }}>{title}</h3>
      {note && <p style={{ margin: "9px 0 0", fontSize: 13, lineHeight: 1.5, color: t.subtitle }}>{note}</p>}
      <div style={{ marginTop: 16 }}>{children}</div>
    </section>
  );
}