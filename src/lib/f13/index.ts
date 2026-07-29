/**
 * F13 public API.
 *
 *   applyCommand(state, "i'm overwhelmed")  → new state + what matched
 *   applyReadiness(state, 42)               → new state from Oura readiness
 *   resolveTheme(state)                     → gated tokens + CSS vars + contrast report
 *
 * There is no path from state to rendered color that bypasses the gate.
 */

import { toCss, toHex } from './color';
import { gatePalette, type GateResult } from './gate';
import { resolvePalette, resolveSurfaceVars, type Palette, type Role } from './resolve';
import type { ThemeState } from './state';

export { DEFAULT_STATE, clampState } from './state';
export type { ThemeState } from './state';
export { applyCommand, applyReadiness } from './intent';
export type { IntentResult } from './intent';
export type { GateResult } from './gate';
export type { Role } from './resolve';

export interface ResolvedTheme {
  palette: Palette;
  hex: Record<Role, string>;
  cssVars: Record<string, string>;
  report: GateResult[];
}

export function resolveTheme(state: ThemeState): ResolvedTheme {
  const { palette, report } = gatePalette(resolvePalette(state));

  const hex = {} as Record<Role, string>;
  const cssVars: Record<string, string> = resolveSurfaceVars(state);
  for (const role of Object.keys(palette) as Role[]) {
    hex[role] = toHex(palette[role]);
    cssVars[`--f13-${role.toLowerCase()}`] = toCss(palette[role]);
  }

  return { palette, hex, cssVars, report };
}
