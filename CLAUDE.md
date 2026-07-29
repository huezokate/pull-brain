# CLAUDE.md

## Project

**Pull Brain** — hackathon build (2026-07-24/25). A robotic recycling facility on
the FIG.1 patent-style schematic: robots photograph waste (006 recovery sorting),
the brain classifies and routes it — including the signature **shred vs press-only**
call at 014 that saves electricity — and the line turns park litter into
**densified bricks (058) → char (056) → ballast assemblies (102)** that anchor a
solar canopy (074).

**Live: https://pull-brain.pages.dev** (Cloudflare Pages, `npm run deploy`)
**Figma** (all views, capture-synced): https://www.figma.com/design/SPYNtuyCFBVm27xNkxX8Na/Pull-Brain
**Teammate's robotics API** ("PTR Facility Photo Brain"): https://garbage-in-garbage-out.lovable.app

## Views (URL-addressable)

- `/` — **Facility ops dashboard**: KPI row (electricity+$ saved, split-flap
  brick/assembly counters, throughput, clickable exceptions), live feeds row
  (002 delivery video · 006 real robot photo · 014 shredder video) with the
  **BRAIN> ticker** narrating decisions, line diagram (name/%/bar tiles),
  exception stack, routing panel, capture feed, bins, equipment.
- `/?view=impact` — **End-of-shift note**: second-person letter to the crew +
  life-scale callout ("X kg became Y bricks — ballast for Z solar panels") +
  milestone chips + data cards.
- `/?view=pager` — **8-bit crew pager** (phone demo): Game Boy LCD, pixel fonts,
  phosphor swaps red→amber→green as you respond, vibrates on new pages,
  demo page every ~10 s while open.
- `/?feed=mock` — forces pure simulation (demo insurance if the PTR API is down).

## Alert choreography (the demo)

Critical exception (e-waste / PTR `needs_human_review`) → flashing banner + the
whole theme ramps hot over 10 s (pressure engine in App.tsx: hue 150→25 through
orange, gate-enforced) → ack ("Removed") → 3 s exhale back to green. The pager
mirrors it in phosphor. First mock alert fires ~13 s after load (tick 8).

## Stack

- Vite + React 19 + TS 5 + Tailwind v4 (NOT Astro — Astro 6 dev-server bug)
- `src/lib/f13/` — F13 engine copied from `../f13`, extended with gated status
  roles (good/warn/danger). **All F13 rules apply**: components consume `--f13-*`
  vars only; new color roles go in resolve.ts + gate.ts PAIRS; run
  `npm run sanity` after any engine change and keep it green.
  Exception: `PagerView` is deliberately outside F13 (8-bit hardware fiction).
- `npm run dev` · `npm run build` · `npm run deploy` · `npm run sanity`
- `node scripts/screenshot.mjs` (needs `npx vite preview --port 4180`) — visual
  smoke of all three views; `scripts/hot-shot.mjs` / `pager-shot.mjs` capture the
  alert choreography states.

## Data layer

- `src/data/types.ts` — domain model, `PullBrainApi` contract, tunable constants
  (`KWH_RATE_USD`, `CO2E_PER_KG`, `BRICKS_PER_SOLAR_PANEL`, `HOUSE_FOUNDATION_BRICKS`).
- `src/data/mock.ts` — deterministic simulation (base world: bins, equipment,
  throughput, production cadence tuned for demo beats).
- `src/data/live.ts` — **default api**: polls PTR every 5 s
  (`/api/public/latest-{photo,decision,message}`, Bearer key in-file — read-only
  dashboard key, public by their design) and overlays real data on the mock:
  photo → 006 slot, decision → detection + routing (journey contains "shredder"
  → shred, else press), message → ticker, `needs_human_review`/`safety_flags` →
  critical exception. Also available: `/api/public/photo-journey/{photoId}` (unwired).

## Media

`MediaSlot` (`LineMap.tsx`): `src` + kind video → muted autoplay loop; kind photo
→ img; no src → dashed placeholder (offline fallback). `public/feed-002.mp4` and
`public/feed-014.mp4` are AI-generated CCTV loops; 006 uses the live PTR photo.

## Figma sync loop

Rebuild → deploy → re-inject capture script into `dist/index.html` → new
`generate_figma_design` capture ID → open localhost:4180 with the hash URL →
poll → swap old frame via `use_figma` (rename, position, delete stale). Video
content doesn't serialize — don't re-capture for video-only changes.

## Docs

`docs/kpis.md` — KPI prioritization, exception-display ideation, hosting
rationale, API strategy.

---

The RDSPI workflow definition is in docs/knowledge/rdspi-workflow.md and is injected into agent context by Lisa automatically.
