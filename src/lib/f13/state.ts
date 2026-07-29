/**
 * F13 theme state — the whole theme is seven axes.
 *
 * Adaptation only ever moves these axes (the periphery). Layout anchors,
 * component structure, and interaction targets are never part of state —
 * that line is Thesis 9, enforced by construction.
 */

export interface ThemeState {
  /** Base hue, OKLCH degrees 0–360. Identity of the theme. */
  hue: number;
  /** Color energy 0–1. Scales chroma across every role. */
  chroma: number;
  /** Lightness polarity. */
  mode: 'dark' | 'light';
  /** Lightness spread 0–1. Low = compressed, hushed surfaces; high = punchy elevation. */
  range: number;
  /** Information density 0–1. High = tighter spacing. */
  density: number;
  /** Corner radius 0–1. Sharp → bubbly. */
  radius: number;
  /** Motion amplitude 0–1. 0 = still interface. */
  motion: number;
}

export const DEFAULT_STATE: ThemeState = {
  hue: 265,
  chroma: 0.6,
  mode: 'dark',
  range: 0.6,
  density: 0.5,
  radius: 0.4,
  motion: 0.6,
};

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

/** Normalize a state so every axis is in bounds. All mutations funnel through here. */
export function clampState(s: ThemeState): ThemeState {
  return {
    hue: ((s.hue % 360) + 360) % 360,
    chroma: clamp01(s.chroma),
    mode: s.mode === 'light' ? 'light' : 'dark',
    range: clamp01(s.range),
    density: clamp01(s.density),
    radius: clamp01(s.radius),
    motion: clamp01(s.motion),
  };
}

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
