/**
 * OKLCH color primitives for F13, built on culori.
 * Everything in the system is an Oklch triple until the last possible moment.
 */

import { clampChroma, converter, formatHex, wcagContrast } from 'culori';
import { APCAcontrast, sRGBtoY } from 'apca-w3';

export interface Oklch {
  l: number; // 0–1
  c: number; // 0–~0.37
  h: number; // 0–360
}

const toRgb = converter('rgb');

/** Pull an out-of-gamut OKLCH color back inside sRGB by walking chroma down. */
export function inGamut(color: Oklch): Oklch {
  const clamped = clampChroma({ mode: 'oklch', ...color }, 'oklch');
  return { l: clamped.l ?? color.l, c: clamped.c ?? 0, h: clamped.h ?? color.h };
}

export function toHex(color: Oklch): string {
  return formatHex({ mode: 'oklch', ...inGamut(color) });
}

export function toCss(color: Oklch): string {
  const g = inGamut(color);
  return `oklch(${(g.l * 100).toFixed(1)}% ${g.c.toFixed(3)} ${g.h.toFixed(1)})`;
}

/** WCAG 2.x contrast ratio between two OKLCH colors (1–21). */
export function wcag(fg: Oklch, bg: Oklch): number {
  return wcagContrast({ mode: 'oklch', ...inGamut(fg) }, { mode: 'oklch', ...inGamut(bg) });
}

function rgb255(color: Oklch): [number, number, number] {
  const rgb = toRgb({ mode: 'oklch', ...inGamut(color) });
  const f = (n: number | undefined) => Math.round(Math.min(1, Math.max(0, n ?? 0)) * 255);
  return [f(rgb.r), f(rgb.g), f(rgb.b)];
}

/** APCA Lc value (± ~0–108). Reported alongside WCAG; the hard gate stays WCAG AA. */
export function apca(fg: Oklch, bg: Oklch): number {
  const lc = APCAcontrast(sRGBtoY(rgb255(fg)), sRGBtoY(rgb255(bg)));
  return typeof lc === 'number' ? lc : 0;
}
