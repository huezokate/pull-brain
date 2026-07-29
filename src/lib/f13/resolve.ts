/**
 * ThemeState → role tokens.
 *
 * Roles follow Material 3's semantic vocabulary (surface / on-surface / primary…)
 * but every value is generated in OKLCH from the seven axes — Material's rigor
 * without Material's look. Output here is *pre-gate*: resolve() proposes,
 * gate.ts disposes.
 */

import type { Oklch } from './color';
import { lerp, type ThemeState } from './state';

export type Role =
  | 'bg'
  | 'surface'
  | 'raised'
  | 'border'
  | 'text'
  | 'textDim'
  | 'primary'
  | 'onPrimary'
  | 'accent'
  | 'onAccent'
  | 'good'
  | 'onGood'
  | 'warn'
  | 'onWarn'
  | 'danger'
  | 'onDanger';

/**
 * Status hues are anchored, not theme-derived: a jam must read as a jam under
 * every theme the axes can produce. Chroma still breathes with the theme so
 * status marks don't scream on a hushed palette — but never below a floor.
 */
const STATUS_HUES = { good: 150, warn: 80, danger: 25 } as const;

function statusRoles(s: ThemeState): Pick<Palette, 'good' | 'onGood' | 'warn' | 'onWarn' | 'danger' | 'onDanger'> {
  const c = 0.09 + 0.08 * s.chroma;
  const l = s.mode === 'dark' ? 0.68 : 0.5;
  const onL = s.mode === 'dark' ? 0.14 : 0.97;
  const mk = (h: number) => ({ l, c, h });
  const on = (h: number) => ({ l: onL, c: 0.02, h });
  return {
    good: mk(STATUS_HUES.good),
    onGood: on(STATUS_HUES.good),
    warn: mk(STATUS_HUES.warn),
    onWarn: on(STATUS_HUES.warn),
    danger: mk(STATUS_HUES.danger),
    onDanger: on(STATUS_HUES.danger),
  };
}

export type Palette = Record<Role, Oklch>;

export function resolvePalette(s: ThemeState): Palette {
  const { hue, chroma: c, range: r } = s;
  const accentHue = (hue + 80) % 360;

  if (s.mode === 'dark') {
    const bgL = 0.13 + 0.04 * c;
    return {
      bg: { l: bgL, c: 0.012 + 0.05 * c, h: hue },
      surface: { l: bgL + lerp(0.03, 0.075, r), c: 0.016 + 0.055 * c, h: hue },
      raised: { l: bgL + lerp(0.06, 0.125, r), c: 0.018 + 0.06 * c, h: hue },
      border: { l: bgL + lerp(0.18, 0.3, r), c: 0.02 + 0.06 * c, h: hue },
      text: { l: lerp(0.9, 0.98, r), c: 0.004 + 0.018 * c, h: hue },
      textDim: { l: lerp(0.9, 0.98, r) - lerp(0.16, 0.24, r), c: 0.01 + 0.03 * c, h: hue },
      primary: { l: 0.7, c: 0.06 + 0.19 * c, h: hue },
      onPrimary: { l: 0.15, c: 0.02 + 0.04 * c, h: hue },
      accent: { l: 0.75, c: 0.05 + 0.18 * c, h: accentHue },
      onAccent: { l: 0.15, c: 0.02 + 0.04 * c, h: accentHue },
      ...statusRoles(s),
    };
  }

  // Higher chroma pulls light backgrounds slightly down in L — pastel needs room.
  const bgL = 0.975 - 0.035 * c;
  return {
    bg: { l: bgL, c: 0.01 + 0.05 * c, h: hue },
    surface: { l: bgL - lerp(0.02, 0.045, r), c: 0.014 + 0.06 * c, h: hue },
    raised: { l: bgL - lerp(0.045, 0.08, r), c: 0.018 + 0.065 * c, h: hue },
    border: { l: bgL - lerp(0.14, 0.24, r), c: 0.02 + 0.06 * c, h: hue },
    text: { l: lerp(0.24, 0.16, r), c: 0.008 + 0.03 * c, h: hue },
    textDim: { l: lerp(0.24, 0.16, r) + lerp(0.2, 0.26, r), c: 0.012 + 0.035 * c, h: hue },
    primary: { l: 0.52, c: 0.07 + 0.18 * c, h: hue },
    onPrimary: { l: 0.97, c: 0.01 + 0.02 * c, h: hue },
    accent: { l: 0.55, c: 0.06 + 0.17 * c, h: accentHue },
    onAccent: { l: 0.97, c: 0.01 + 0.02 * c, h: accentHue },
    ...statusRoles(s),
  };
}

/** Non-color periphery: spacing, radius, motion. Emitted as CSS custom properties. */
export function resolveSurfaceVars(s: ThemeState): Record<string, string> {
  return {
    '--f13-pad': `${Math.round(lerp(26, 12, s.density))}px`,
    '--f13-gap': `${Math.round(lerp(20, 8, s.density))}px`,
    '--f13-radius': `${Math.round(lerp(2, 20, s.radius))}px`,
    '--f13-dur': `${Math.round(s.motion * 400)}ms`,
  };
}
