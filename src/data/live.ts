/**
 * Live adapter — polls the PTR Facility Photo Brain (teammate's robotics API,
 * https://garbage-in-garbage-out.lovable.app/api) every 5 s and overlays real
 * data on the mock simulation: the actual robot photo at 006, the real
 * classification as a detection + routing decision, the staff routing message
 * for the brain ticker, and needs_human_review flags as critical exceptions.
 *
 * The mock stays the base world (bins, equipment, throughput, production) so
 * the demo survives the venue Wi-Fi; if polling fails, live.online flips and
 * components fall back to placeholders. Force mock-only with ?feed=mock.
 *
 * The key is a scoped read-only dashboard key the PTR console mints for
 * exactly this purpose — fine to ship in a hackathon bundle.
 */

import { mockApi } from './mock';
import type {
  Detection,
  FacilityException,
  FacilitySnapshot,
  LiveOverlay,
  MaterialCategory,
  PullBrainApi,
  RoutingDecision,
} from './types';

const BASE = 'https://garbage-in-garbage-out.lovable.app';
const KEY = 'ptr_live_ee7d0a3e82704ba8ded9404642c0a493d47910b8ad59f938a1172ab9682b2e38';
const HEADERS = { Authorization: `Bearer ${KEY}` };

const COMPOSITION_TO_CATEGORY: Record<string, MaterialCategory> = {
  biogenic: 'organic',
  plastic: 'pet',
  paper: 'paper',
  cardboard: 'paper',
  metal: 'aluminum',
  glass: 'glass',
};

let overlay: LiveOverlay | undefined;
const ackedLive = new Set<string>();

async function get(ep: string) {
  const res = await fetch(`${BASE}/api/public/${ep}`, { headers: HEADERS });
  return res.json();
}

async function poll() {
  try {
    const [msg, dec, photo] = await Promise.all([
      get('latest-message'),
      get('latest-decision'),
      get('latest-photo'),
    ]);
    overlay = {
      online: true,
      message: msg.status === 'ok' ? msg.message : undefined,
      decision: dec.status === 'ok' ? dec.decision : undefined,
      photo: photo.status === 'ok' ? photo.photo : undefined,
    };
  } catch {
    if (overlay) overlay = { ...overlay, online: false };
  }
}

function merge(base: FacilitySnapshot): FacilitySnapshot {
  if (!overlay) return base;
  const snap: FacilitySnapshot = { ...base, live: overlay };
  const d = overlay.decision;
  if (!d) return snap;

  const ts = Date.parse(d.created_at) || Date.now();
  const category = COMPOSITION_TO_CATEGORY[d.composition?.toLowerCase()] ?? 'unknown';

  const det: Detection = {
    id: `live-det-${d.photo_id}`,
    ts,
    category,
    confidence: d.confidence ?? 0.5,
    binId: `bin-${category}`,
    robotId: 'ptr-cam',
  };
  snap.detections = [det, ...base.detections];

  const shred = d.journey_steps?.includes('shredder') ?? false;
  const rt: RoutingDecision = {
    id: `live-rt-${d.id}`,
    ts,
    route: shred ? 'shred' : 'press',
    batchKg: 12,
    kwhSaved: shred ? 0 : 0.54,
    note: d.summary ?? d.rationale ?? 'live classification',
  };
  snap.routing = [rt, ...base.routing];

  const excId = `live-exc-${d.photo_id}`;
  if ((d.needs_human_review || d.safety_flags?.length > 0) && !ackedLive.has(excId)) {
    const exc: FacilityException = {
      id: excId,
      ts,
      kind: 'ewaste_human',
      severity: 'critical',
      source: '006',
      message: `PTR flagged for review: ${d.rationale ?? d.summary ?? 'see item photo'}`,
      acked: false,
    };
    snap.exceptions = [exc, ...base.exceptions];
  }
  return snap;
}

export const liveApi: PullBrainApi = {
  snapshot: () => merge(mockApi.snapshot()),
  subscribe(onChange) {
    const unMock = mockApi.subscribe((s) => onChange(merge(s)));
    void poll().then(() => onChange(merge(mockApi.snapshot())));
    const iv = setInterval(async () => {
      await poll();
      onChange(merge(mockApi.snapshot()));
    }, 5000);
    return () => {
      unMock();
      clearInterval(iv);
    };
  },
  ack(id) {
    if (id.startsWith('live-')) ackedLive.add(id);
    else mockApi.ack(id);
  },
  spawnCritical: mockApi.spawnCritical,
};
