# CODE CREW

A crisp, pixel-art Phaser 3 + TypeScript + Vite top-down **team-based hackathon game**. Work coding tasks across 7 themed rooms in a scrolling 64×36 hall, spot the hidden slacker sabotaging your crew, survive chaos events, face 1-on-1 Judge interviews citing your real Mistake Log, and earn your **Demo Day** scorecard.

> Classic **Hackathon Panic Sim** stays intact and playable at **`/?classic=1`**.

## Game Overview & Modes

- **SPRINT (3 min, default)**: Fast run, 1 Judge visit, ~6–7 tasks to hit the target (800 pts base).
- **FULL (8 min)**: Marathon run, 2 Judge visits, bigger target (1800 pts base).
- **Difficulty**: `CHILL`, `STANDARD`, `INTENSE`.
- **Daily Seed**: Deterministic seeded runs derived from `YYYY-MM-DD` so everyone gets the same problem, crew, slacker, tasks, and chaos schedule.
- **Run Flow**: `Title → Name → Lobby → Briefing → Hall (64×36) → Judge Visits & Emergency Standups → Demo Day → Recap`.

### Desks & Gamified Coding Tasks (7 + Assist)
1. **Debug Desk — Bug Hunt** (`30+` JS/Python snippets): click the buggy line, pick the right fix, read the explanation.
2. **Algorithm Arena — Competitive Round** (`20+` puzzles): fill-the-line & Parsons line-reordering across arrays, strings, hashing, two pointers, binary search, and DP-lite with animated judge verdicts (`AC`/`WA`/`TLE`/`RE`) and fake rival leaderboard.
3. **ML Lab — Model Tuning** (`12+` configs): sliders for LR, Depth, Dropout, Epochs with animated train/val loss curves and overfit/underfit feedback.
4. **Backend Bay — API Wiring** (`10+` boards): connect endpoints to components/tables with live green/red SVG wires and HTTP error logs.
5. **Design Studio** (`10+` layouts): drag/click wireframe blocks into target silhouettes + accessible contrast bonus.
6. **Server Room — Deploy Desk**: arrow-key sequence + green health-check lights (unlocks at ≥60% team task bar and <4 unfixed bugs).
7. **Judges' Booth — Pitch Booth**: write a 1-sentence pitch scored by AI or local keyword heuristics.
8. **Assist (`F`)**: walk beside a stuck crewmate and complete a quick green-zone sync minigame.

### The Crew, The Slacker & Evidence
- 3 AI crewmates with roles, skills, waypoint pathfinding, progress rings, and speech bubbles.
- In ~80% of seeded runs, one crewmate is secretly **the slacker** who drifts to the Cafeteria, shows noisy commit graphs on the Main Hall Team Board, and occasionally sabotages desks.
- Gather clues by observation, inspect the **Team Board (`E`)**, check your **Evidence Notebook (`N`)**, and call an **Emergency Standup (`R` at Main Hall table)** to question suspects and vote.

### Chaos Events
Ramping seeded events with warnings and counter-play: **WiFi Outage** (reset Server Room router), **Coffee Spill** (room slowdown), **Power Flicker** (vision radius shrinks), **Mentor Scope Creep** (bonus task), **Bug Storm** (squash roaming bugs), **Merge Conflict** (resolve at Main Board), and an organizer **Radio Call** popup.

### Demo Day Rubric
Scorecard matches the real event rubric: **Does It Work (40)**, **AI Craft (30)**, **Scope & Speed (20)**, **Demo Clarity (10)**, with `0–3★` ratings, rank titles, secret **`S+ SHIPPED TO PRODUCTION`** ending, and final Lead Judge Q&A.

## Controls

- **Move**: `WASD` or Arrow Keys
- **Interact / Desk / Board / Router**: `E`
- **Call Emergency Standup** (near Main Hall table): `R`
- **Assist stuck crewmate**: `F`
- **Minimap**: `M` or `Tab`
- **Evidence Notebook**: `N`
- **Toggle Vision Radius**: `V`
- **Debug QA Panel** (only with `?debug=1`): `F10`
- **Classic Game**: open `/?classic=1`

## Rendering & Art

- Logical canvas: `960 × 540` (`320 × 180` design grid × `PX = 3`), `pixelArt: true`, integer positions, bundled `Press Start 2P` font.
- 100% original procedural sprites in `src/systems/art.ts` using a **28-color palette** (≤32 max) in `src/config/palette.ts` with 1px dark outlines and an optional colorblind-safe palette toggle in Settings.
- WebAudio-only procedural SFX, footsteps, room ambience, and adaptive background music in `src/systems/audio.ts`.

## AI Usage Per Endpoint (`/api/judge`)

All AI calls flow through **one rate-limited queue** in `src/systems/aiClient.ts`: max 1 call per 6s, 5s timeout, 20s backoff on HTTP `429`, response caching, server-side clamping/sanitization, and **no API key or player text logging**. Every mode has a complete offline local fallback.

| Mode | Purpose | Fallback |
|---|---|---|
| `problem_statement` | Generates run problem statement & 2 bonus objectives | 15 local problem statements |
| `pitch_score` | Scores 1-sentence pitch (clarity/impact/feedback) | Local keyword & length heuristic |
| `crew_banter` | Returns all standup banter lines in ONE call | Scripted per-character banter |
| `judge_questions` | 2 pointed questions citing real Mistake Log entries | Local mistake-aware question builder |
| `judge_verdict` | Rubric deltas (`-10..+25`), reaction, callout, tip | Local tactic & detail heuristic |
| `recap` | Post-mortem headline, story, and tip | Local run summary builder |
| `event` / `judge` / `boss_*` | Radio call flavor + preserved `/?classic=1` modes | Bundled classic fallbacks |

## Run & Test

```sh
# Install dependencies
npm install

# Run offline (full local fallbacks, no API key required)
npm run dev

# Run with Vercel serverless /api/judge
npm run vercel:dev

# Run Vitest unit tests (RNG, Scoring, Combo, Rubric, MistakeLog, Puzzles, CrewAI, Hall BFS)
npm test

# Type-check & production build
npm run build

# Verify configured AI key & model directly
npm run test:ai
```

## Environment Variables

Create `.env.local` (ignored by git):
- `AI_API_KEY`: Gemini API key (server-only, never bundled). Missing key uses mock/local fallbacks.
- `AI_MODEL`: Optional, defaults to `gemini-3.8-flash`.

### Optional Online Teams (`VITE_MULTIPLAYER`, OFF by default)
`src/systems/multiplayer.ts` integrates **Supabase Realtime Broadcast/Presence** over native WebSockets (zero extra dependencies), with 10 Hz pose sync, linear interpolation, host authority, and graceful fallback to single-player on any failure:
1. Create a free Supabase project.
2. Add to `.env.local`:
   ```env
   VITE_MULTIPLAYER=1
   VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
   VITE_SUPABASE_ANON_KEY=YOUR_PUBLIC_ANON_KEY
   ```
3. Restart `npm run dev` (or deploy env vars in Vercel). Leave `VITE_MULTIPLAYER` unset for pure single-player.

## Architecture

- `src/scenes/` — `Boot`, `Title`, `Name`, `Lobby`, `Briefing`, `Hall`, `Interview`, `Meeting`, `DemoDay`, `Recap`
- `src/entities/` — `Player`, `Crewmate`, `Judge`, `Desk`
- `src/minigames/` — Unified `MinigameRunner` interface + all 7 desk minigames + `Assist` + deterministic `evaluators.ts`
- `src/systems/` — `TaskManager`, `CrewAI`, `EventDirector`, `Scoring`, `MistakeLog`, `aiClient`, `audio`, `art`, `fx`, `rng`, `save`, `runState`, `multiplayer`
- `src/content/` — Data pools (`problems`, `debugSnippets`, `algoPuzzles`, `mlConfigs`, `apiBoards`, `designLayouts`, `roster`, `hallMap`)
- `src/ui/kit/` — `uiKit` (`Panel`, `Button`, `ProgressBar`, `Toast`, `Tooltip`, `Dialog`, `Tabs`, `Portrait`), `SettingsModal`, `Minimap`
- `src/config/` — `palette.ts` (28 colors + colorblind map), `render.ts` (`PX=3`, camera helpers)
- `src/data/balance.ts` — All tunables
- `src/classic/` — Preserved original Hackathon Panic Sim served at `/?classic=1`
- `tests/` — Vitest unit tests

## Content Authoring Guide

- Add a **problem statement**: append to `PROBLEM_POOL` in `src/content/problems.ts`.
- Add a **Debug snippet**: append to `DEBUG_SNIPPETS` in `src/content/debugSnippets.ts` (0-based `bugLineIndex`, 3 options, explanation).
- Add an **Algo puzzle**: append to `ALGO_PUZZLES` in `src/content/algoPuzzles.ts` (`mode: 'fill'` with `template`+`options` or `mode: 'parsons'` with ordered `parsonsLines`).
- Add an **ML config**, **API board**, or **Design layout**: append to `ML_CONFIGS`, `API_BOARDS`, or `DESIGN_LAYOUTS` in `src/content/`.
- No `eval()` or code execution is ever used — all checks are deterministic data comparisons.
