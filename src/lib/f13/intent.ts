/**
 * Intent mapper — natural language in, axis moves out.
 *
 * The chat box is a signal input, not the feature (Thesis 6). Whatever the
 * user asks for, the only thing a command can ever do is move the seven axes;
 * the contrast gate then runs regardless. Personalization is unbounded in
 * direction, bounded in legibility.
 *
 * v1 is deterministic keyword rules so the demo is inspectable end-to-end.
 * Swapping this file for an LLM call changes nothing downstream — the model
 * would emit the same Partial<ThemeState>, and the gate still has the last word.
 */

import { clampState, DEFAULT_STATE, type ThemeState } from './state';

interface Rule {
  name: string;
  match: RegExp;
  apply: (s: ThemeState) => Partial<ThemeState>;
}

const RULES: Rule[] = [
  {
    // Facility incident mode: hot hue, loud, maximum elevation — get eyes up.
    name: 'high-alert',
    match: /alert|alarm|emergency|incident|all hands/,
    apply: () => ({ hue: 25, chroma: 0.85, range: 0.9, motion: 0.7, density: 0.6 }),
  },
  {
    // Overnight crew: dark, dense, hushed motion — long-stare comfortable.
    name: 'night-shift',
    match: /night shift|overnight|graveyard/,
    apply: () => ({ mode: 'dark', density: 0.7, chroma: 0.3, motion: 0.2, range: 0.5 }),
  },
  {
    // Overwhelmed → warm beige light mode, hushed and easy to read.
    name: 'calm',
    match: /overwhelm|stress|anxi|tired|exhaust|too much|tone (it )?down|calm|gentle|soft|quiet|hush|easy/,
    apply: () => ({
      hue: 85,
      chroma: 0.12,
      mode: 'light',
      range: 0.4,
      motion: 0.1,
      density: 0.3,
      radius: 0.5,
    }),
  },
  {
    name: 'energize',
    match: /energi|hype|vivid|loud|awake|party|pump|maximal|turn (it )?up/,
    apply: () => ({ chroma: 0.85, motion: 0.8, range: 0.85 }),
  },
  {
    // Drastic pinks, maximum roundness. /girl/ also catches "girli", "girlie".
    name: 'girly-pop',
    match: /girl|gurl|barbie|princess|coquette|pop pink/,
    apply: () => ({ hue: 350, chroma: 0.95, radius: 1, mode: 'light', motion: 0.7, range: 0.55 }),
  },
  {
    name: 'cyberpunk',
    match: /cyber|neon|synthwave|hacker|matrix/,
    apply: () => ({ hue: 315, chroma: 0.9, mode: 'dark', radius: 0.15, range: 0.9 }),
  },
  {
    // Green over almost-white, pale-blue accent (accent sits +80° from base).
    name: 'forest',
    match: /forest|nature|plant|moss|garden/,
    apply: () => ({ hue: 150, chroma: 0.35, mode: 'light', range: 0.3, density: 0.25, motion: 0.3 }),
  },
  { name: 'ocean', match: /ocean|sea|water|dive/, apply: () => ({ hue: 230, chroma: 0.5 }) },
  {
    // Screenprint pop: hot hue, maximum chroma, flat and loud.
    name: 'pop-art',
    match: /warhol|pop[ -]?art|lichtenstein|screenprint|comic/,
    apply: () => ({ hue: 25, chroma: 1, mode: 'light', range: 0.9, radius: 0.1, motion: 0.5 }),
  },
  {
    name: 'vaporwave',
    match: /vapor|aesthetic|y2k|retrowave|miami/,
    apply: () => ({ hue: 285, chroma: 0.8, mode: 'dark', range: 0.7, radius: 0.6, motion: 0.7 }),
  },
  {
    name: 'brutalist',
    match: /brutal|concrete|\braw\b|stark/,
    apply: () => ({ chroma: 0.05, mode: 'light', range: 1, radius: 0, motion: 0, density: 0.7 }),
  },
  {
    name: 'pastel',
    match: /pastel|dream|cloud|marshmallow|cottagecore/,
    apply: () => ({ chroma: 0.3, mode: 'light', range: 0.3, radius: 0.85, motion: 0.4 }),
  },
  {
    name: 'seventies',
    match: /70s|seventies|retro\b|groovy|disco/,
    apply: () => ({ hue: 55, chroma: 0.65, mode: 'dark', range: 0.6, radius: 0.7 }),
  },
  {
    name: 'goth',
    match: /goth|vampire|witchy|halloween|spooky/,
    apply: () => ({ hue: 320, chroma: 0.35, mode: 'dark', range: 0.35, radius: 0.2, motion: 0.25 }),
  },
  { name: 'sunset', match: /sunset|warm|cozy|autumn|fire/, apply: () => ({ hue: 45, chroma: 0.55 }) },
  { name: 'mono', match: /mono|gr[ae]y(scale)?|no color|colou?rless/, apply: () => ({ chroma: 0.04 }) },
  { name: 'dark-mode', match: /dark( mode)?|night/, apply: () => ({ mode: 'dark' }) },
  { name: 'light-mode', match: /light( mode)?|bright|day(time)?/, apply: () => ({ mode: 'light' }) },
  {
    // Beige inverted: brown ground, pale low-brightness hues, terminal density.
    name: 'dense-pro',
    match: /dense|compact|tight|pro mode|bloomberg/,
    apply: () => ({ density: 0.85, mode: 'dark', hue: 62, chroma: 0.4, range: 0.45, motion: 0.2, radius: 0.15 }),
  },
  { name: 'airy', match: /airy|spacious|breath|roomy/, apply: () => ({ density: 0.2 }) },
  { name: 'sharp', match: /sharp|square|edgy|brutal/, apply: () => ({ radius: 0.05 }) },
  { name: 'round', match: /round|bubbly|blob|pill/, apply: () => ({ radius: 0.95 }) },
  { name: 'still', match: /still|no motion|freeze|static|reduce motion/, apply: () => ({ motion: 0 }) },
  { name: 'reset', match: /reset|default|start over/, apply: () => ({ ...DEFAULT_STATE }) },
];

const HUES: Record<string, number> = {
  pink: 350, red: 25, orange: 55, yellow: 95, gold: 85, green: 145,
  teal: 185, cyan: 200, blue: 240, indigo: 275, purple: 300, violet: 290,
  magenta: 330, lavender: 295, mint: 165, peach: 40,
  beige: 85, brown: 60, cream: 90, sage: 130, blush: 355,
};

export interface IntentResult {
  state: ThemeState;
  matched: string[];
}

export function applyCommand(current: ThemeState, command: string): IntentResult {
  const text = command.toLowerCase();
  let state = { ...current };
  const matched: string[] = [];

  for (const rule of RULES) {
    if (rule.match.test(text)) {
      state = { ...state, ...rule.apply(state) };
      matched.push(rule.name);
    }
  }

  for (const [word, hue] of Object.entries(HUES)) {
    if (new RegExp(`\\b${word}`).test(text)) {
      state = { ...state, hue, chroma: Math.max(state.chroma, 0.4) };
      matched.push(`hue:${word}`);
      break;
    }
  }

  return { state: clampState(state), matched };
}

/**
 * Oura readiness (0–100) → theme energy. Low readiness days get a calmer,
 * dimmer, softer interface; high readiness days get brightness and density.
 * Mode-not-identity (Thesis 8): this reads today's body, not who you are.
 */
export function applyReadiness(current: ThemeState, score: number): ThemeState {
  const t = Math.min(100, Math.max(0, score)) / 100;
  return clampState({
    ...current,
    chroma: 0.15 + 0.65 * t,
    motion: 0.05 + 0.7 * t,
    range: 0.25 + 0.6 * t,
    density: 0.25 + 0.5 * t,
  });
}
