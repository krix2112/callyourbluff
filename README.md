# CODE CREW — Campaign Edition

A crisp, pixel-art Phaser 3 + TypeScript + Vite top-down **team-based hackathon campaign game**. Progress through **5 themed worlds (20 levels including 5 bosses)**, choose from **5 difficulty tiers (`INTERN` → `CTO`)**, draft roguelike perks, unlock gear in the pixel shop, spot the hidden slacker, survive wild chaos events, face 1-on-1 Judge interviews citing your Mistake Log, and ship at **Demo Day**.

> Classic **Hackathon Panic Sim** stays intact at **`/?classic=1`**.

## Campaign Worlds (5 × 3 + 5 Bosses = 20 Levels)
1. **World 1 — Campus Hackathon**: Teaches Bug Hunt, Design Studio, API Wiring, Regex Duel, ML Lab, SQL Builder, Deploy, and Unit Test Hunter.
2. **World 2 — Startup Garage**: Budget & runway burn meter, Pair Programming, Mid-Run Pivot, Security Patch, Git Rewind, and **Production Is Down** Incident Response war-room boss.
3. **World 3 — Big Tech Sprint**: Hallucinating AI assistant, Branch Universes, Cursed Tasks, Code Review gates, and 3-Judge Principal Review boss.
4. **World 4 — Global Finals**: 3 Rival Teams racing on a live scoreboard with sabotage & counter-sabotage ammo, Audience Hype emoji rain, and World Champion Stage boss.
5. **World 5 — Orbital Station**: Low-gravity momentum movement, O2 & Power meters, Solar Flares, and Station Core Reboot finale boss.

### Difficulty Tiers (Selectable Per Level)
- **INTERN**: 3 task types, big hints, generous timers, no slacker, slow chaos, forgiving judge, auto-explanations.
- **JUNIOR**: Core desks, 50% slacker, normal chaos, 1 judge.
- **SENIOR**: Faster crises, dual hazards, 80% slacker, 2× mistake penalties, hints cost points.
- **STAFF**: Tasks expire, fog vision, active saboteur, hostile judges.
- **CTO**: Rival teams, mid-run Pivot, no hints, one-life deploy, boss judge finale.

### Modes
- **Campaign** (World Map with connected nodes, stars, unlocks, reset progress)
- **Quick Run** (`SPRINT` 3 min / `FULL` 8 min)
- **Endless** (survive as difficulty ramps)
- **Daily Challenge** (seeded from `YYYY-MM-DD`)
- **Weekly Boss** (seeded weekly CTO boss)
- **Stack Run (`[B]` on Title)** — Side-scrolling **code platformer mode** with 3 handcrafted themed stages (*Campus Rooftop*, *Cloud Pipeline*, *Orbital Kernel*) + seeded *Endless Pipeline*, **55+ deterministic coding Firewall Gates** with **live animated test cases**, **Hints (`H`)**, **6 dev power-ups** (Super Espresso shield absorbing hits or failed test cases, Star Compiler invincibility, Duck Magnet, Hint Scroll, Overclock Double-Jump Boots, +1 Heart), **secret green pipe Coin Vaults**, Commit Flag checkpoints, stompable enemies, multi-phase **Boss Firewalls**, **Deploy Flagpole** height bonus, and post-stage missed/hinted question review.

## 12 New Gameplay Systems
- **Git Rewind (`Z`)**: Revert ~15s of run state (positions, points, combo, timer) mistake-free; upgradable charges in Shop.
- **Branch Universes**: Split `main` vs `experimental` timeline puzzles merging for 2× points.
- **Hallucinating AI** (World 3+): Server-room AI assistant offers advice — spot the tell in the text before accepting!
- **Rival Teams** (World 4+): 3 rival crews race on a live scoreboard, launching sabotage while you counter-sabotage with earned ammo.
- **The Pivot**: Mid-run problem statement reshuffle with bonus adaptive tasks.
- **Incident Response Boss**: War-room alarm + draining customer counter in Level `2-B`.
- **Low-Gravity Station** (World 5): Momentum movement + O2/Power meters refilled by completing tasks.
- **Pair Programming**: Synchronized rhythm-style key beats for team boosts.
- **Cursed Tasks**: High-reward double-points tasks with temporary curses (`reversed_controls`, `screen_flip`, `jitter_text`).
- **Ghost Runs**: Best run per level saved locally and replayed as a translucent cyan ghost.
- **Audience Hype Meter**: Drives Demo Day crowd emoji rain and scorecard polish.
- **Panic & Morale**: Low morale slows the crew until a **Pizza Party** resets morale to 100%!

## Progression, Perks & Shop
- **XP & Player Level (1–30)** earned from every run.
- **Coins & Pixel Shop (`SHOP`)**: Permanent upgrades (`Hint Budget+`, `Typing Buffer`, `Espresso Flask`, `Assist Range+`, `Start Combo`, `Git Rewind+`), **Gear Loadout** (`keyboard`, `headset`, `chair`), and **Cosmetics**.
- **Perk Draft**: Choose 1 of 3 random perks from **26 perks** (Common / Rare / Epic / Cursed with downsides) before each campaign level.

## Minigames (14 Total, Deterministic — Zero `eval`)
- Core 7 + Assist: **Bug Hunt (60 snippets)**, **Algorithm Arena (40 puzzles)**, **ML Lab (12 configs)**, **API Wiring (10 boards)**, **Design Studio (10 layouts)**, **Deploy Desk**, **Pitch Booth**, **Assist (`F`)**.
- Tier 4 Additions (**15 items each**, reachable via **`LAB [X]`** and campaign desks): **Regex Duel**, **SQL Query Builder**, **Merge Conflict Resolver**, **Big-O Rapid Fire**, **Security Patch**, **Unit Test Hunter**, **Logic Circuit**.
- Tier 3 Specials: **Branch Merge** & **Pair Rhythm**.

## Controls
- **Move**: `WASD` or Arrow Keys
- **Interact / Desk / Team Board / Router**: `E`
- **Special Challenges (`LAB`)**: `X`
- **Git Rewind**: `Z`
- **Emergency Standup** (near Main Hall table): `R`
- **Assist stuck crewmate**: `F`
- **Minimap**: `M` or `Tab`
- **Evidence Notebook**: `N`
- **Toggle Vision Radius**: `V`
- **Debug QA Panel** (`?debug=1` only): `F10`
- **Classic Mode**: `/?classic=1`

## AI Usage (`/api/judge`)
Single rate-limited queue in `src/systems/aiClient.ts`: ≤1 call per 6s, 5s timeout, **immediate 20s backoff on 429/404/5xx/error payload**, caching, strict server validation/clamping, zero API-key/player-text logging, full offline local fallbacks for every mode (`problem_statement`, `pitch_score`, `crew_banter`, `judge_questions`, `judge_verdict`, `recap`, plus classic modes).

## Commands
```sh
npm install
npm run dev                  # Offline/local fallback mode
npm run vercel:dev           # Full stack with /api/judge
npm test                     # Vitest unit tests (27 tests)
node scripts/botPlaytest.mjs # Campaign difficulty/target simulator
npm run build                # Type-check & production build
npx playwright test          # E2E smoke + campaign tests & screenshots in /qa-screens
npm run test:ai              # Verify configured AI key/model
```

## Environment Variables (`.env.example`)
- `AI_API_KEY`: Server-only Gemini key (optional; missing uses fallbacks).
- `AI_MODEL`: Optional (default `gemini-3.8-flash`).
- `VITE_MULTIPLAYER=1`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`: Optional Supabase Realtime Broadcast/Presence teams (off by default).

## Content Authoring
Add data items without writing executable code in `src/content/`:
- `levels.ts` (worlds, difficulty tiers, 20 levels)
- `perks.ts` (26 perks, upgrades, gear, cosmetics)
- `problems.ts` (15 problem statements)
- `debugSnippets.ts` (60 snippets) & `algoPuzzles.ts` (40 puzzles)
- `codingChallenges.ts` (Regex, SQL, Merge, Big-O, Security, UnitTest, Circuit — 15 each)
- `aiSuggestions.ts` (Hallucinating AI pool)
