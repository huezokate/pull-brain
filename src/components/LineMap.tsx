/**
 * Line — coordinated facility (FIG.1), two layers:
 *
 * 1. PRIMARY FLOW — the event highlights: 002 delivery live feed, 006 conveyor
 *    frame every 5 s, 014 shred/press decision with residual photo. Big cards,
 *    accent borders, media placeholders ready for the real feeds.
 * 2. FACILITY DIAGRAM — the rest of the stations as compact tiles in flow
 *    order; the load % (or output count) IS the status, so it leads big.
 *
 * At 006 the line forks: recyclables exit to 008 (resale — not our story);
 * the residual route feeds 014, and both press-only and shredded batches
 * converge into densified bricks (058).
 */

import { CATEGORY_LABEL, STATIONS, type FacilitySnapshot } from '../data/types';
import { Meter, StatusBadge } from './ui';

function MediaSlot({ kind, title, caption, src }: {
  kind: 'video' | 'photo';
  title: string;
  caption?: string;
  /** Real feed URL (video for now). Absent → dashed placeholder, which stays the offline fallback. */
  src?: string;
}) {
  if (src) {
    const chip: React.CSSProperties = {
      position: 'absolute',
      background: 'color-mix(in oklch, var(--f13-bg) 78%, transparent)',
      borderRadius: 'calc(var(--f13-radius) / 2)',
      padding: '2px 8px',
    };
    return (
      <div
        style={{
          position: 'relative',
          width: '100%',
          aspectRatio: '16 / 9',
          borderRadius: 'calc(var(--f13-radius) / 1.5)',
          overflow: 'hidden',
          background: 'var(--f13-bg)',
        }}
      >
        {kind === 'video' ? (
          <video
            src={src}
            autoPlay
            muted
            loop
            playsInline
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
        ) : (
          <img
            src={src}
            alt={title}
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
        )}
        <span
          className="flex items-center text-xs font-semibold"
          style={{ ...chip, top: '6px', left: '6px', color: 'var(--f13-accent)', gap: '5px' }}
        >
          <span aria-hidden="true">{kind === 'video' ? '▶' : '▣'}</span>
          {kind === 'video' ? 'LIVE' : 'FRAME'}
        </span>
        {caption && (
          <span
            className="text-xs"
            style={{ ...chip, bottom: '6px', left: '6px', color: 'var(--f13-textdim)', fontVariantNumeric: 'tabular-nums' }}
          >
            {caption}
          </span>
        )}
      </div>
    );
  }
  return (
    <div
      className="flex flex-col items-center justify-center text-center"
      style={{
        background: 'var(--f13-bg)',
        border: '1px dashed var(--f13-border)',
        borderRadius: 'calc(var(--f13-radius) / 1.5)',
        aspectRatio: '16 / 9',
        width: '100%',
        gap: '3px',
        padding: '6px',
      }}
    >
      <span className="flex items-center text-xs font-semibold" style={{ color: 'var(--f13-accent)', gap: '5px' }}>
        <span aria-hidden="true">{kind === 'video' ? '▶' : '▣'}</span>
        {kind === 'video' ? 'LIVE' : 'FRAME'}
      </span>
      <span className="text-xs leading-tight" style={{ color: 'var(--f13-textdim)' }}>{title}</span>
      {caption && (
        <span className="text-xs leading-tight" style={{ color: 'var(--f13-textdim)', fontVariantNumeric: 'tabular-nums' }}>
          {caption}
        </span>
      )}
    </div>
  );
}

function BigCard({ code, sub, children }: { code: string; sub?: string; children: React.ReactNode }) {
  const st = STATIONS.find((s) => s.code === code);
  if (!st) return null;
  return (
    <div
      className="flex flex-col flex-1"
      style={{
        background: 'var(--f13-raised)',
        border: '2px solid var(--f13-accent)',
        borderRadius: 'var(--f13-radius)',
        padding: 'calc(var(--f13-pad) / 1.6)',
        gap: '6px',
        minWidth: '220px',
      }}
    >
      <div className="flex items-baseline justify-between" style={{ gap: '8px' }}>
        <span className="text-sm font-semibold leading-tight">
          <span className="font-mono" style={{ color: 'var(--f13-accent)' }}>{code} </span>
          {st.label}
        </span>
        {sub && (
          <span className="text-xs whitespace-nowrap" style={{ color: 'var(--f13-textdim)', fontVariantNumeric: 'tabular-nums' }}>
            {sub}
          </span>
        )}
      </div>
      {children}
    </div>
  );
}

const FlowArrow = () => (
  <span aria-hidden="true" className="self-center text-xl font-bold" style={{ color: 'var(--f13-accent)', flexShrink: 0 }}>→</span>
);

/** Compact diagram tile: name on top, then the number (the status), then the bar. */
function LoadTile({ name, value, unit, pct, highlight }: {
  name: string;
  value: string;
  unit?: string;
  pct?: number;
  highlight?: boolean;
}) {
  return (
    <div
      className="flex flex-col"
      style={{
        background: 'var(--f13-raised)',
        border: highlight ? '2px solid var(--f13-accent)' : '1px solid var(--f13-border)',
        borderRadius: 'var(--f13-radius)',
        padding: 'calc(var(--f13-pad) / 2.2)',
        gap: '4px',
      }}
    >
      <span className="text-xs font-semibold leading-tight" style={{ color: 'var(--f13-textdim)' }}>{name}</span>
      <span className="flex items-baseline" style={{ gap: '4px' }}>
        <span className="text-2xl font-semibold leading-none" style={{ fontVariantNumeric: 'tabular-nums' }}>{value}</span>
        {unit && <span className="text-xs" style={{ color: 'var(--f13-textdim)' }}>{unit}</span>}
      </span>
      {pct !== undefined && <Meter pct={pct} severity={pct >= 95 ? 'warn' : 'good'} />}
    </div>
  );
}

/** The three event highlights — 002 live feed, 006 conveyor frame, 014 decision.
 *  Rendered as its own section above the line diagram. */
export function PrimaryFlow({ snap }: { snap: FacilitySnapshot }) {
  const itemsHr = snap.throughput.reduce((a, b) => a + b, 0);
  const last = snap.detections[0];
  const lastRoute = snap.routing[0];
  const pressShare = snap.routing.length
    ? Math.round((snap.routing.filter((r) => r.route === 'press').length / snap.routing.length) * 100)
    : 0;
  const load = (code: string) => {
    const eq = snap.equipment.find((e) => e.stationCode === code);
    return eq ? Math.round(eq.load * 100) : undefined;
  };

  return (
    <div className="flex flex-wrap items-stretch" style={{ gap: 'calc(var(--f13-gap) / 1.5)' }}>
      <BigCard code="002" sub="park pickup arriving">
        <MediaSlot kind="video" src="/feed-002.mp4" title="delivery bay feed" caption="delivery bay" />
      </BigCard>
      <FlowArrow />
      <BigCard code="006" sub={`${itemsHr} photos/hr`}>
        <MediaSlot
          kind="photo"
          src={snap.live?.photo?.url}
          title="conveyor frame · every 5 s"
          caption={
            snap.live?.decision
              ? `${snap.live.decision.visible_items?.[0] ?? snap.live.decision.composition} · ${Math.round((snap.live.decision.confidence ?? 0) * 100)}%`
              : last ? `last: ${CATEGORY_LABEL[last.category]} · ${Math.round(last.confidence * 100)}%` : undefined
          }
        />
        <span className="text-xs leading-tight" style={{ color: 'var(--f13-textdim)' }}>
          recyclables → 008 resale · residual continues →
        </span>
      </BigCard>
      <FlowArrow />
      <BigCard code="014" sub={`${load('014') ?? '—'}% load`}>
        <MediaSlot
          kind="video"
          src="/feed-014.mp4"
          title="shredder line feed"
          caption={lastRoute ? `brain: ${lastRoute.route === 'press' ? 'press-only' : 'full shred'}` : undefined}
        />
        <div className="flex items-center justify-between" style={{ gap: '6px' }}>
          <StatusBadge severity="good" label={`press ${pressShare}%`} />
          <span className="text-xs font-semibold uppercase" style={{ color: 'var(--f13-textdim)' }}>
            shred {100 - pressShare}%
          </span>
        </div>
        <span className="text-xs leading-tight" style={{ color: 'var(--f13-textdim)' }}>
          both routes → densified bricks (058)
        </span>
      </BigCard>
    </div>
  );
}

/** The facility diagram: two tight rows — residual line ending in bricks,
 *  biogenic line ending in ballast assemblies. Name, %, bar per tile. */
export function LineMap({ snap }: { snap: FacilitySnapshot }) {
  const count = (p: string) =>
    snap.batches.filter((b) => b.product === p).reduce((a, b) => a + b.units, 0);
  const load = (code: string) => {
    const eq = snap.equipment.find((e) => e.stationCode === code);
    return eq ? Math.round(eq.load * 100) : undefined;
  };
  const pctTile = (code: string, name: string) => (
    <LoadTile name={name} value={`${load(code) ?? '—'}`} unit="%" pct={load(code)} />
  );

  return (
    <div className="flex flex-col" style={{ gap: 'calc(var(--f13-gap) / 1.5)' }}>
      <div className="grid grid-cols-2 lg:grid-cols-4" style={{ gap: 'calc(var(--f13-gap) / 1.5)' }}>
        {pctTile('018', 'Screw press')}
        {pctTile('020', 'Dryer / sanitation')}
        {pctTile('022', 'Densification')}
        <LoadTile name="Densified bricks" value={String(count('brick'))} unit="today" highlight />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-3" style={{ gap: 'calc(var(--f13-gap) / 1.5)' }}>
        {pctTile('038', 'Thermal reactor')}
        {pctTile('052', 'Char-mineral mixer')}
        <LoadTile
          name="Ballast assembly — anchors the solar canopy"
          value={String(count('ballast'))}
          unit="assemblies"
          pct={load('102')}
          highlight
        />
      </div>
    </div>
  );
}
