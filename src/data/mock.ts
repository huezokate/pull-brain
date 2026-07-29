/**
 * Mock feed — a live-feeling simulation of the facility. Deterministic seed so
 * demos are reproducible. Swap for the real API by implementing PullBrainApi
 * against the robotics endpoints and changing one import in App.tsx.
 */

import {
  CATEGORY_LABEL,
  type Bin,
  type Detection,
  type Equipment,
  type FacilityException,
  type FacilitySnapshot,
  type MaterialCategory,
  type OutputBatch,
  type PullBrainApi,
  type RoutingDecision,
} from './types';

const CATEGORIES: MaterialCategory[] = ['pet', 'aluminum', 'glass', 'paper', 'organic', 'unknown'];
// Rough pick-mix of a park cleanup: lots of bottles and cans.
const WEIGHTS = [0.3, 0.22, 0.1, 0.16, 0.16, 0.06];
const ITEM_KG: Record<MaterialCategory, number> = {
  pet: 0.025, aluminum: 0.015, glass: 0.22, paper: 0.04, organic: 0.12, unknown: 0.06,
};

/** Shredder draw avoided per press-only kg (industrial shredders ≈ 45 kWh/t). */
const SHREDDER_KWH_PER_KG = 0.045;

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rand = mulberry32(1313);
let idCounter = 0;
const uid = (p: string) => `${p}-${(++idCounter).toString(36)}`;

function pickCategory(): MaterialCategory {
  let r = rand();
  for (let i = 0; i < CATEGORIES.length; i++) {
    r -= WEIGHTS[i];
    if (r <= 0) return CATEGORIES[i];
  }
  return 'unknown';
}

const bins: Bin[] = CATEGORIES.map((c, i) => ({
  id: `bin-${c}`,
  category: c,
  fillPct: 18 + Math.round(rand() * 55) + (i === 1 ? 20 : 0),
  state: 'ok',
}));

const equipment: Equipment[] = [
  { id: 'sort-line', stationCode: '006', label: 'Recovery sorting', online: true, load: 0.82 },
  { id: 'shredder', stationCode: '014', label: 'Shredder + conveyors', online: true, load: 0.38 },
  { id: 'screw-press', stationCode: '018', label: 'Screw press', online: true, load: 0.71 },
  { id: 'dryer', stationCode: '020', label: 'Dryer / sanitation', online: true, load: 0.66 },
  { id: 'densifier', stationCode: '022', label: 'Densification', online: true, load: 0.6 },
  { id: 'reactor', stationCode: '038', label: 'Thermal reactor', online: true, load: 0.52 },
  { id: 'mixer', stationCode: '052', label: 'Char-mineral mixer', online: true, load: 0.45 },
  { id: 'assembly', stationCode: '102', label: 'Ballast assembly', online: true, load: 0.5 },
];

function makeDetection(ts: number): Detection {
  const category = pickCategory();
  const confidence =
    category === 'unknown' ? 0.35 + rand() * 0.25 : 0.72 + rand() * 0.27;
  return {
    id: uid('det'),
    ts,
    category,
    confidence: Math.round(confidence * 100) / 100,
    binId: `bin-${category}`,
    robotId: rand() > 0.5 ? 'rob-1' : 'rob-2',
  };
}

const ROUTE_NOTES = {
  press: [
    'soft fraction, no rigid contaminants — press-only',
    'pre-crushed profile, density target reachable — press-only',
    'film + fiber mix, shredder unnecessary — press-only',
  ],
  shred: [
    'rigid mixed fraction — full shred',
    'oversize items detected — full shred',
    'density target needs size reduction — full shred',
  ],
};

function makeRouting(ts: number): RoutingDecision {
  const press = rand() < 0.58;
  const batchKg = Math.round((8 + rand() * 14) * 10) / 10;
  const notes = ROUTE_NOTES[press ? 'press' : 'shred'];
  return {
    id: uid('rt'),
    ts,
    route: press ? 'press' : 'shred',
    batchKg,
    kwhSaved: press ? Math.round(batchKg * SHREDDER_KWH_PER_KG * 100) / 100 : 0,
    note: notes[Math.floor(rand() * notes.length)],
  };
}

const EXCEPTION_TEXT: Record<string, (src: string) => string> = {
  ewaste_human: (s) => `E-waste spotted by ${s} — battery/electronics on the belt. Robots hold position; human removal required (fire risk).`,
  low_confidence: (s) => `Classification below 60% on ${s} — item routed to Residual`,
  bin_full: (s) => `${s} above 90% — schedule swap`,
  jam: (s) => `Jam detected on ${s} — line paused upstream`,
  contamination: (s) => `Contaminant flagged in ${s} (non-conforming material)`,
  sensor_offline: (s) => `Fill sensor on ${s} not reporting`,
};

// ---- state ----

const now = Date.now();
const detections: Detection[] = Array.from({ length: 40 }, (_, i) =>
  makeDetection(now - (40 - i) * 1800),
).reverse();

const routing: RoutingDecision[] = Array.from({ length: 14 }, (_, i) =>
  makeRouting(now - (14 - i) * 3.2 * 60_000),
).reverse();

let energySavedKwh = routing.reduce((a, r) => a + r.kwhSaved, 0) + 9.6; // earlier shifts today

// Demo choreography: the board opens calm and green — the first e-waste
// alert arrives ~13 s in (tick 8), so the pressure ramp happens on stage.
const exceptions: FacilityException[] = [
  {
    id: uid('exc'), ts: now - 4 * 60_000, kind: 'bin_full', severity: 'warn',
    source: 'bin-aluminum', message: EXCEPTION_TEXT.bin_full('Aluminum bin'), acked: false,
  },
  {
    id: uid('exc'), ts: now - 11 * 60_000, kind: 'contamination', severity: 'warn',
    source: 'bin-paper', message: EXCEPTION_TEXT.contamination('Paper & card bin'), acked: false,
  },
];

const batches: OutputBatch[] = [
  { id: uid('bat'), ts: now - 95 * 60_000, product: 'brick', units: 14, massKg: 32 },
  { id: uid('bat'), ts: now - 60 * 60_000, product: 'char', units: 18, massKg: 18 },
  { id: uid('bat'), ts: now - 42 * 60_000, product: 'brick', units: 11, massKg: 26 },
  { id: uid('bat'), ts: now - 30 * 60_000, product: 'ballast', units: 2, massKg: 58 },
  { id: uid('bat'), ts: now - 12 * 60_000, product: 'char', units: 9, massKg: 9 },
  { id: uid('bat'), ts: now - 6 * 60_000, product: 'ballast', units: 1, massKg: 29 },
];

const throughput = [42, 47, 51, 44, 56, 61, 58, 63, 55, 60, 66, 62];

const collectedKg: Record<MaterialCategory, number> = {
  pet: 38.2, aluminum: 12.4, glass: 61.0, paper: 24.6, organic: 55.3, unknown: 9.8,
};

function snapshot(): FacilitySnapshot {
  return {
    ts: Date.now(),
    detections: [...detections],
    routing: [...routing],
    energySavedKwh: Math.round(energySavedKwh * 10) / 10,
    bins: bins.map((b) => ({ ...b })),
    equipment: equipment.map((e) => ({ ...e })),
    exceptions: [...exceptions].sort((a, b) => b.ts - a.ts),
    batches: [...batches],
    throughput: [...throughput],
    collectedKg: { ...collectedKg },
  };
}

let tickCount = 0;

function tick() {
  const ts = Date.now();
  tickCount++;
  const det = makeDetection(ts);
  detections.unshift(det);
  if (detections.length > 60) detections.pop();

  const bin = bins.find((b) => b.id === det.binId);
  if (bin && bin.state === 'ok') bin.fillPct = Math.min(100, bin.fillPct + rand() * 1.4);
  collectedKg[det.category] += ITEM_KG[det.category];
  throughput[throughput.length - 1] += 1;

  // A routing decision at station 014 roughly every 8 items.
  if (tickCount % 8 === 0) {
    const rt = makeRouting(ts);
    routing.unshift(rt);
    energySavedKwh += rt.kwhSaved;
    if (routing.length > 20) routing.pop();
  }

  // Production lands often enough that the split-flap counters visibly flip
  // during a demo — that beat is worth more than realism.
  if (tickCount % 22 === 0) {
    batches.push({ id: uid('bat'), ts, product: 'brick', units: 1 + Math.floor(rand() * 2), massKg: 2.3 });
  }
  if (tickCount % 45 === 0) {
    batches.push({ id: uid('bat'), ts, product: 'ballast', units: 1, massKg: 29 });
  }

  // Rare e-waste sighting — the primary human-intervention alert. Only one
  // open at a time; the demo needs it visible, not stacked.
  if (
    (tickCount === 8 || tickCount % 70 === 0) &&
    !exceptions.some((e) => e.kind === 'ewaste_human' && !e.acked)
  ) {
    exceptions.unshift({
      id: uid('exc'), ts, kind: 'ewaste_human', severity: 'critical',
      source: '006',
      message: EXCEPTION_TEXT.ewaste_human(rand() > 0.5 ? 'Picker A at station 006' : 'Picker B at station 006'),
      acked: false,
    });
  }

  // Occasional trouble, so the exception lane has something to show.
  const roll = rand();
  if (det.confidence < 0.6) {
    exceptions.unshift({
      id: uid('exc'), ts, kind: 'low_confidence', severity: 'warn',
      source: det.robotId, message: EXCEPTION_TEXT.low_confidence(det.robotId === 'rob-1' ? 'Picker A' : 'Picker B'),
      acked: false,
    });
  } else if (roll > 0.985) {
    const target = bins[Math.floor(rand() * bins.length)];
    target.state = 'jammed';
    exceptions.unshift({
      id: uid('exc'), ts, kind: 'jam', severity: 'danger',
      source: target.id, message: EXCEPTION_TEXT.jam(`${CATEGORY_LABEL[target.category]} chute`), acked: false,
    });
  }
  for (const b of bins) {
    if (b.fillPct >= 92 && b.state === 'ok') {
      b.state = 'full';
      exceptions.unshift({
        id: uid('exc'), ts, kind: 'bin_full', severity: 'danger',
        source: b.id, message: EXCEPTION_TEXT.bin_full(`${CATEGORY_LABEL[b.category]} bin`), acked: false,
      });
    }
  }
  if (exceptions.length > 20) exceptions.length = 20;
}

export const mockApi: PullBrainApi = {
  snapshot,
  spawnCritical() {
    if (exceptions.some((e) => e.kind === 'ewaste_human' && !e.acked)) return;
    exceptions.unshift({
      id: uid('exc'), ts: Date.now(), kind: 'ewaste_human', severity: 'critical',
      source: '006',
      message: EXCEPTION_TEXT.ewaste_human(rand() > 0.5 ? 'Picker A at station 006' : 'Picker B at station 006'),
      acked: false,
    });
  },
  subscribe(onChange) {
    const iv = setInterval(() => {
      tick();
      onChange(snapshot());
    }, 1600);
    return () => clearInterval(iv);
  },
  ack(id) {
    const e = exceptions.find((x) => x.id === id);
    if (e) {
      e.acked = true;
      // Acking a jam/full clears the bin back to service in the sim.
      const bin = bins.find((b) => b.id === e.source);
      if (bin) {
        bin.state = 'ok';
        if (e.kind === 'bin_full') bin.fillPct = 8;
      }
    }
  },
};
