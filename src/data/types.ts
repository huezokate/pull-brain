/**
 * Pull Brain domain model — mirrors the coordinated facility schematic (FIG. 1).
 *
 * Stations are the numbered apparatus from the patent-style drawing. The two
 * showcase moments: station 006 (recovery sorting — the robot photographs each
 * item and the vision model classifies it) and station 014 (industrial shredder
 * with variable conveyors — the brain routes each residual batch to SHRED or
 * PRESS-ONLY; skipping the shredder is the electricity win we highlight).
 *
 * The real API replaces mock.ts behind the same PullBrainApi interface — UI
 * code never imports the mock directly.
 */

export type MaterialCategory =
  | 'pet'       // plastic bottles & film
  | 'aluminum'  // cans
  | 'glass'
  | 'paper'     // paper + cardboard
  | 'organic'   // biogenic stream (016)
  | 'unknown';  // low-confidence / liability residual

export const CATEGORY_LABEL: Record<MaterialCategory, string> = {
  pet: 'PET plastic',
  aluminum: 'Aluminum',
  glass: 'Glass',
  paper: 'Paper & card',
  organic: 'Organics',
  unknown: 'Residual',
};

// ---- facility stations (FIG. 1) ----

export type Branch = 'intake' | 'mineral' | 'biogenic' | 'output';

export interface Station {
  code: string;
  label: string;
  branch: Branch;
  /** Showcase stations get visual emphasis on the line map. */
  showcase?: boolean;
}

export const STATIONS: Station[] = [
  { code: '002', label: 'Incoming waste', branch: 'intake' },
  { code: '004', label: 'Receiving', branch: 'intake' },
  { code: '006', label: 'Recovery sorting', branch: 'intake', showcase: true },
  { code: '008', label: 'Recoverable output', branch: 'intake' },
  { code: '014', label: 'Shredder / variable conveyors', branch: 'intake', showcase: true },
  { code: '018', label: 'Screw press', branch: 'mineral' },
  { code: '020', label: 'Dryer / sanitation', branch: 'mineral' },
  { code: '022', label: 'Densification', branch: 'mineral' },
  { code: '058', label: 'Densified bricks', branch: 'mineral' },
  { code: '038', label: 'Thermal reactor', branch: 'biogenic' },
  { code: '050', label: 'Inspection', branch: 'biogenic' },
  { code: '052', label: 'Char-mineral mixer', branch: 'biogenic' },
  { code: '056', label: 'Stabilized carbon', branch: 'biogenic' },
  { code: '102', label: 'Ballast assembly', branch: 'output' },
];

// ---- products ----

/** 058 densified bricks · 056→char · 102 ballast assemblies (the headline count). */
export type ProductId = 'brick' | 'char' | 'ballast';

export interface Product {
  id: ProductId;
  label: string;
  unit: string;
  stationCode: string;
  from: string;
}

export const PRODUCTS: Product[] = [
  {
    id: 'brick', label: 'Densified brick', unit: 'bricks', stationCode: '058',
    from: 'residual fraction — screw press → dryer → densification',
  },
  {
    id: 'char', label: 'Char', unit: 'kg', stationCode: '056',
    from: 'biogenic stream — thermal conversion → char-mineral mix',
  },
  {
    id: 'ballast', label: 'Ballast assembly', unit: 'assemblies', stationCode: '102',
    from: 'densified bricks + stabilized carbon — anchors the solar canopy (074)',
  },
];

// ---- events ----

export interface Detection {
  id: string;
  ts: number;
  category: MaterialCategory;
  /** Vision model confidence 0–1, from the station 006 camera. */
  confidence: number;
  binId: string;
  robotId: string;
}

/**
 * Station 014 brain decision: does this residual batch need the shredder, or
 * is press-only enough? Press-only skips the shredder motor entirely.
 */
export interface RoutingDecision {
  id: string;
  ts: number;
  route: 'shred' | 'press';
  batchKg: number;
  /** kWh not spent because the shredder stayed off (0 for shred routes). */
  kwhSaved: number;
  note: string;
}

export type BinState = 'ok' | 'full' | 'jammed' | 'offline';

export interface Bin {
  id: string;
  category: MaterialCategory;
  fillPct: number; // 0–100
  state: BinState;
}

export interface Equipment {
  id: string;
  stationCode: string;
  label: string;
  online: boolean;
  /** Utilization / speed as a fraction of nominal, 0–1. */
  load: number;
}

export type ExceptionKind =
  | 'ewaste_human'
  | 'low_confidence'
  | 'bin_full'
  | 'jam'
  | 'contamination'
  | 'sensor_offline';

/**
 * 'critical' = human intervention required NOW (e-waste / battery on the belt —
 * the robots must not touch it and it's a fire risk). Renders as the flashing
 * primary alert; 'danger'/'warn' are the secondary queue.
 */
export type Severity = 'warn' | 'danger' | 'critical';

export interface FacilityException {
  id: string;
  ts: number;
  kind: ExceptionKind;
  severity: Severity;
  source: string;   // station / bin id
  message: string;
  acked: boolean;
}

export interface OutputBatch {
  id: string;
  ts: number;
  product: ProductId;
  units: number;
  massKg: number;
}

/** Live overlay from the PTR Facility Photo Brain (teammate's robotics API). */
export interface LiveOverlay {
  online: boolean;
  photo?: {
    id: string; captured_at: string; url: string; thumbnail_url?: string;
    width: number; height: number;
  };
  decision?: {
    id: string; photo_id: string; ai_status: string;
    wet_dry: string; size: string; composition: string; confidence: number;
    needs_human_review: boolean; safety_flags: string[];
    visible_items?: string[]; rationale?: string;
    journey_steps?: string[]; summary?: string; created_at: string;
  };
  message?: {
    id: string; batch_number: number; recipient_name?: string;
    summary: string; journey_steps?: string[]; warnings?: string[];
    needs_review?: boolean; created_at: string;
  };
}

export interface FacilitySnapshot {
  ts: number;
  detections: Detection[];         // newest first (station 006)
  routing: RoutingDecision[];      // newest first (station 014)
  /** Cumulative kWh saved today by press-only routing. */
  energySavedKwh: number;
  bins: Bin[];
  equipment: Equipment[];
  exceptions: FacilityException[]; // newest first, unacked + recent acked
  batches: OutputBatch[];
  /** Items sorted per 5-minute bucket, oldest → newest (12 buckets = 1h). */
  throughput: number[];
  /** Cumulative collected mass by category (kg), today. */
  collectedKg: Record<MaterialCategory, number>;
  /** Present when the real PTR API is reachable — components prefer it. */
  live?: LiveOverlay;
}

/** Commercial electricity rate used for the $-saved conversion (≈ PG&E commercial avg; tune per venue). */
export const KWH_RATE_USD = 0.3;

/** kg CO₂e avoided per kg diverted, vs virgin production / landfill (EPA WARM-ish; tune with real factors). */
export const CO2E_PER_KG: Record<MaterialCategory, number> = {
  aluminum: 9.1, pet: 1.5, glass: 0.3, paper: 0.9, organic: 0.4, unknown: 0,
};

/** Average passenger-car emissions, kg CO₂e per mile — for the "car off the road" equivalence. */
export const CAR_KG_PER_MILE = 0.4;

/** Life-scale equivalences for the shift note (rough, tune with real product specs). */
export const BRICKS_PER_SOLAR_PANEL = 1.25; // ballast bricks to anchor one panel
export const HOUSE_FOUNDATION_BRICKS = 1800; // pad for an average 2-bedroom house

export interface PullBrainApi {
  snapshot(): FacilitySnapshot;
  /** Begin live updates; returns unsubscribe. */
  subscribe(onChange: (snap: FacilitySnapshot) => void): () => void;
  ack(exceptionId: string): void;
  /** Demo hook: force a critical page (no-op if one is already open). */
  spawnCritical?(): void;
}
