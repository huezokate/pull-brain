/**
 * Crew pager — deliberately OUTSIDE the F13 system: a 1980s belt pager /
 * Game Boy LCD. Four-shade monochrome, pixel fonts, hard square borders,
 * steps() blinking, scanlines.
 *
 * Alert-reactive like the big dashboard, but in 8-bit language: the whole
 * LCD swaps phosphor. Page live → RED (Virtual Boy). "On my way" → AMBER
 * (terminal phosphor). "Fixed" → back to GREEN (DMG). Color transitions are
 * quantized with steps() — CRTs don't crossfade. While the pager is open
 * and clear, a fresh demo page arrives every ~10 s.
 */

import { useEffect, useRef, useState } from 'react';
import type { FacilitySnapshot } from '../data/types';
import { shiftStats } from './ImpactView';

/* Three phosphors, same four-shade lightness ladder each. */
const PALETTES = {
  green: { case: '#071407', bg: '#0f380f', dim: '#306230', mid: '#8bac0f', bright: '#9bbc0f' },
  amber: { case: '#171204', bg: '#3a2c08', dim: '#75601e', mid: '#d8a520', bright: '#ffc93c' },
  red:   { case: '#180505', bg: '#3c0e08', dim: '#7a2f1d', mid: '#e0603a', bright: '#ff8a5f' },
} as const;

/* Quantized color shift — discrete steps, no smooth crossfade. */
const PHOSPHOR_TRANS = 'background-color 450ms steps(4), color 450ms steps(4), border-color 450ms steps(4), box-shadow 450ms steps(4)';

const PIXEL = "'Press Start 2P', monospace";
const TERM = "'VT323', monospace";

const timeAgo = (ts: number) => {
  const s = Math.max(1, Math.round((Date.now() - ts) / 1000));
  if (s < 60) return `${s}S AGO`;
  const m = Math.round(s / 60);
  return m < 60 ? `${m}M AGO` : `${Math.round(m / 60)}H AGO`;
};

const KIND_LABEL: Record<string, string> = {
  ewaste_human: 'E-WASTE ON BELT',
  low_confidence: 'LOW CONFIDENCE',
  bin_full: 'BIN FULL',
  jam: 'JAM',
  contamination: 'CONTAMINATION',
  sensor_offline: 'SENSOR OFFLINE',
};

const DITHER = `░░▒▒▓▓██▓▓▒▒░░▒▒▓▓
▒▓▓██▓▓▒░░▒▓▓██▓▒░
░▒▓█ E-WASTE? █▓▒░
▒▓▓██▓▓▒░░▒▓▓██▓▒░
░░▒▒▓▓██▓▓▒▒░░▒▒▓▓`;

export function PagerView({ snap, onAck, onExit, onSpawn }: {
  snap: FacilitySnapshot;
  onAck: (id: string) => void;
  onExit: () => void;
  onSpawn?: () => void;
}) {
  const open = snap.exceptions.filter((e) => !e.acked);
  const critical = open.filter((e) => e.severity === 'critical');
  const secondary = open.filter((e) => e.severity !== 'critical');
  const page = critical[0];
  const [responding, setResponding] = useState<string | null>(null);
  const s = shiftStats(snap);

  const phase: keyof typeof PALETTES = page
    ? (responding === page.id ? 'amber' : 'red')
    : 'green';
  const lcd = PALETTES[phase];

  // Buzz when a new priority-1 page lands (real vibration on phones).
  const lastBuzzed = useRef<string | null>(null);
  useEffect(() => {
    if (page && page.id !== lastBuzzed.current) {
      lastBuzzed.current = page.id;
      navigator.vibrate?.([180, 80, 180, 80, 320]);
    }
  }, [page]);

  // Demo loop: while the pager is open and clear, a new page every ~10 s.
  useEffect(() => {
    if (page || !onSpawn) return;
    const t = setTimeout(onSpawn, 10_000);
    return () => clearTimeout(t);
  }, [page, onSpawn]);

  const btn = (primary: boolean): React.CSSProperties => ({
    flex: 1,
    fontFamily: TERM,
    fontSize: '22px',
    textTransform: 'uppercase',
    cursor: 'pointer',
    padding: '8px',
    background: primary ? lcd.bright : lcd.bg,
    color: primary ? lcd.bg : lcd.bright,
    border: `3px solid ${lcd.bright}`,
    borderRadius: 0,
    boxShadow: `3px 3px 0 ${lcd.dim}`,
    transition: PHOSPHOR_TRANS,
  });

  return (
    <div
      className="flex flex-col w-full"
      style={{
        maxWidth: '420px',
        background: lcd.case,
        border: `4px solid ${lcd.dim}`,
        borderRadius: 0,
        padding: '12px',
        gap: '10px',
        fontFamily: TERM,
        color: lcd.mid,
        transition: PHOSPHOR_TRANS,
      }}
    >
      {/* Device header — casing, not screen */}
      <header className="flex items-center justify-between">
        <span style={{ fontFamily: PIXEL, fontSize: '10px', color: lcd.mid, transition: PHOSPHOR_TRANS }}>PULL BRAIN PAGER</span>
        <span className="flex items-center" style={{ gap: '10px', fontSize: '18px' }}>
          <span aria-hidden="true" style={{ color: lcd.mid }}>▂▄▆█</span>
          <button onClick={onExit} className="cursor-pointer" style={{ fontFamily: TERM, fontSize: '18px', color: lcd.dim, textDecoration: 'underline' }}>
            DASH&gt;
          </button>
        </span>
      </header>

      {/* The screen */}
      <div
        className="lcd-screen flex flex-col"
        style={{
          background: lcd.bg,
          border: `4px solid ${lcd.dim}`,
          padding: '12px',
          gap: '12px',
          fontSize: '20px',
          lineHeight: 1.25,
          transition: PHOSPHOR_TRANS,
        }}
      >
        {page ? (
          <div className="flex flex-col" style={{ gap: '8px' }}>
            <div className={phase === 'red' ? 'pager-blink' : undefined} style={{ fontFamily: PIXEL, fontSize: '11px', color: lcd.bright }}>
              {phase === 'amber' ? '>>> RESPONDING >>>' : '!!! PRIORITY 1 !!!'}
            </div>
            {/* Inverted block — the 8-bit alarm */}
            <div style={{ background: lcd.bright, color: lcd.bg, padding: '8px 10px', transition: PHOSPHOR_TRANS }}>
              <div style={{ fontFamily: PIXEL, fontSize: '14px', lineHeight: 1.5 }}>{KIND_LABEL[page.kind] ?? page.kind}</div>
              <div style={{ fontSize: '20px' }}>STATION {page.source} · {timeAgo(page.ts)}</div>
              <div style={{ fontSize: '20px' }}>
                {phase === 'amber' ? 'CREW EN ROUTE. HOLD.' : 'ROBOTS HOLDING. HUMAN NEEDED.'}
              </div>
            </div>

            {/* What the robot saw — dithered snapshot */}
            <pre
              aria-label="item snapshot placeholder — robot camera crop"
              style={{
                margin: 0,
                fontFamily: TERM,
                fontSize: '20px',
                lineHeight: 1.05,
                textAlign: 'center',
                color: lcd.mid,
                border: `3px dashed ${lcd.dim}`,
                padding: '8px 4px',
                overflow: 'hidden',
                transition: PHOSPHOR_TRANS,
              }}
            >{DITHER}</pre>
            <div style={{ fontSize: '18px', color: lcd.dim }}>CAM CROP PLACEHOLDER — LIVE SNAPSHOT FROM PICKER</div>

            <div style={{ fontSize: '20px' }}>{page.message.toUpperCase()}</div>

            <div className="flex" style={{ gap: '10px' }}>
              <button onClick={() => setResponding(page.id)} style={btn(false)}>
                {responding === page.id ? '> EN ROUTE_' : 'ON MY WAY'}
              </button>
              <button onClick={() => { onAck(page.id); setResponding(null); }} style={btn(true)}>
                FIXED. CLEAR
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center text-center" style={{ gap: '4px', padding: '8px 0' }}>
            <span style={{ fontFamily: PIXEL, fontSize: '11px', color: lcd.bright }}>[ ALL CLEAR ]</span>
            <span style={{ fontSize: '20px', color: lcd.dim }}>NO PAGES. LINE RUNS ITSELF.</span>
          </div>
        )}

        <div aria-hidden="true" style={{ color: lcd.dim, fontFamily: TERM, fontSize: '18px', lineHeight: 1, overflow: 'hidden', whiteSpace: 'nowrap' }}>
          ════════════════════════════════
        </div>

        {/* Secondary pages */}
        <div className="flex flex-col" style={{ gap: '6px' }}>
          <span style={{ fontFamily: PIXEL, fontSize: '10px', color: lcd.dim }}>SECONDARY — WHEN FREE</span>
          {secondary.length === 0 && <span style={{ fontSize: '18px', color: lcd.dim }}>— NONE —</span>}
          {secondary.map((e) => (
            <div key={e.id} style={{ fontSize: '19px' }}>
              <span style={{ color: lcd.bright }}>[{KIND_LABEL[e.kind] ?? e.kind}]</span>{' '}
              <span style={{ color: lcd.dim }}>{timeAgo(e.ts)}</span>
              <div style={{ color: lcd.mid, fontSize: '18px' }}>{e.message.toUpperCase()}</div>
            </div>
          ))}
        </div>

        <div aria-hidden="true" style={{ color: lcd.dim, fontFamily: TERM, fontSize: '18px', lineHeight: 1, overflow: 'hidden', whiteSpace: 'nowrap' }}>
          ════════════════════════════════
        </div>

        {/* End of shift */}
        <div className="flex flex-col" style={{ gap: '6px' }}>
          <span style={{ fontFamily: PIXEL, fontSize: '10px', color: lcd.bright }}>★ END OF SHIFT ★</span>
          <div style={{ fontSize: '20px' }}>
            YOU PULLED <b style={{ color: lcd.bright }}>{s.totalKg.toFixed(0)} KG</b> FROM THE PARK.
            <br />» {s.bottles.toLocaleString()} BOTTLES · {s.cans.toLocaleString()} CANS
            <br />» MADE <b style={{ color: lcd.bright }}>{s.bricks} BRICKS</b> + <b style={{ color: lcd.bright }}>{s.assemblies} SOLAR MOUNTS</b>
            <br />» = BALLAST FOR <b style={{ color: lcd.bright }}>{s.solarPanels} SOLAR PANELS</b>
            <br />» SAVED <b style={{ color: lcd.bright }}>{s.kwh} KWH</b> (${s.usd.toFixed(2)})
            <br />» CO2 DODGED: <b style={{ color: lcd.bright }}>{s.co2e.toFixed(0)} KG</b> ≈ CAR OFF ROAD {s.carMiles.toLocaleString()} MI
          </div>
          <div style={{ fontSize: '20px', color: lcd.bright }}>WORLD: MEASURABLY BETTER. GG.</div>
          <div className="pager-blink" style={{ fontSize: '20px', color: lcd.dim }}>PRESS ANY BUTTON_</div>
        </div>
      </div>

      {/* Casing footer */}
      <div className="flex items-center justify-between" style={{ fontSize: '16px', color: lcd.dim }}>
        <span style={{ fontFamily: PIXEL, fontSize: '8px' }}>MODEL PB-8BIT</span>
        <span>BAT ████░</span>
      </div>
    </div>
  );
}
