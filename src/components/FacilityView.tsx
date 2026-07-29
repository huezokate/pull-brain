/**
 * Facility ops dashboard — what a floor worker needs at a glance:
 * is the line healthy, where is it stuck, what needs a human next.
 * Primary counts lead: ballast assemblies + bricks out, energy saved by
 * the station-014 shred/press decision.
 */

import { useMemo, useRef } from 'react';
import { CATEGORY_LABEL, KWH_RATE_USD, type FacilitySnapshot, type Severity } from '../data/types';
import { LineMap, PrimaryFlow } from './LineMap';
import { Meter, SectionCard, StatTile, StatusBadge } from './ui';

const timeAgo = (ts: number) => {
  const s = Math.max(1, Math.round((Date.now() - ts) / 1000));
  if (s < 60) return `${s}s ago`;
  const m = Math.round(s / 60);
  return m < 60 ? `${m}m ago` : `${Math.round(m / 60)}h ago`;
};

/**
 * The brain narrating its own decisions — one running line under the feeds.
 * Lines are templated from real events (an LLM can take this seat later,
 * same contract). Marquee speed follows the motion axis; motion 0 shows a
 * static line instead of a crawl, so "still" stays still.
 */
function BrainTicker({ snap, motion }: { snap: FacilitySnapshot; motion: number }) {
  const lines = useMemo(() => {
    const out: string[] = [];
    const critical = snap.exceptions.find((e) => !e.acked && e.severity === 'critical');
    if (critical) out.push('E-WASTE ON BELT — crew paged, robots holding position');
    if (snap.live?.message) {
      const m = snap.live.message;
      out.push(`LIVE batch ${m.batch_number}${m.recipient_name ? ` → ${m.recipient_name}` : ''}: ${m.summary}`);
    }
    for (const r of snap.routing.slice(0, 3)) {
      out.push(`batch ${r.batchKg} kg: ${r.note}${r.kwhSaved ? ` — +${r.kwhSaved} kWh` : ''}`);
    }
    const lowConf = snap.detections.slice(0, 12).find((d) => d.confidence < 0.6);
    if (lowConf) {
      out.push(`${lowConf.robotId === 'rob-1' ? 'picker A' : 'picker B'} confidence ${Math.round(lowConf.confidence * 100)}% — routed to residual, watching lens`);
    }
    const last10 = snap.detections.slice(0, 10);
    const tally = new Map<string, number>();
    for (const d of last10) tally.set(d.category, (tally.get(d.category) ?? 0) + 1);
    const [topCat, topN] = [...tally.entries()].sort((a, b) => b[1] - a[1])[0] ?? ['', 0];
    if (topN >= 4 && topCat !== 'unknown') {
      out.push(`${CATEGORY_LABEL[topCat as keyof typeof CATEGORY_LABEL].toLowerCase()} trending up — event in the park?`);
    }
    const bricks = snap.batches.filter((b) => b.product === 'brick').reduce((a, b) => a + b.units, 0);
    const asm = snap.batches.filter((b) => b.product === 'ballast').reduce((a, b) => a + b.units, 0);
    if (bricks) out.push(`brick #${bricks} off the line — densifier steady`);
    if (asm) out.push(`ballast assembly #${asm} complete — solar-ready`);
    if (!critical) out.push('all lanes nominal — shredder off more than on today');
    return out;
  }, [snap]);

  const text = lines.join('   ···   ') + '   ···   ';
  const durS = Math.max(14, Math.round(text.length * 0.35 * (1.3 - motion)));

  return (
    <div className="flex items-center" style={{ gap: '10px' }}>
      <span className="text-xs font-mono font-bold" style={{ color: 'var(--f13-accent)', flexShrink: 0 }}>
        BRAIN&gt;
      </span>
      <div className="overflow-hidden" style={{ flex: 1 }}>
        {motion === 0 ? (
          <span className="text-sm whitespace-nowrap" style={{ color: 'var(--f13-textdim)' }}>{lines[0]}</span>
        ) : (
          <div
            className="whitespace-nowrap"
            style={{ display: 'inline-block', animation: `ticker-scroll ${durS}s linear infinite` }}
          >
            <span className="text-sm" style={{ color: 'var(--f13-textdim)' }}>{text}</span>
            <span className="text-sm" aria-hidden="true" style={{ color: 'var(--f13-textdim)' }}>{text}</span>
          </div>
        )}
      </div>
    </div>
  );
}

export function FacilityView({ snap, onAck, motion }: {
  snap: FacilitySnapshot;
  onAck: (id: string) => void;
  motion: number;
}) {
  const lastHour = snap.throughput.reduce((a, b) => a + b, 0);
  const open = snap.exceptions.filter((e) => !e.acked);
  const critical = open.filter((e) => e.severity === 'critical');
  const secondary = open.filter((e) => e.severity !== 'critical');
  const exceptionsRef = useRef<HTMLDivElement>(null);
  const count = (p: string) =>
    snap.batches.filter((b) => b.product === p).reduce((a, b) => a + b.units, 0);
  const pressShare = snap.routing.length
    ? Math.round((snap.routing.filter((r) => r.route === 'press').length / snap.routing.length) * 100)
    : 0;

  return (
    <div className="flex flex-col" style={{ gap: 'var(--f13-gap)' }}>
      {/* PRIMARY alert — human intervention. Everything else is secondary. */}
      {critical.map((e) => (
        <div
          key={e.id}
          role="alert"
          className="alert-flash flex flex-wrap items-center justify-between"
          style={{
            background: 'var(--f13-danger)',
            color: 'var(--f13-ondanger)',
            borderRadius: 'var(--f13-radius)',
            padding: 'var(--f13-pad)',
            gap: 'var(--f13-gap)',
          }}
        >
          <div className="flex items-center" style={{ gap: 'var(--f13-gap)' }}>
            <span aria-hidden="true" className="text-3xl leading-none">◉</span>
            <div className="flex flex-col" style={{ gap: '2px' }}>
              <span className="text-sm font-bold uppercase tracking-widest">
                Human intervention — station {e.source}
              </span>
              <span className="text-sm leading-snug" style={{ maxWidth: '72ch' }}>{e.message}</span>
            </div>
          </div>
          <div className="flex items-center" style={{ gap: 'var(--f13-gap)' }}>
            <span className="text-xs font-medium" style={{ fontVariantNumeric: 'tabular-nums' }}>{timeAgo(e.ts)}</span>
            <button
              onClick={() => onAck(e.id)}
              className="text-sm font-bold cursor-pointer whitespace-nowrap"
              style={{
                background: 'var(--f13-ondanger)',
                color: 'var(--f13-danger)',
                borderRadius: 'var(--f13-radius)',
                padding: '8px 16px',
              }}
            >
              Removed — clear alert
            </button>
          </div>
        </div>
      ))}

      {/* KPI row — energy & money first, then production, throughput, exceptions */}
      <div className="grid grid-cols-2 lg:grid-cols-5" style={{ gap: 'var(--f13-gap)' }}>
        <StatTile
          label="Electricity saved"
          value={`${snap.energySavedKwh} kWh`}
          delta={`≈ $${(snap.energySavedKwh * KWH_RATE_USD).toFixed(2)} saved · shredder skipped on ${pressShare}%`}
          deltaGood={pressShare > 40}
        />
        <StatTile label="Bricks made" value={String(count('brick'))} delta="densified bricks today" deltaGood flip />
        <StatTile label="Assemblies made" value={String(count('ballast'))} delta="ballast — the headline count" deltaGood flip />
        <StatTile label="Throughput, last hour" value={String(lastHour)} delta="items photographed & sorted" trend={snap.throughput} />
        <StatTile
          label="Open exceptions — tap to view"
          value={String(critical.length)}
          delta={`${critical.length ? 'human intervention needed' : 'no human intervention'} · ${secondary.length} secondary`}
          deltaGood={critical.length === 0}
          onClick={() => exceptionsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
        />
      </div>

      {/* Event highlights: 002 live feed → 006 conveyor frame → 014 decision */}
      <SectionCard title="Live feeds — stations 002 · 006 · 014">
        <PrimaryFlow snap={snap} />
        <BrainTicker snap={snap} motion={motion} />
      </SectionCard>

      {/* The line, FIG.1 flattened — loads as statuses */}
      <SectionCard title="Line — coordinated facility (FIG. 1)">
        <LineMap snap={snap} />
      </SectionCard>

      <div className="grid lg:grid-cols-3" style={{ gap: 'var(--f13-gap)' }}>
        {/* Exceptions — the worker's queue, severity first, ack to clear */}
        <div ref={exceptionsRef} style={{ scrollMarginTop: 'var(--f13-pad)' }}>
        <SectionCard title="Exceptions">
          <ul className="flex flex-col" style={{ gap: 'calc(var(--f13-gap) / 2)' }}>
            {open.length === 0 && (
              <li className="text-sm" style={{ color: 'var(--f13-textdim)' }}>
                Clean board — nothing needs a human right now.
              </li>
            )}
            {[...open]
              .sort((a, b) => {
                const w = { critical: 0, danger: 1, warn: 2 } as const;
                return w[a.severity] === w[b.severity] ? b.ts - a.ts : w[a.severity] - w[b.severity];
              })
              .map((e) => (
                <li
                  key={e.id}
                  className="flex flex-col"
                  style={{
                    background: 'var(--f13-raised)',
                    border: e.severity === 'critical' ? '2px solid var(--f13-danger)' : undefined,
                    borderRadius: 'var(--f13-radius)',
                    padding: 'calc(var(--f13-pad) / 2)',
                    gap: '6px',
                  }}
                >
                  <div className="flex items-center justify-between" style={{ gap: 'var(--f13-gap)' }}>
                    <StatusBadge
                      severity={e.severity}
                      label={e.severity === 'critical' ? 'human intervention' : e.kind.replace('_', ' ')}
                    />
                    <span className="text-xs" style={{ color: 'var(--f13-textdim)' }}>{timeAgo(e.ts)}</span>
                  </div>
                  <p className="text-sm leading-snug">{e.message}</p>
                  <button
                    onClick={() => onAck(e.id)}
                    className="self-end text-xs font-semibold cursor-pointer"
                    style={{
                      background: 'var(--f13-primary)',
                      color: 'var(--f13-onprimary)',
                      borderRadius: 'var(--f13-radius)',
                      padding: '4px 10px',
                      transition: 'background var(--f13-dur)',
                    }}
                  >
                    Acknowledge
                  </button>
                </li>
              ))}
          </ul>
        </SectionCard>
        </div>

        {/* Station 014 — the brain's shred-vs-press call, and what it saves */}
        <SectionCard title="Station 014 — routing decisions">
          <div className="flex flex-col" style={{ gap: '4px' }}>
            <div className="flex items-center justify-between text-sm">
              <span>Press-only share</span>
              <span style={{ color: 'var(--f13-textdim)', fontVariantNumeric: 'tabular-nums' }}>{pressShare}%</span>
            </div>
            <Meter pct={pressShare} severity="good" />
            <span className="text-xs" style={{ color: 'var(--f13-textdim)' }}>
              every press-only batch keeps the shredder motor off — {snap.energySavedKwh} kWh saved today
            </span>
          </div>
          <ul className="flex flex-col text-sm" style={{ gap: 'calc(var(--f13-gap) / 2.5)' }}>
            {snap.routing.slice(0, 5).map((r) => (
              <li key={r.id} className="flex flex-col" style={{ gap: '2px' }}>
                <div className="flex items-center justify-between" style={{ gap: 'var(--f13-gap)' }}>
                  <span className="flex items-center" style={{ gap: '8px' }}>
                    {r.route === 'press'
                      ? <StatusBadge severity="good" label="press-only" />
                      : <span className="text-xs font-semibold uppercase" style={{ color: 'var(--f13-textdim)' }}>full shred</span>}
                    <span style={{ fontVariantNumeric: 'tabular-nums' }}>{r.batchKg} kg</span>
                  </span>
                  <span className="text-xs" style={{ color: 'var(--f13-textdim)', fontVariantNumeric: 'tabular-nums' }}>
                    {r.kwhSaved ? `+${r.kwhSaved} kWh` : '—'} · {timeAgo(r.ts)}
                  </span>
                </div>
                <span className="text-xs" style={{ color: 'var(--f13-textdim)' }}>{r.note}</span>
              </li>
            ))}
          </ul>
        </SectionCard>

        {/* Station 006 — proof the robot is seeing and deciding */}
        <SectionCard title="Station 006 — live capture feed">
          <ul className="flex flex-col text-sm" style={{ gap: '2px' }}>
            {snap.detections.slice(0, 9).map((d) => (
              <li
                key={d.id}
                className="grid items-center"
                style={{ gridTemplateColumns: '1fr auto auto', gap: 'var(--f13-gap)', padding: '3px 0' }}
              >
                <span>
                  {CATEGORY_LABEL[d.category]}
                  <span className="text-xs" style={{ color: 'var(--f13-textdim)' }}>
                    {' '}· {d.robotId === 'rob-1' ? 'Picker A' : d.robotId === 'rob-2' ? 'Picker B' : 'PTR cam'}
                  </span>
                </span>
                <span
                  className="text-xs font-medium"
                  style={{
                    color: d.confidence < 0.6 ? 'var(--f13-warn)' : 'var(--f13-textdim)',
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {Math.round(d.confidence * 100)}%
                </span>
                <span className="text-xs" style={{ color: 'var(--f13-textdim)' }}>{timeAgo(d.ts)}</span>
              </li>
            ))}
          </ul>
        </SectionCard>
      </div>

      {/* Bins + equipment */}
      <div className="grid lg:grid-cols-2" style={{ gap: 'var(--f13-gap)' }}>
        <SectionCard title="Bins">
          <ul className="flex flex-col" style={{ gap: 'calc(var(--f13-gap) / 1.5)' }}>
            {snap.bins.map((b) => {
              const sev: Severity | 'good' =
                b.state === 'jammed' || b.state === 'offline' || b.fillPct >= 90
                  ? 'danger'
                  : b.fillPct >= 70 ? 'warn' : 'good';
              return (
                <li key={b.id} className="flex flex-col" style={{ gap: '4px' }}>
                  <div className="flex items-center justify-between text-sm">
                    <span>{CATEGORY_LABEL[b.category]}</span>
                    <span className="flex items-center" style={{ gap: '8px' }}>
                      {b.state !== 'ok' && <StatusBadge severity="danger" label={b.state} />}
                      <span style={{ color: 'var(--f13-textdim)', fontVariantNumeric: 'tabular-nums' }}>
                        {Math.round(b.fillPct)}%
                      </span>
                    </span>
                  </div>
                  <Meter pct={b.fillPct} severity={sev} />
                </li>
              );
            })}
          </ul>
        </SectionCard>

        <SectionCard title="Equipment">
          <ul className="grid grid-cols-2 sm:grid-cols-4" style={{ gap: 'calc(var(--f13-gap) / 1.5)' }}>
            {snap.equipment.map((e) => (
              <li key={e.id} className="flex flex-col text-sm" style={{ gap: '4px' }}>
                <div className="flex items-center justify-between" style={{ gap: '6px' }}>
                  <span className="leading-tight">
                    <span className="text-xs font-mono" style={{ color: 'var(--f13-textdim)' }}>{e.stationCode} </span>
                    {e.label}
                  </span>
                  <StatusBadge severity={e.online ? 'good' : 'danger'} label={e.online ? 'up' : 'down'} />
                </div>
                <Meter pct={e.load * 100} severity={e.online ? 'good' : 'danger'} />
                <span className="text-xs" style={{ color: 'var(--f13-textdim)' }}>{Math.round(e.load * 100)}% load</span>
              </li>
            ))}
          </ul>
        </SectionCard>
      </div>
    </div>
  );
}
