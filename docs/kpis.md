# Pull Brain — KPI ideation & prioritization

Working doc, 2026-07-24. Updated same day against the FIG.1 coordinated-facility
schematic: primary counts are **ballast assemblies (102)** and **densified bricks
(058)**; showcase stations are **006 recovery sorting** (robot photographs each
item) and **014 shredder w/ variable conveyors** (the brain's shred-vs-press call —
skipping the shredder is the electricity win, highlighted in both views). Products:
Densified brick (058), Char (056, ex-"Cole"), Ballast assembly (102, anchors the
solar canopy 074).

The facility dashboard is ordered by the worker's questions,
in the order they actually ask them on the floor:

1. **What needs me right now?** → exceptions
2. **Is the line healthy?** → throughput, equipment, confidence
3. **What's my next physical task?** → bins
4. **How are we doing today?** → intake, diversion

## Facility dashboard KPIs

### Tier 1 — always visible, glanceable (built)

| KPI | Why it's tier 1 | Source |
|---|---|---|
| Open exceptions (count, worst severity) | The exception queue *is* the worker's job list | derived |
| Throughput, items/hr (+ sparkline) | "Is the line moving" in one number; the sparkline shows a stall before the number does | detections |
| Equipment online x/y | A down picker halves throughput — must never be buried | IoT heartbeat |
| Bin fill % per stream | The most common physical task is a bin swap | IoT fill sensors |
| Sort confidence, rolling avg | Early warning that the *vision model* is degrading (dirty lens, lighting change, new litter type) — the failure mode unique to an AI-run facility | detections |

### Tier 2 — visible, second row (partially built)

- **Diversion rate** — share of items landing in a real material stream vs Unsorted.
  The single best "is the AI doing its job" number. (built, tier 1 slot for now)
- **Contamination rate per stream** — flagged contaminants ÷ items binned. Output
  feedstock quality; bad feedstock = bad bricks.
- **Time-to-full per bin** — computed, not sensed: fill% + fill rate → "Aluminum full
  in ~18 min". Turns meters into a work plan. **Highest-value compute upgrade.**
- **Processor batch progress** — Brick press / Cole kiln batch % complete.

### Tier 3 — shift review, not live (later)

- Picks/hr per robot; mean time to acknowledge/resolve an exception
- Confidence distribution trend (drift detection, see below)
- Energy per kg processed (if IoT exposes it)

## Exceptions — cool compute ideas, ranked

1. **Severity × age queue with ack** *(built)* — danger first, age timer, one-tap ack.
   Boring on purpose: the baseline must be instantly legible.
2. **Line map** — an SVG schematic of the physical line (pickers → conveyor → bins →
   processors) with exceptions pinned at their physical location, pulsing via
   `--f13-dur`. Workers think spatially; "jam at the glass chute" beats a list row.
   Best demo moment next to the actual robot. **Recommended next build.**
3. **Time-to-full forecast** — linear fit over recent fill readings per bin; exceptions
   *before* the bin is full ("swap in 18 min"), sorted by ETA. Cheap math, feels like magic.
4. **Confidence drift alarm** — rolling mean + threshold band on sort confidence
   (CUSUM if we're fancy). Catches camera fouling before the Unsorted bin floods.
5. **Floor pressure → theme axes** — compute a single "pressure" score
   (Σ severity × age × upstream-impact) and let it drive the F13 axes: the whole UI
   gets hotter/louder as the floor degrades, calmer as it clears. The contrast gate
   keeps it legible by construction. Ambient awareness, very on-brand for F13.
6. **Mix anomaly** — sudden category spike (glass surge after a park event) →
   heads-up to staging. Needs a few days of baseline data first.

## Impact view KPIs (stakeholder-facing)

- **Hero: kg pulled from the park today** + % diverted from landfill *(built)*
- **Relatable units** — bottles and cans, not kilograms *(built)*; people don't feel kg
- **What it became** — product units traced to input streams *(built)*
- **CO₂e avoided** — kg by category × standard emission factors (recycled aluminum is
  the crowd-pleaser: ~9 kg CO₂e saved per kg). Cheap to add, lands hard in a pitch.
- **Sankey flow** park → streams → process → products, once real batch traceability
  exists from the robotics side. The "chain of custody" picture.

## Hosting decision

**Cloudflare Pages.** Rationale: free unlimited static bandwidth for sharing with the
team; wrangler already in devDependencies and the F13 precedent is CF; and when the
robot API needs a CORS proxy, auth shim, or WebSocket relay for live IoT, Workers +
Durable Objects are on the same platform (`agents-sdk` even gives us a stateful relay
for free). Vercel offers nothing extra here since we're not on Next.js.
Deploy: `npm run deploy`.

## API contract (for the robotics side)

The UI consumes `PullBrainApi` (`src/data/types.ts`): a `snapshot()` and a
`subscribe()` stream of the same shape. Whatever transport the robot side prefers
(polling REST, SSE, WebSocket) adapts behind that interface — see `src/data/mock.ts`
for the reference implementation and event rates.

**RESOLVED 2026-07-25**: teammate shipped the "PTR Facility Photo Brain"
(https://garbage-in-garbage-out.lovable.app). `src/data/live.ts` polls
`/api/public/latest-{photo,decision,message}` (Bearer auth, CORS `*`) every 5 s
and overlays real data on the simulation. Their classification schema:
`wet_dry` / `size` / `composition` + `confidence`, `visible_items`, `rationale`,
`journey_steps` (e.g. `["shredder","biogenic_press","dryer","vacuum_packing"]`),
`needs_human_review`, `safety_flags`. Unwired extra:
`/api/public/photo-journey/{photoId}` for full audit JSON — candidate for a
photo-detail drill-in view.
