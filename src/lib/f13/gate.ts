/**
 * The contrast gate — Thesis 5 as executable law.
 *
 * Every resolved palette passes through here before anything renders.
 * Text pairs are pushed to WCAG AA (4.5:1) minimum by walking the foreground's
 * OKLCH lightness away from the background; hue and chroma — the theme's
 * identity — are touched only as a last resort. The gate cannot be skipped
 * and there is no flag to disable it. APCA Lc is computed alongside for
 * reporting (WCAG 2.x remains the hard floor).
 */

import { apca, wcag, type Oklch } from './color';
import type { Palette, Role } from './resolve';

interface PairSpec {
  fg: Role;
  bg: Role;
  min: number; // WCAG ratio floor
  label: string;
}

/** Which pairs are law. `min: 3` pairs are non-text UI (WCAG 1.4.11). */
const PAIRS: PairSpec[] = [
  { fg: 'text', bg: 'bg', min: 4.5, label: 'body text / background' },
  { fg: 'text', bg: 'surface', min: 4.5, label: 'body text / surface' },
  { fg: 'text', bg: 'raised', min: 4.5, label: 'body text / raised surface' },
  { fg: 'textDim', bg: 'surface', min: 4.5, label: 'secondary text / surface' },
  { fg: 'textDim', bg: 'raised', min: 4.5, label: 'secondary text / raised surface' },
  { fg: 'onPrimary', bg: 'primary', min: 4.5, label: 'label / primary button' },
  { fg: 'onAccent', bg: 'accent', min: 4.5, label: 'label / accent' },
  { fg: 'primary', bg: 'bg', min: 3, label: 'primary UI / background' },
  { fg: 'onGood', bg: 'good', min: 4.5, label: 'label / good status' },
  { fg: 'onWarn', bg: 'warn', min: 4.5, label: 'label / warn status' },
  { fg: 'onDanger', bg: 'danger', min: 4.5, label: 'label / danger status' },
  { fg: 'good', bg: 'surface', min: 3, label: 'good mark / surface' },
  { fg: 'warn', bg: 'surface', min: 3, label: 'warn mark / surface' },
  { fg: 'danger', bg: 'surface', min: 3, label: 'danger mark / surface' },
];

export interface GateResult {
  label: string;
  fg: Role;
  bg: Role;
  required: number;
  ratio: number;
  apca: number;
  adjusted: boolean;
  pass: boolean;
}

export interface GatedPalette {
  palette: Palette;
  report: GateResult[];
}

/** Walk `moving` lightness away from `fixed` until the pair clears `min`. */
function walk(moving: Oklch, fixed: Oklch, min: number): Oklch {
  const direction = moving.l >= fixed.l ? 1 : -1;
  const color = { ...moving };
  let guard = 0;
  while (wcag(color, fixed) < min && guard++ < 200) {
    color.l = Math.min(0.995, Math.max(0.005, color.l + direction * 0.01));
    if ((color.l >= 0.995 || color.l <= 0.005) && wcag(color, fixed) < min) {
      // Lightness is exhausted; sacrifice chroma before ever failing.
      if (color.c <= 0.005) break;
      color.c = Math.max(0, color.c - 0.02);
    }
  }
  return color;
}

/**
 * Enforce a pair. The foreground moves first; if it runs out of room
 * (e.g. a white label on a cyan accent — cyan is intrinsically bright),
 * the background yields too. Something always gives; the floor never does.
 */
function enforce(
  fg: Oklch,
  bg: Oklch,
  min: number,
): { fg: Oklch; bg: Oklch; adjusted: boolean } {
  if (wcag(fg, bg) >= min) return { fg, bg, adjusted: false };
  const movedFg = walk(fg, bg, min);
  if (wcag(movedFg, bg) >= min) return { fg: movedFg, bg, adjusted: true };
  const movedBg = walk(bg, movedFg, min);
  return { fg: movedFg, bg: movedBg, adjusted: true };
}

export function gatePalette(input: Palette): GatedPalette {
  const palette: Palette = { ...input };
  const report: GateResult[] = [];

  for (const pair of PAIRS) {
    const { fg, bg, adjusted } = enforce(palette[pair.fg], palette[pair.bg], pair.min);
    palette[pair.fg] = fg;
    palette[pair.bg] = bg;
    const ratio = wcag(fg, bg);
    report.push({
      label: pair.label,
      fg: pair.fg,
      bg: pair.bg,
      required: pair.min,
      ratio,
      apca: apca(fg, bg),
      adjusted,
      pass: ratio >= pair.min,
    });
  }

  return { palette, report };
}
