/**
 * Liquid Glass Design System — Core Tokens & Primitives
 * Based on iOS 26 Liquid Glass material language
 * 
 * Glass interacts with its background: refracts color, boosts saturation,
 * specular rim highlights on edges, inner shadows that simulate thickness.
 *
 * TEXT ON GLASS IS READABLE (2026-12-30). subtitle, muted, label and tabText were below the 4.5:1 that small text needs
 * on this glass (muted 2.2:1 in both themes). They are darker in light and lighter in dark; no other token changed.
 */

// ─── LIGHT TOKENS ──────────────────────────────────────────────────────────
export const light = {
  // Page canvas
  page:           'linear-gradient(145deg, #e8edf5 0%, #dde4ef 40%, #e4dff0 100%)',
  orb1:           'radial-gradient(circle, rgba(200,210,240,0.55) 0%, transparent 70%)',
  orb2:           'radial-gradient(circle, rgba(210,200,240,0.45) 0%, transparent 70%)',

  // Card — primary glass container
  card:           'rgba(255,255,255,0.42)',
  cardBorder:     'rgba(255,255,255,0.55)',
  cardShadow:     `inset 0 1px 0 0 rgba(255,255,255,0.85), inset 0 -1px 0 0 rgba(0,0,0,0.06), 0 8px 32px rgba(100,110,160,0.10), 0 1px 3px rgba(0,0,0,0.05)`,

  // Surface — secondary glass
  surface:        'rgba(255,255,255,0.32)',
  surfaceBorder:  'rgba(255,255,255,0.45)',
  surfaceShadow:  'inset 0 1px 0 0 rgba(255,255,255,0.75), inset 0 -1px 0 0 rgba(0,0,0,0.04)',

  // Tab bar glass — heavier than card
  tabBar:         'rgba(255,255,255,0.50)',
  tabBarBorder:   'rgba(255,255,255,0.60)',
  tabBarShadow:   'inset 0 1px 0 0 rgba(255,255,255,0.90), inset 0 -1px 0 0 rgba(0,0,0,0.05), 0 6px 24px rgba(100,110,160,0.08)',

  // Active tab indicator pill
  tabActive:      'rgba(255,255,255,0.65)',
  tabActiveBorder:'rgba(255,255,255,0.75)',
  tabActiveShadow:'inset 0 1px 0 0 rgba(255,255,255,0.90), inset 0 -1px 0 0 rgba(0,0,0,0.04), 0 2px 6px rgba(0,0,0,0.05)',

  // Accessory bar (now playing, context actions)
  accessory:      'rgba(255,255,255,0.45)',
  accessoryBorder:'rgba(255,255,255,0.55)',
  accessoryShadow:'inset 0 1px 0 0 rgba(255,255,255,0.88), inset 0 -1px 0 0 rgba(0,0,0,0.05), 0 4px 16px rgba(100,110,160,0.08)',

  // Primary action button
  btn:            'linear-gradient(145deg, rgba(71,85,105,0.85) 0%, rgba(51,65,85,0.9) 100%)',
  btnBorder:      'rgba(255,255,255,0.20)',
  btnShadow:      'inset 0 1px 0 0 rgba(255,255,255,0.22), inset 0 -1px 0 0 rgba(0,0,0,0.10), 0 6px 20px rgba(51,65,85,0.18)',

  // States
  successBg:      'rgba(240,253,244,0.55)',
  successBorder:  'rgba(134,239,172,0.4)',
  errorBg:        'rgba(254,226,226,0.5)',
  errorBorder:    'rgba(252,165,165,0.4)',

  // Typography
  title:          '#1e293b',
  subtitle:       '#4f5e74',
  text:           '#334155',
  muted:          '#5c6b80',
  label:          '#5c6b80',

  // Tab text
  tabText:        '#4f5e74',
  tabTextActive:  '#1e293b',
};

// ─── DARK TOKENS ───────────────────────────────────────────────────────────
export const dark = {
  page:           'linear-gradient(145deg, #0c0d12 0%, #10121a 40%, #0e1018 100%)',
  orb1:           'radial-gradient(circle, rgba(56,80,140,0.3) 0%, transparent 70%)',
  orb2:           'radial-gradient(circle, rgba(80,50,120,0.25) 0%, transparent 70%)',

  card:           'rgba(255,255,255,0.055)',
  cardBorder:     'rgba(255,255,255,0.08)',
  cardShadow:     'inset 0 1px 0 0 rgba(255,255,255,0.09), inset 0 -1px 0 0 rgba(0,0,0,0.35), 0 8px 32px rgba(0,0,0,0.30), 0 1px 3px rgba(0,0,0,0.20)',

  surface:        'rgba(255,255,255,0.045)',
  surfaceBorder:  'rgba(255,255,255,0.07)',
  surfaceShadow:  'inset 0 1px 0 0 rgba(255,255,255,0.07), inset 0 -1px 0 0 rgba(0,0,0,0.25)',

  tabBar:         'rgba(255,255,255,0.065)',
  tabBarBorder:   'rgba(255,255,255,0.10)',
  tabBarShadow:   'inset 0 1px 0 0 rgba(255,255,255,0.10), inset 0 -1px 0 0 rgba(0,0,0,0.30), 0 6px 24px rgba(0,0,0,0.25)',

  tabActive:      'rgba(255,255,255,0.10)',
  tabActiveBorder:'rgba(255,255,255,0.15)',
  tabActiveShadow:'inset 0 1px 0 0 rgba(255,255,255,0.12), inset 0 -1px 0 0 rgba(0,0,0,0.20), 0 2px 6px rgba(0,0,0,0.18)',

  accessory:      'rgba(255,255,255,0.055)',
  accessoryBorder:'rgba(255,255,255,0.09)',
  accessoryShadow:'inset 0 1px 0 0 rgba(255,255,255,0.09), inset 0 -1px 0 0 rgba(0,0,0,0.28), 0 4px 16px rgba(0,0,0,0.22)',

  btn:            'linear-gradient(145deg, rgba(148,163,184,0.18) 0%, rgba(100,116,139,0.22) 100%)',
  btnBorder:      'rgba(255,255,255,0.09)',
  btnShadow:      'inset 0 1px 0 0 rgba(255,255,255,0.10), inset 0 -1px 0 0 rgba(0,0,0,0.22), 0 6px 20px rgba(0,0,0,0.25)',

  successBg:      'rgba(20,83,45,0.2)',
  successBorder:  'rgba(74,222,128,0.2)',
  errorBg:        'rgba(127,29,29,0.2)',
  errorBorder:    'rgba(248,113,113,0.2)',

  title:          '#f1f5f9',
  subtitle:       '#a3b1c4',
  text:           '#cbd5e1',
  muted:          '#8795aa',
  label:          '#8795aa',

  tabText:        '#93a1b5',
  tabTextActive:  '#e2e8f0',
};

/** The accent of each theme (blue in light, violet in dark), readable as text on glass. */
export const accentOf = (isDark) => (isDark ? '#a78bfa' : '#2563eb');

/** A size between `min` and `max` pixels that follows the width of the screen, from 360 to 1280. */
export const fluid = (min, max) => `clamp(${min}px, calc(${(min - (max - min) * 0.3913).toFixed(2)}px + ${((max - min) / 9.2).toFixed(3)}vw), ${max}px)`;

// ─── DENSITY (restored from the donor, 3f25d14c) ───────────────────────────
// The glass answers to what it holds: "sparse" is thinner (a long page would close in), "dense" and "focused" are more
// solid (much behind it, or the thing in hand). The factories take { density } as an optional second argument.
const DENSITY_SHIFTS = {
  sparse:  { opacityMul: 0.7,  blurAdd: -8, saturateAdd: -10 },
  dense:   { opacityMul: 1.25, blurAdd: 8,  saturateAdd: 15 },
  focused: { opacityMul: 1.4,  blurAdd: 4,  saturateAdd: 10 },
};
const shiftBg = (bg, shift) => {
  const m = shift && bg.match(/^rgba\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*\)$/);
  return m ? `rgba(${m[1]},${m[2]},${m[3]},${Math.min(1, Number(m[4]) * shift.opacityMul).toFixed(3)})` : bg;
};
const glass = (bg, blur, saturate, density) => {
  const shift = DENSITY_SHIFTS[density];
  const filter = shift ? `blur(${Math.max(8, blur + shift.blurAdd)}px) saturate(${Math.max(100, saturate + shift.saturateAdd)}%)` : `blur(${blur}px) saturate(${saturate}%)`;
  return { background: shiftBg(bg, shift), backdropFilter: filter, WebkitBackdropFilter: filter };
};

// ─── GLASS STYLE FACTORIES ─────────────────────────────────────────────────

/** Primary glass card — heavy blur, smooth contoured corners, thin border */
export const glassCard = (t, { density } = {}) => ({
  ...glass(t.card, 40, 180, density),
  border: `1px solid ${t.cardBorder}`,
  boxShadow: t.cardShadow,
  borderRadius: 28,
});

/** Secondary glass surface — lighter blur, smooth rounded edges */
export const glassSurface = (t, { density } = {}) => ({
  ...glass(t.surface, 24, 160, density),
  border: `1px solid ${t.surfaceBorder}`,
  boxShadow: t.surfaceShadow,
  borderRadius: 20,
});

/** Tab bar glass — heaviest blur, full capsule pill */
export const glassTabBar = (t, { density } = {}) => ({
  ...glass(t.tabBar, 50, 200, density),
  border: `1px solid ${t.tabBarBorder}`,
  boxShadow: t.tabBarShadow,
  borderRadius: 999,
});

/** Active tab indicator capsule — full pill */
export const glassTabActive = (t) => ({
  background: t.tabActive,
  backdropFilter: 'blur(20px)',
  WebkitBackdropFilter: 'blur(20px)',
  border: `1px solid ${t.tabActiveBorder}`,
  boxShadow: t.tabActiveShadow,
  borderRadius: 999,
});

/** Accessory bar — smooth lozenge, thin border */
export const glassAccessory = (t, { density } = {}) => ({
  ...glass(t.accessory, 40, 180, density),
  border: `1px solid ${t.accessoryBorder}`,
  boxShadow: t.accessoryShadow,
  borderRadius: 999,
});

/** Primary action button — full pill capsule, thin border */
export const glassBtn = (t) => ({
  background: t.btn,
  backdropFilter: 'blur(20px)',
  WebkitBackdropFilter: 'blur(20px)',
  border: `1px solid ${t.btnBorder}`,
  boxShadow: t.btnShadow,
  borderRadius: 999,
  color: 'white',
  fontWeight: 600,
});

/** Error state — smooth contoured corners, thin border */
export const glassError = (t) => ({
  background: t.errorBg,
  border: `1px solid ${t.errorBorder}`,
  boxShadow: 'inset 0 1px 0 0 rgba(255,255,255,0.3)',
  borderRadius: 24,
});

/** Success state — smooth contoured corners, thin border */
export const glassSuccess = (t) => ({
  background: t.successBg,
  border: `1px solid ${t.successBorder}`,
  boxShadow: 'inset 0 1px 0 0 rgba(255,255,255,0.3)',
  borderRadius: 24,
});