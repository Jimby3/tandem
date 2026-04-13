# Frontend PDCA Loop Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a continuous PDCA loop that iteratively optimizes visual parameters for every user-facing frontend page (including `/login`) using `ui-ux-pro-max` prompts and a 25/25/25/25 heuristic scoring model.

**Architecture:** Add a small PDCA engine in `frontend/src/lib/pdca` with deterministic, unit-tested primitives (candidate generation, weighted scoring, accept/reject updates, round-robin page selection). Add a Node CLI runner that loops forever by default, emits per-cycle `ui-ux-pro-max` prompts for the target page, collects rubric scores, persists state, and only stops when the operator issues `stop`/`pause`.

**Tech Stack:** Node.js 22, React 18, Vite, Vitest, @testing-library/react, filesystem persistence (`fs/promises`), readline CLI

---

## File Map

**New files:**
- `frontend/src/lib/pdca/pageRegistry.js` — canonical list of all page routes to optimize (includes `/login`)
- `frontend/src/lib/pdca/parameterDomains.js` — allowed parameter domains (style, palette, typography, density)
- `frontend/src/lib/pdca/optimizer.js` — guided hill-climb candidate generation + scoring + accept/reject update logic
- `frontend/src/lib/pdca/promptBuilder.js` — builds consistent `ui-ux-pro-max` cycle prompts
- `frontend/src/lib/pdca/stateStore.js` — load/save persistent loop state JSON
- `frontend/scripts/pdca-loop.mjs` — continuous operator loop (Plan/Do/Check/Act)
- `frontend/src/tests/pdca/optimizer.test.js` — unit tests for core optimizer behavior
- `frontend/src/tests/pdca/promptBuilder.test.js` — unit tests for prompt structure and constraints
- `frontend/src/tests/pdca/stateStore.test.js` — unit tests for state persistence

**Modified files:**
- `frontend/package.json` — add `pdca:loop` script
- `DEVELOPMENT.md` — add one run command for PDCA loop operations

---

### Task 1: Core PDCA optimizer primitives

**Files:**
- Create: `frontend/src/lib/pdca/pageRegistry.js`
- Create: `frontend/src/lib/pdca/parameterDomains.js`
- Create: `frontend/src/lib/pdca/optimizer.js`
- Test: `frontend/src/tests/pdca/optimizer.test.js`

- [ ] **Step 1: Write the failing test**

```js
// frontend/src/tests/pdca/optimizer.test.js
import { describe, test, expect } from 'vitest';
import { PAGE_REGISTRY } from '../../lib/pdca/pageRegistry';
import {
  createInitialLoopState,
  pickNextPage,
  buildCandidate,
  scoreRubric,
  applyCycleResult,
} from '../../lib/pdca/optimizer';

describe('pdca optimizer', () => {
  test('registers every page including login', () => {
    const state = createInitialLoopState(PAGE_REGISTRY);
    expect(PAGE_REGISTRY.some((p) => p.route === '/login')).toBe(true);
    expect(Object.keys(state.pagesById).length).toBe(PAGE_REGISTRY.length);
  });

  test('cycles pages in round-robin order', () => {
    const state = createInitialLoopState(PAGE_REGISTRY);
    const first = pickNextPage(state, PAGE_REGISTRY);
    const second = pickNextPage({ ...state, nextPageIndex: 1 }, PAGE_REGISTRY);
    expect(first.route).not.toBe(second.route);
  });

  test('mutates one or two families per guided hill-climb iteration', () => {
    const state = createInitialLoopState(PAGE_REGISTRY);
    const page = PAGE_REGISTRY[0];
    const candidate = buildCandidate({
      pageState: state.pagesById[page.id],
      explorationCycle: false,
      random: () => 0.2,
    });
    expect(candidate.mutatedFamilies.length).toBeGreaterThanOrEqual(1);
    expect(candidate.mutatedFamilies.length).toBeLessThanOrEqual(2);
  });

  test('scores rubric with balanced 25/25/25/25 weighting', () => {
    const total = scoreRubric({
      polish: 20,
      cta: 18,
      readability: 22,
      accessibility: 16,
    });
    expect(total).toBe(19);
  });

  test('promotes candidate only when score improves', () => {
    const state = createInitialLoopState(PAGE_REGISTRY);
    const page = PAGE_REGISTRY[0];
    const first = applyCycleResult(state, {
      pageId: page.id,
      candidate: { parameters: { style: 'minimalism' }, mutatedFamilies: ['style'] },
      rubric: { polish: 20, cta: 20, readability: 20, accessibility: 20 },
      totalScore: 20,
      accepted: true,
    });
    const second = applyCycleResult(first, {
      pageId: page.id,
      candidate: { parameters: { style: 'brutalism' }, mutatedFamilies: ['style'] },
      rubric: { polish: 10, cta: 10, readability: 10, accessibility: 10 },
      totalScore: 10,
      accepted: false,
    });
    expect(second.pagesById[page.id].bestScore).toBe(20);
    expect(second.pagesById[page.id].bestParameters.style).toBe('minimalism');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run:
```bash
cd /home/jimby/tandem/frontend && npm test -- src/tests/pdca/optimizer.test.js
```

Expected: `FAIL` with module resolution errors for `../../lib/pdca/*`.

- [ ] **Step 3: Write minimal implementation**

```js
// frontend/src/lib/pdca/pageRegistry.js
export const PAGE_REGISTRY = [
  { id: 'login', route: '/login', component: 'LoginForm' },
  { id: 'home', route: '/', component: 'WeViewPage' },
  { id: 'history', route: '/history', component: 'HistoryPage' },
  { id: 'tinder', route: '/tinder', component: 'TinderPage' },
  { id: 'remember', route: '/remember', component: 'RememberPage' },
  { id: 'requests', route: '/requests', component: 'RequestsPage' },
  { id: 'schedule', route: '/schedule', component: 'SchedulePage' },
  { id: 'more', route: '/more', component: 'MorePage' },
  { id: 'settings', route: '/settings', component: 'SettingsPage' },
];
```

```js
// frontend/src/lib/pdca/parameterDomains.js
export const PARAMETER_DOMAINS = {
  style: ['minimalism', 'glassmorphism', 'bento-grid', 'dark-mode', 'claymorphism'],
  palette: ['emerald-slate', 'indigo-slate', 'rose-slate', 'amber-slate', 'teal-slate'],
  typography: ['inter-spacegrotesk', 'manrope-inter', 'poppins-inter', 'sora-inter'],
  density: ['comfortable', 'balanced', 'compact'],
};

export const FAMILY_KEYS = Object.freeze(Object.keys(PARAMETER_DOMAINS));
```

```js
// frontend/src/lib/pdca/optimizer.js
import { PARAMETER_DOMAINS, FAMILY_KEYS } from './parameterDomains';

export function createInitialLoopState(pageRegistry) {
  const pagesById = Object.fromEntries(
    pageRegistry.map((page) => [
      page.id,
      {
        bestScore: 0,
        bestParameters: {
          style: PARAMETER_DOMAINS.style[0],
          palette: PARAMETER_DOMAINS.palette[0],
          typography: PARAMETER_DOMAINS.typography[0],
          density: PARAMETER_DOMAINS.density[0],
        },
        history: [],
      },
    ])
  );
  return { nextPageIndex: 0, iteration: 0, pagesById };
}

export function pickNextPage(state, pageRegistry) {
  return pageRegistry[state.nextPageIndex % pageRegistry.length];
}

function pickFamilies(random) {
  const count = random() < 0.7 ? 1 : 2;
  const chosen = [];
  while (chosen.length < count) {
    const family = FAMILY_KEYS[Math.floor(random() * FAMILY_KEYS.length)];
    if (!chosen.includes(family)) chosen.push(family);
  }
  return chosen;
}

function pickVariant(family, currentValue, random) {
  const domain = PARAMETER_DOMAINS[family];
  const options = domain.filter((value) => value !== currentValue);
  return options[Math.floor(random() * options.length)];
}

export function buildCandidate({ pageState, explorationCycle = false, random = Math.random }) {
  const mutatedFamilies = explorationCycle ? FAMILY_KEYS.slice(0, 2) : pickFamilies(random);
  const parameters = { ...pageState.bestParameters };
  for (const family of mutatedFamilies) {
    parameters[family] = pickVariant(family, parameters[family], random);
  }
  return { parameters, mutatedFamilies };
}

export function scoreRubric({ polish, cta, readability, accessibility }) {
  return (polish + cta + readability + accessibility) / 4;
}

export function applyCycleResult(state, { pageId, candidate, rubric, totalScore, accepted }) {
  const pageState = state.pagesById[pageId];
  const nextPageState = {
    ...pageState,
    bestScore: accepted ? totalScore : pageState.bestScore,
    bestParameters: accepted ? candidate.parameters : pageState.bestParameters,
    history: [
      ...pageState.history,
      {
        iteration: state.iteration + 1,
        mutatedFamilies: candidate.mutatedFamilies,
        parameters: candidate.parameters,
        rubric,
        totalScore,
        accepted,
      },
    ],
  };

  return {
    ...state,
    iteration: state.iteration + 1,
    nextPageIndex: state.nextPageIndex + 1,
    pagesById: { ...state.pagesById, [pageId]: nextPageState },
  };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run:
```bash
cd /home/jimby/tandem/frontend && npm test -- src/tests/pdca/optimizer.test.js
```

Expected: `PASS` for all tests in `optimizer.test.js`.

- [ ] **Step 5: Commit**

```bash
cd /home/jimby/tandem
git add frontend/src/lib/pdca/pageRegistry.js frontend/src/lib/pdca/parameterDomains.js frontend/src/lib/pdca/optimizer.js frontend/src/tests/pdca/optimizer.test.js
git commit -m "feat: add core frontend PDCA optimizer primitives"
```

---

### Task 2: Build `ui-ux-pro-max` prompt generation

**Files:**
- Create: `frontend/src/lib/pdca/promptBuilder.js`
- Test: `frontend/src/tests/pdca/promptBuilder.test.js`

- [ ] **Step 1: Write the failing test**

```js
// frontend/src/tests/pdca/promptBuilder.test.js
import { describe, test, expect } from 'vitest';
import { buildUiUxPrompt } from '../../lib/pdca/promptBuilder';

describe('buildUiUxPrompt', () => {
  test('includes skill name, route, and fixed-constraint instructions', () => {
    const prompt = buildUiUxPrompt({
      cycle: 3,
      page: { id: 'login', route: '/login', component: 'LoginForm' },
      candidate: {
        parameters: {
          style: 'glassmorphism',
          palette: 'emerald-slate',
          typography: 'inter-spacegrotesk',
          density: 'balanced',
        },
        mutatedFamilies: ['style', 'density'],
      },
    });

    expect(prompt).toMatch(/ui-ux-pro-max/);
    expect(prompt).toMatch(/route: \/login/);
    expect(prompt).toMatch(/Do not change page structure or copy/);
    expect(prompt).toMatch(/Mutated families: style, density/);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run:
```bash
cd /home/jimby/tandem/frontend && npm test -- src/tests/pdca/promptBuilder.test.js
```

Expected: `FAIL` because `promptBuilder.js` does not exist yet.

- [ ] **Step 3: Write minimal implementation**

```js
// frontend/src/lib/pdca/promptBuilder.js
export function buildUiUxPrompt({ cycle, page, candidate }) {
  return [
    `PDCA Cycle ${cycle} - ui-ux-pro-max`,
    `Target page route: ${page.route}`,
    `Target component: ${page.component}`,
    `Mutated families: ${candidate.mutatedFamilies.join(', ')}`,
    `Parameters: ${JSON.stringify(candidate.parameters, null, 2)}`,
    'Apply these visual changes to this page only.',
    'Do not change page structure or copy.',
    'Return a concise summary of visual decisions made.',
  ].join('\n');
}
```

- [ ] **Step 4: Run test to verify it passes**

Run:
```bash
cd /home/jimby/tandem/frontend && npm test -- src/tests/pdca/promptBuilder.test.js
```

Expected: `PASS` for prompt content assertions.

- [ ] **Step 5: Commit**

```bash
cd /home/jimby/tandem
git add frontend/src/lib/pdca/promptBuilder.js frontend/src/tests/pdca/promptBuilder.test.js
git commit -m "feat: add ui-ux prompt builder for PDCA design cycles"
```

---

### Task 3: Continuous loop runner with persistent state

**Files:**
- Create: `frontend/src/lib/pdca/stateStore.js`
- Create: `frontend/scripts/pdca-loop.mjs`
- Test: `frontend/src/tests/pdca/stateStore.test.js`

- [ ] **Step 1: Write the failing test**

```js
// frontend/src/tests/pdca/stateStore.test.js
import { describe, test, expect } from 'vitest';
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { saveState, loadState } from '../../lib/pdca/stateStore';

describe('stateStore', () => {
  test('persists and reloads loop state JSON', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'pdca-state-'));
    const filePath = join(dir, 'state.json');
    const initial = { iteration: 2, nextPageIndex: 1, pagesById: { login: { bestScore: 22 } } };

    await saveState(filePath, initial);
    const loaded = await loadState(filePath);
    expect(loaded).toEqual(initial);
    const fileBody = await readFile(filePath, 'utf8');
    expect(fileBody).toMatch(/"iteration": 2/);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run:
```bash
cd /home/jimby/tandem/frontend && npm test -- src/tests/pdca/stateStore.test.js
```

Expected: `FAIL` due missing `stateStore.js`.

- [ ] **Step 3: Write minimal implementation**

```js
// frontend/src/lib/pdca/stateStore.js
import { dirname } from 'node:path';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

export async function saveState(filePath, state) {
  await mkdir(dirname(filePath), { recursive: true });
  await writeFile(filePath, JSON.stringify(state, null, 2), 'utf8');
}

export async function loadState(filePath) {
  const raw = await readFile(filePath, 'utf8');
  return JSON.parse(raw);
}
```

```js
// frontend/scripts/pdca-loop.mjs
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { access } from 'node:fs/promises';
import { resolve } from 'node:path';

import { PAGE_REGISTRY } from '../src/lib/pdca/pageRegistry.js';
import { createInitialLoopState, pickNextPage, buildCandidate, scoreRubric, applyCycleResult } from '../src/lib/pdca/optimizer.js';
import { buildUiUxPrompt } from '../src/lib/pdca/promptBuilder.js';
import { loadState, saveState } from '../src/lib/pdca/stateStore.js';

const STATE_PATH = resolve(process.cwd(), '.pdca/frontend-design-state.json');

async function safeLoadState() {
  try {
    await access(STATE_PATH);
    return await loadState(STATE_PATH);
  } catch {
    return createInitialLoopState(PAGE_REGISTRY);
  }
}

function parseScore(value, label) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0 || n > 25) {
    throw new Error(`${label} must be a number between 0 and 25.`);
  }
  return n;
}

const rl = readline.createInterface({ input, output });
let state = await safeLoadState();

while (true) {
  const page = pickNextPage(state, PAGE_REGISTRY);
  const pageState = state.pagesById[page.id];
  const explorationCycle = (state.iteration + 1) % 5 === 0;
  const candidate = buildCandidate({ pageState, explorationCycle });

  output.write('\n=== PLAN / DO ===\n');
  output.write(`${buildUiUxPrompt({ cycle: state.iteration + 1, page, candidate })}\n`);
  output.write('\nApply the prompt with ui-ux-pro-max, then enter rubric scores.\n');

  const polish = parseScore(await rl.question('Polish (0-25): '), 'Polish');
  const cta = parseScore(await rl.question('CTA clarity (0-25): '), 'CTA');
  const readability = parseScore(await rl.question('Readability (0-25): '), 'Readability');
  const accessibility = parseScore(await rl.question('Accessibility (0-25): '), 'Accessibility');

  const rubric = { polish, cta, readability, accessibility };
  const totalScore = scoreRubric(rubric);
  const accepted = totalScore > pageState.bestScore;

  state = applyCycleResult(state, {
    pageId: page.id,
    candidate,
    rubric,
    totalScore,
    accepted,
  });
  await saveState(STATE_PATH, state);

  output.write(`CHECK: total score ${totalScore.toFixed(2)} vs best ${pageState.bestScore.toFixed(2)}\n`);
  output.write(`ACT: ${accepted ? 'accepted' : 'rejected'} candidate for ${page.route}\n`);

  const command = (await rl.question('Command [enter=continue | pause | stop]: ')).trim().toLowerCase();
  if (command === 'pause' || command === 'stop') {
    output.write(`Loop ${command === 'pause' ? 'paused' : 'stopped'} by user.\n`);
    break;
  }
}

await rl.close();
```

- [ ] **Step 4: Run tests and smoke loop behavior**

Run:
```bash
cd /home/jimby/tandem/frontend && npm test -- src/tests/pdca/stateStore.test.js
```

Expected: `PASS`.

Run:
```bash
cd /home/jimby/tandem/frontend && printf "20\n20\n20\n20\nstop\n" | node scripts/pdca-loop.mjs
```

Expected output includes:
- `PLAN / DO`
- `ui-ux-pro-max`
- `ACT: accepted` or `ACT: rejected`
- `Loop stopped by user.`

- [ ] **Step 5: Commit**

```bash
cd /home/jimby/tandem
git add frontend/src/lib/pdca/stateStore.js frontend/scripts/pdca-loop.mjs frontend/src/tests/pdca/stateStore.test.js
git commit -m "feat: add continuous PDCA loop runner with persisted state"
```

---

### Task 4: Wire command + operating docs + regression checks

**Files:**
- Modify: `frontend/package.json`
- Modify: `DEVELOPMENT.md`

- [ ] **Step 1: Write the failing test for package script presence**

```js
// frontend/src/tests/pdca/packageScripts.test.js
import { describe, test, expect } from 'vitest';
import pkg from '../../../package.json';

describe('package scripts', () => {
  test('exposes pdca loop command', () => {
    expect(pkg.scripts['pdca:loop']).toBe('node scripts/pdca-loop.mjs');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run:
```bash
cd /home/jimby/tandem/frontend && npm test -- src/tests/pdca/packageScripts.test.js
```

Expected: `FAIL` because `pdca:loop` is missing.

- [ ] **Step 3: Apply command and docs updates**

```json
// frontend/package.json (scripts section)
{
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview",
    "test": "vitest run",
    "pdca:loop": "node scripts/pdca-loop.mjs"
  }
}
```

```md
<!-- DEVELOPMENT.md append under "Running Tests" -->
## Continuous Frontend PDCA Loop

Run from the frontend workspace:

```bash
cd frontend
npm run pdca:loop
```

This loop rotates all user-facing pages (including login), emits a `ui-ux-pro-max` prompt each cycle, collects 25-point rubric scores (polish, CTA clarity, readability, accessibility), and repeats until you enter `pause` or `stop`.
```

- [ ] **Step 4: Run targeted + regression checks**

Run:
```bash
cd /home/jimby/tandem/frontend && npm test -- src/tests/pdca/packageScripts.test.js src/tests/pdca/*.test.js
```

Expected: `PASS` for all PDCA tests.

Run:
```bash
cd /home/jimby/tandem/frontend && npm run build
```

Expected: Vite build completes without errors.

- [ ] **Step 5: Commit**

```bash
cd /home/jimby/tandem
git add frontend/package.json DEVELOPMENT.md frontend/src/tests/pdca/packageScripts.test.js
git commit -m "chore: expose pdca loop command and operator docs"
```

---

## Spec Coverage Check

- Continuous PDCA loop with Plan/Do/Check/Act: covered by Tasks 1 and 3.
- Scope of all user-facing pages including login: covered by Task 1 `pageRegistry.js`.
- Guided hill-climb (1-2 families, periodic exploration): covered by Task 1 `optimizer.js` and Task 3 loop cadence.
- Heuristic-only 25/25/25/25 scoring: covered by Task 1 scoring function and Task 3 score capture.
- Loop runs until user intervention: covered by Task 3 CLI controls (`pause`/`stop`).
- Per-page history and audit trail: covered by Task 1 state history + Task 3 persisted state file.

## Placeholder Scan

- No `TODO`, `TBD`, or deferred implementation notes remain.
- All code-writing steps include concrete code blocks.
- All execution steps include exact commands and expected outputs.

## Type/Interface Consistency Check

- `buildCandidate`, `scoreRubric`, and `applyCycleResult` signatures are consistent between tests and implementation.
- `stateStore` exports (`saveState`, `loadState`) are used consistently in Task 3 tests and CLI.
- Prompt builder input shape (`cycle`, `page`, `candidate`) is consistent across Task 2 and Task 3.
