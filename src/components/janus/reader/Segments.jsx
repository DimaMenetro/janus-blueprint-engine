import { accentOf } from "@/components/ui/LiquidGlass";

/** A small switch between views of the same thing. `options`: [{ value, label, icon }]. */
export default function Segments({ label, options, value, onChange, t, isDark }) {
  return (
    <div role="group" aria-label={label} style={{ display: "inline-flex", padding: 3, borderRadius: 999, background: isDark ? "rgba(255,255,255,0.06)" : "rgba(100,116,139,0.12)" }}>
      {options.map(({ value: v, label: said, icon: Icon }) => {
        const on = v === value;
        return (
          <button key={v} type="button" aria-pressed={on} onClick={() => onChange(v)}
            style={{ display: "inline-flex", alignItems: "center", gap: 6, height: 34, padding: "0 13px", borderRadius: 999, border: "none", cursor: "pointer", fontSize: 13, fontWeight: on ? 600 : 500,
              color: on ? t.title : t.subtitle, background: on ? (isDark ? "rgba(255,255,255,0.13)" : "rgba(255,255,255,0.92)") : "transparent", boxShadow: on ? "0 1px 4px rgba(15,23,42,0.12)" : "none", transition: "background 0.2s ease" }}>
            {Icon && <Icon style={{ width: 14, height: 14, color: on ? accentOf(isDark) : undefined }} />}
            {said}
          </button>
        );
      })}
    </div>
  );
}