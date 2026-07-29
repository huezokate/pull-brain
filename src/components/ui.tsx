/**
 * Pull Brain UI primitives. Styled exclusively by engine tokens (--f13-*):
 * no raw hex, no raw px for pad/gap/radius, durations via --f13-dur.
 * Status is never color-alone — every status renders an icon + label.
 */

import { useEffect, useState, type ReactNode } from 'react';
import type { Severity } from '../data/types';

/**
 * Split-flap counter, train-departure-board style. When the target value
 * changes, the display steps one unit at a time (~120 ms per flip) and each
 * digit cell re-mounts with the flap-in animation — the celebration IS the
 * mechanism. Flip cadence is fixed (mechanical boards don't ease).
 */
export function SplitFlap({ value }: { value: number }) {
  const [disp, setDisp] = useState(value);
  useEffect(() => {
    if (disp === value) return;
    const iv = setInterval(() => {
      setDisp((d) => (d === value ? d : d + Math.sign(value - d)));
    }, 120);
    return () => clearInterval(iv);
  }, [value, disp]);
  return (
    <span className="inline-flex" style={{ gap: '3px', perspective: '300px' }}>
      {String(disp).split('').map((ch, i) => (
        <span
          key={`${i}-${ch}`}
          className="flap-cell text-3xl font-semibold leading-none"
          style={{ padding: '2px 5px', fontVariantNumeric: 'tabular-nums' }}
        >
          {ch}
        </span>
      ))}
    </span>
  );
}

export function SectionCard({ title, action, children }: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      className="flex flex-col"
      style={{
        background: 'var(--f13-surface)',
        borderRadius: 'var(--f13-radius)',
        border: '1px solid var(--f13-border)',
        padding: 'var(--f13-pad)',
        gap: 'var(--f13-gap)',
        transition: 'background var(--f13-dur), border-color var(--f13-dur)',
      }}
    >
      <header className="flex items-baseline justify-between">
        <h2 className="text-sm font-semibold uppercase tracking-wider" style={{ color: 'var(--f13-textdim)' }}>
          {title}
        </h2>
        {action}
      </header>
      {children}
    </section>
  );
}

export function Sparkline({ points }: { points: number[] }) {
  const w = 96, h = 28;
  const min = Math.min(...points), max = Math.max(...points);
  const span = max - min || 1;
  const xy = points.map((p, i) => [
    (i / (points.length - 1)) * (w - 4) + 2,
    h - 3 - ((p - min) / span) * (h - 6),
  ]);
  const d = xy.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const [ex, ey] = xy[xy.length - 1];
  return (
    <svg width={w} height={h} aria-hidden="true">
      <path d={d} fill="none" stroke="var(--f13-textdim)" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={ex} cy={ey} r={4} fill="var(--f13-primary)" stroke="var(--f13-surface)" strokeWidth={2} />
    </svg>
  );
}

export function StatTile({ label, value, delta, deltaGood, trend, onClick, flip }: {
  label: string;
  value: string;
  delta?: string;
  /** Whether this delta direction is good news (colors the delta). */
  deltaGood?: boolean;
  trend?: number[];
  /** Makes the tile interactive (e.g. jump to a related section). */
  onClick?: () => void;
  /** Render the (numeric) value as a split-flap board that flips on change. */
  flip?: boolean;
}) {
  return (
    <div
      className={`flex flex-col justify-between${onClick ? ' cursor-pointer' : ''}`}
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      style={{
        background: 'var(--f13-raised)',
        borderRadius: 'var(--f13-radius)',
        padding: 'var(--f13-pad)',
        gap: 'calc(var(--f13-gap) / 2)',
        transition: 'background var(--f13-dur)',
      }}
    >
      <div className="text-xs" style={{ color: 'var(--f13-textdim)' }}>{label}</div>
      <div className="flex items-end justify-between" style={{ gap: 'var(--f13-gap)' }}>
        {flip ? (
          <SplitFlap value={parseInt(value, 10) || 0} />
        ) : (
          <div className="text-3xl font-semibold leading-none">{value}</div>
        )}
        {trend && <Sparkline points={trend} />}
      </div>
      {delta && (
        <div className="text-xs font-medium" style={{ color: deltaGood ? 'var(--f13-good)' : 'var(--f13-textdim)' }}>
          {delta}
        </div>
      )}
    </div>
  );
}

/** Meter: fill carries severity; track is a light mix of the same hue. */
export function Meter({ pct, severity }: { pct: number; severity: 'good' | 'warn' | 'danger' }) {
  const hue = `var(--f13-${severity})`;
  return (
    <div
      className="w-full overflow-hidden"
      style={{
        height: '8px',
        borderRadius: 'var(--f13-radius)',
        background: `color-mix(in oklch, ${hue} 18%, var(--f13-surface))`,
      }}
    >
      <div
        style={{
          width: `${Math.min(100, pct)}%`,
          height: '100%',
          background: hue,
          borderRadius: 'var(--f13-radius)',
          transition: 'width var(--f13-dur), background var(--f13-dur)',
        }}
      />
    </div>
  );
}

const SEVERITY_GLYPH: Record<Severity | 'good', string> = { good: '✓', warn: '△', danger: '◆', critical: '◉' };
// 'critical' reuses the danger color role — its prominence comes from the
// flashing banner treatment, not a new hue the gate would have to learn.
const SEVERITY_ROLE: Record<Severity | 'good', string> = { good: 'good', warn: 'warn', danger: 'danger', critical: 'danger' };

export function StatusBadge({ severity, label }: { severity: Severity | 'good'; label: string }) {
  return (
    <span
      className="inline-flex items-center text-xs font-semibold whitespace-nowrap"
      style={{
        background: `var(--f13-${SEVERITY_ROLE[severity]})`,
        color: `var(--f13-on${SEVERITY_ROLE[severity]})`,
        borderRadius: 'var(--f13-radius)',
        padding: '2px 8px',
        gap: '5px',
      }}
    >
      <span aria-hidden="true">{SEVERITY_GLYPH[severity]}</span>
      {label}
    </span>
  );
}

/** Horizontal magnitude bar (sequential, one hue) with value at the tip. */
export function HBar({ label, value, max, format }: {
  label: string;
  value: number;
  max: number;
  format: (v: number) => string;
}) {
  const pct = max ? (value / max) * 100 : 0;
  return (
    <div className="grid items-center text-sm" style={{ gridTemplateColumns: '110px 1fr 64px', gap: 'calc(var(--f13-gap) / 2)' }}>
      <span style={{ color: 'var(--f13-textdim)' }}>{label}</span>
      <div className="h-full flex items-center">
        <div
          style={{
            width: `${pct}%`,
            minWidth: '2px',
            height: '16px',
            background: 'var(--f13-primary)',
            borderRadius: '0 4px 4px 0',
            transition: 'width var(--f13-dur)',
          }}
        />
      </div>
      <span className="text-right font-medium" style={{ fontVariantNumeric: 'tabular-nums' }}>{format(value)}</span>
    </div>
  );
}
