/**
 * Sanity harness: run a battery of commands and readiness scores through the
 * engine and assert every gated pair passes its WCAG floor in every state.
 * Run: npx tsx scripts/f13-sanity.ts
 */

import {
  applyCommand,
  applyReadiness,
  DEFAULT_STATE,
  resolveTheme,
  type ThemeState,
} from '../src/lib/f13/index';

const COMMANDS = [
  "i'm overwhelmed",
  'make it girly-pop',
  'cyberpunk neon please',
  'light mode, airy, mint',
  'dense pro mode, gold',
  'monochrome and still',
  'ocean but energized',
  'reset',
];

let failures = 0;

function check(label: string, state: ThemeState) {
  const { report, hex } = resolveTheme(state);
  const worst = report.reduce((a, b) => (a.ratio / a.required < b.ratio / b.required ? a : b));
  const allPass = report.every((r) => r.pass);
  const adjusted = report.filter((r) => r.adjusted).length;
  if (!allPass) failures++;
  console.log(
    `${allPass ? 'PASS' : 'FAIL'}  ${label.padEnd(28)} worst ${worst.label}: ${worst.ratio.toFixed(2)}:1 (need ${worst.required}) | gate moved ${adjusted} | bg ${hex.bg} primary ${hex.primary}`,
  );
}

check('default', DEFAULT_STATE);

let state = DEFAULT_STATE;
for (const cmd of COMMANDS) {
  const result = applyCommand(state, cmd);
  state = result.state;
  check(`"${cmd}" [${result.matched.join(',') || 'no match'}]`, state);
}

for (const score of [5, 30, 55, 85, 100]) {
  check(`readiness ${score}`, applyReadiness(DEFAULT_STATE, score));
}

// Fuzz the whole axis space — the gate must hold everywhere.
let fuzzFails = 0;
for (let i = 0; i < 500; i++) {
  const s: ThemeState = {
    hue: (i * 37) % 360,
    chroma: (i % 11) / 10,
    mode: i % 2 ? 'dark' : 'light',
    range: ((i * 3) % 11) / 10,
    density: 0.5,
    radius: 0.5,
    motion: 0.5,
  };
  const { report } = resolveTheme(s);
  if (!report.every((r) => r.pass)) {
    fuzzFails++;
    if (fuzzFails < 4) console.log('FUZZ FAIL', s, report.filter((r) => !r.pass));
  }
}
console.log(`\nfuzz: ${500 - fuzzFails}/500 states fully AA-compliant`);

if (failures + fuzzFails > 0) {
  console.error(`\n${failures + fuzzFails} failures — the gate leaked.`);
  process.exit(1);
}
console.log('all green — contrast is law.');
