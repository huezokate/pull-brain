import { useEffect, useMemo, useRef, useState } from 'react';
import {
  applyCommand,
  clampState,
  DEFAULT_STATE,
  resolveTheme,
  type ThemeState,
} from './lib/f13/index';
import { lerp } from './lib/f13/state';
import { liveApi } from './data/live';
import { mockApi } from './data/mock';
import type { FacilitySnapshot, PullBrainApi } from './data/types';
import { FacilityView } from './components/FacilityView';
import { ImpactView } from './components/ImpactView';
import { PagerView } from './components/PagerView';

// Live PTR overlay by default; ?feed=mock forces pure simulation (demo insurance).
const api: PullBrainApi =
  new URLSearchParams(window.location.search).get('feed') === 'mock' ? mockApi : liveApi;

const FACILITY_DEFAULT: ThemeState = {
  ...DEFAULT_STATE,
  hue: 150, // recycling green as the identity hue
  chroma: 0.45,
  density: 0.6,
  radius: 0.3,
};

type View = 'facility' | 'impact' | 'pager';

export default function App() {
  const [theme, setTheme] = useState<ThemeState>(FACILITY_DEFAULT);
  const [view, setView] = useState<View>(() => {
    const v = new URLSearchParams(window.location.search).get('view');
    return v === 'impact' || v === 'pager' ? v : 'facility';
  });
  const [snap, setSnap] = useState<FacilitySnapshot>(() => api.snapshot());
  const [lastMatch, setLastMatch] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  /**
   * Floor pressure → theme axes (the F13 flex). An open human-intervention
   * exception ramps pressure 0→1 over ~10 s; clearing it decays over ~3 s.
   * Pressure pulls the hue from the base green (150°) toward hot red (25°) —
   * the decay path passes back through orange naturally. The contrast gate
   * runs on every blend, so the UI gets hot but never illegible.
   */
  const [pressure, setPressure] = useState(0);
  const hasCritical = snap.exceptions.some((e) => !e.acked && e.severity === 'critical');
  useEffect(() => {
    const iv = setInterval(() => {
      setPressure((p) => {
        const next = hasCritical ? p + 0.1 / 10 : p - 0.1 / 3;
        return Math.min(1, Math.max(0, next));
      });
    }, 100);
    return () => clearInterval(iv);
  }, [hasCritical]);

  const effTheme = useMemo<ThemeState>(() => {
    if (pressure <= 0) return theme;
    return clampState({
      ...theme,
      hue: lerp(theme.hue, 25, pressure),
      chroma: lerp(theme.chroma, 0.9, pressure),
      range: lerp(theme.range, 0.9, pressure),
      motion: lerp(theme.motion, Math.max(theme.motion, 0.85), pressure),
    });
  }, [theme, pressure]);

  const resolved = useMemo(() => resolveTheme(effTheme), [effTheme]);

  useEffect(() => {
    const root = document.documentElement;
    for (const [k, v] of Object.entries(resolved.cssVars)) root.style.setProperty(k, v);
  }, [resolved]);

  useEffect(() => api.subscribe(setSnap), []);

  const onCommand = (raw: string) => {
    const text = raw.trim();
    if (!text) return;
    const { state, matched } = applyCommand(theme, text);
    setTheme(state);
    setLastMatch(matched.length ? matched.join(', ') : 'no match — try "night shift", "calm", "dense pro mode"');
    if (inputRef.current) inputRef.current.value = '';
  };

  const ack = (id: string) => {
    api.ack(id);
    setSnap(api.snapshot());
  };

  // Pager renders as a standalone device — no dashboard chrome. This is the
  // page a worker keeps open on their phone.
  if (view === 'pager') {
    return (
      <div className="min-h-screen flex justify-center items-start" style={{ padding: 'var(--f13-pad)' }}>
        <PagerView
          snap={snap}
          onAck={ack}
          onSpawn={() => {
            api.spawnCritical?.();
            setSnap(api.snapshot());
          }}
          onExit={() => {
            setView('facility');
            window.history.replaceState(null, '', window.location.pathname);
          }}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen" style={{ padding: 'var(--f13-pad)' }}>
      <div className="mx-auto flex flex-col" style={{ maxWidth: '1240px', gap: 'var(--f13-gap)' }}>
        <header className="flex flex-wrap items-center justify-between" style={{ gap: 'var(--f13-gap)' }}>
          <div className="flex items-baseline" style={{ gap: '10px' }}>
            <h1 className="text-xl font-bold tracking-tight">Pull Brain</h1>
            <span className="text-xs" style={{ color: 'var(--f13-textdim)' }}>
              park → robots → materials
            </span>
          </div>

          <nav
            className="flex"
            style={{
              background: 'var(--f13-surface)',
              borderRadius: 'var(--f13-radius)',
              border: '1px solid var(--f13-border)',
              padding: '3px',
              gap: '3px',
            }}
          >
            {(['facility', 'impact', 'pager'] as View[]).map((v) => (
              <button
                key={v}
                onClick={() => {
                  setView(v);
                  window.history.replaceState(null, '', v === 'facility' ? window.location.pathname : `?view=${v}`);
                }}
                className="text-sm font-medium cursor-pointer"
                style={{
                  padding: '5px 14px',
                  borderRadius: 'var(--f13-radius)',
                  background: view === v ? 'var(--f13-primary)' : 'transparent',
                  color: view === v ? 'var(--f13-onprimary)' : 'var(--f13-textdim)',
                  transition: 'background var(--f13-dur), color var(--f13-dur)',
                }}
              >
                {v === 'facility' ? 'Facility' : v === 'impact' ? 'Impact' : 'Pager'}
              </button>
            ))}
          </nav>

          {/* F13 signal input: the answer is visual, never a reply bubble. */}
          <div className="flex flex-col items-end" style={{ gap: '2px' }}>
            <input
              ref={inputRef}
              type="text"
              placeholder='theme signal — "night shift", "calm", "high alert"'
              onKeyDown={(e) => e.key === 'Enter' && onCommand(e.currentTarget.value)}
              className="text-sm outline-none"
              style={{
                background: 'var(--f13-surface)',
                border: '1px solid var(--f13-border)',
                borderRadius: 'var(--f13-radius)',
                color: 'var(--f13-text)',
                padding: '6px 12px',
                width: '300px',
                transition: 'border-color var(--f13-dur)',
              }}
            />
            {lastMatch && (
              <span className="text-xs" style={{ color: 'var(--f13-textdim)' }}>{lastMatch}</span>
            )}
          </div>
        </header>

        {view === 'facility'
          ? <FacilityView snap={snap} onAck={ack} motion={effTheme.motion} />
          : <ImpactView snap={snap} />}

        <footer className="text-xs" style={{ color: 'var(--f13-textdim)' }}>
          {snap.live?.online ? 'LIVE — PTR photo brain + sim' : 'mock feed'} · F13 engine, contrast gate always on ·{' '}
          {resolved.report.every((r) => r.pass) ? 'every pair AA' : 'GATE LEAK — check console'}
        </footer>
      </div>
    </div>
  );
}
