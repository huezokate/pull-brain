/**
 * Impact view — deliberately NOT a dashboard. It reads as the end-of-shift
 * note to the crew: second person, warm, numbers embedded in sentences.
 * The contrast with the facility view is the point — stats for running the
 * line, a story for the humans who ran it. Data cards ride below for
 * stakeholders who want the breakdown.
 */

import {
  BRICKS_PER_SOLAR_PANEL,
  CAR_KG_PER_MILE,
  CATEGORY_LABEL,
  CO2E_PER_KG,
  HOUSE_FOUNDATION_BRICKS,
  KWH_RATE_USD,
  PRODUCTS,
  type FacilitySnapshot,
  type MaterialCategory,
} from '../data/types';
import { HBar, SectionCard } from './ui';

export function shiftStats(snap: FacilitySnapshot) {
  const totalKg = Object.values(snap.collectedKg).reduce((a, b) => a + b, 0);
  const divertedKg = totalKg - snap.collectedKg.unknown;
  const divertedPct = totalKg ? Math.round((divertedKg / totalKg) * 100) : 0;
  const co2e = Object.entries(snap.collectedKg).reduce(
    (a, [cat, kg]) => a + kg * CO2E_PER_KG[cat as MaterialCategory], 0,
  );
  const count = (p: string) =>
    snap.batches.filter((b) => b.product === p).reduce((a, b) => a + b.units, 0);
  return {
    totalKg,
    divertedPct,
    items: snap.throughput.reduce((a, b) => a + b, 0),
    bottles: Math.round(snap.collectedKg.pet / 0.025),
    cans: Math.round(snap.collectedKg.aluminum / 0.015),
    kwh: snap.energySavedKwh,
    usd: snap.energySavedKwh * KWH_RATE_USD,
    pressShare: snap.routing.length
      ? Math.round((snap.routing.filter((r) => r.route === 'press').length / snap.routing.length) * 100)
      : 0,
    co2e,
    carMiles: Math.round(co2e / CAR_KG_PER_MILE),
    bricks: count('brick'),
    assemblies: count('ballast'),
    solarPanels: Math.floor(count('brick') / BRICKS_PER_SOLAR_PANEL),
    houseWeeks: Math.max(1, Math.round(HOUSE_FOUNDATION_BRICKS / Math.max(count('brick'), 1) / 7)),
  };
}

const Strong = ({ children }: { children: React.ReactNode }) => (
  <strong className="font-semibold" style={{ color: 'var(--f13-text)' }}>{children}</strong>
);

function MilestoneChip({ value, label }: { value: string; label: string }) {
  return (
    <div
      className="flex flex-col items-center text-center"
      style={{
        background: 'var(--f13-raised)',
        border: '1px solid var(--f13-border)',
        borderRadius: 'var(--f13-radius)',
        padding: 'calc(var(--f13-pad) / 2)',
        gap: '2px',
        minWidth: '120px',
        flex: 1,
      }}
    >
      <span className="text-xl font-semibold" style={{ color: 'var(--f13-primary)', fontVariantNumeric: 'tabular-nums' }}>
        {value}
      </span>
      <span className="text-xs" style={{ color: 'var(--f13-textdim)' }}>{label}</span>
    </div>
  );
}

export function ImpactView({ snap }: { snap: FacilitySnapshot }) {
  const s = shiftStats(snap);

  const byProduct = PRODUCTS.map((p) => {
    const rows = snap.batches.filter((b) => b.product === p.id);
    return {
      ...p,
      units: rows.reduce((a, b) => a + b.units, 0),
      massKg: rows.reduce((a, b) => a + b.massKg, 0),
    };
  }).sort((a, b) => (a.id === 'ballast' ? -1 : b.id === 'ballast' ? 1 : 0));

  return (
    <div className="flex flex-col" style={{ gap: 'var(--f13-gap)' }}>
      {/* The shift note — a message, not a dashboard */}
      <SectionCard title="End of shift — a note for the crew">
        <div
          className="flex flex-col text-base leading-relaxed"
          style={{ color: 'var(--f13-textdim)', maxWidth: '68ch', gap: 'calc(var(--f13-gap) / 1.2)' }}
        >
          <p>
            Hey crew — shift's in the books, and the park is lighter by <Strong>{s.totalKg.toFixed(0)} kg</Strong> tonight.
            You and the pickers photographed <Strong>{s.items.toLocaleString()} items</Strong> in the last hour alone —
            roughly <Strong>{s.bottles.toLocaleString()} bottles</Strong> and <Strong>{s.cans.toLocaleString()} cans</Strong> that
            would still be in the grass right now. <Strong>{s.divertedPct}%</Strong> of everything landed in a real
            material stream instead of landfill.
          </p>
          <p>
            The brain called press-only on <Strong>{s.pressShare}%</Strong> of residual batches, so the shredder
            mostly stayed off. That kept <Strong>{s.kwh} kWh</Strong> in the grid — about <Strong>${s.usd.toFixed(2)}</Strong> —
            recycling that spends less energy doing the recycling.
          </p>
          <p>
            And here's the part you can point at on the way out: <Strong>{s.bricks} bricks</Strong> and{' '}
            <Strong>{s.assemblies} ballast assemblies</Strong> left the line today. Those assemblies anchor the solar
            canopy — litter this morning, solar infrastructure by dinner. All told you kept about{' '}
            <Strong>{s.co2e.toFixed(0)} kg of CO₂e</Strong> out of the sky, like taking a car off the road
            for <Strong>{s.carMiles.toLocaleString()} miles</Strong>. See you tomorrow.
          </p>
        </div>
        {/* The life-scale line — the one a human can hold in their hands */}
        <div
          className="flex flex-col"
          style={{
            borderLeft: '4px solid var(--f13-accent)',
            paddingLeft: 'var(--f13-pad)',
            gap: '4px',
            maxWidth: '68ch',
          }}
        >
          <span className="text-lg font-semibold leading-snug">
            In the past 8 hours: {s.totalKg.toFixed(0)} kg of park waste became {s.bricks} bricks —
            enough ballast to hold <span style={{ color: 'var(--f13-primary)' }}>{s.solarPanels} solar panels</span>.
          </span>
          <span className="text-sm leading-relaxed" style={{ color: 'var(--f13-textdim)' }}>
            Keep this pace and the line pours the foundation of an average 2-bedroom house
            about every {s.houseWeeks} weeks — out of what people dropped in the grass.
          </span>
        </div>

        <div className="flex flex-wrap" style={{ gap: 'calc(var(--f13-gap) / 2)' }}>
          <MilestoneChip value={`${s.totalKg.toFixed(0)} kg`} label="pulled from the park" />
          <MilestoneChip value={`${s.kwh} kWh`} label="kept in the grid" />
          <MilestoneChip value={`${s.co2e.toFixed(0)} kg`} label="CO₂e avoided" />
          <MilestoneChip value={String(s.bricks)} label="bricks made" />
          <MilestoneChip value={String(s.assemblies)} label="assemblies — solar-ready" />
        </div>
      </SectionCard>

      <div className="grid lg:grid-cols-2" style={{ gap: 'var(--f13-gap)' }}>
        <SectionCard title="What came in">
          <div className="flex flex-col" style={{ gap: 'calc(var(--f13-gap) / 2)' }}>
            {Object.entries(snap.collectedKg)
              .sort(([, a], [, b]) => b - a)
              .map(([cat, kg]) => (
                <HBar
                  key={cat}
                  label={CATEGORY_LABEL[cat as keyof typeof CATEGORY_LABEL]}
                  value={kg}
                  max={Math.max(...Object.values(snap.collectedKg))}
                  format={(v) => `${v.toFixed(1)} kg`}
                />
              ))}
          </div>
        </SectionCard>

        <SectionCard title="What it became">
          <ul className="flex flex-col" style={{ gap: 'var(--f13-gap)' }}>
            {byProduct.map((p) => (
              <li
                key={p.id}
                className="flex items-center justify-between"
                style={{
                  background: 'var(--f13-raised)',
                  border: p.id === 'ballast' ? '2px solid var(--f13-accent)' : undefined,
                  borderRadius: 'var(--f13-radius)',
                  padding: 'var(--f13-pad)',
                  gap: 'var(--f13-gap)',
                }}
              >
                <div className="flex flex-col" style={{ gap: '4px' }}>
                  <span className="text-lg font-semibold">
                    <span className="text-xs font-mono" style={{ color: 'var(--f13-textdim)' }}>{p.stationCode} </span>
                    {p.label}
                  </span>
                  <span className="text-xs leading-snug" style={{ color: 'var(--f13-textdim)', maxWidth: '34ch' }}>
                    {p.from}
                  </span>
                </div>
                <div className="flex flex-col items-end" style={{ gap: '2px' }}>
                  <span className="text-2xl font-semibold" style={{ color: 'var(--f13-primary)' }}>
                    {p.units}
                  </span>
                  <span className="text-xs whitespace-nowrap" style={{ color: 'var(--f13-textdim)' }}>
                    {p.unit}{p.id !== 'char' ? ` · ${p.massKg} kg` : ''}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </SectionCard>
      </div>
    </div>
  );
}
