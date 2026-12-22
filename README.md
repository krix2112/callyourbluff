# Hackathon Panic Sim

A crisp pixel-art Phaser 3 + TypeScript + Vite game where you survive six chaotic hours of a student hackathon, master five station skill mini-games, dodge AI-judged crises, and face The Judge at Demo Day.

## Features

- **5 Station Skill Mini-Games** (with `ESC` auto-resolve fallback):
  - **Desk — Code Sprint**: Type a funny/realistic code line (30-snippet pool) before the timer runs out. Perfect accuracy = no bug!
  - **Coffee — Perfect Brew**: Stop the moving marker inside the green zone with `E`/`Space` for big energy and zero jitters.
  - **Teammate — Pep Talk**: Pick from 3 dialogue choices; the hidden right answer changes every time.
  - **Whiteboard — Scope Cut**: Choose which remaining feature to cut for progress, morale, and bug-reduction tradeoffs.
  - **Terminal — Deploy**: Enter a growing arrow-key sequence (3–8 keys based on bugs) before the timer expires.
- **Addictive Systems**:
  - **Combo & Score**: Build a `x1` to `x5` multiplier on consecutive wins, with live score in the HUD and local Top 5 High Scores (`localStorage`).
  - **Random Floor Pickups**: Energy drink, rubber duck (`-1 bug`), pizza (`+morale`), Stack Overflow tab (`+progress`), and WiFi router (crisis shield).
  - **Sprint Quests**: Rotating local side quests that reward score and bonus stats.
  - **Difficulty Ramp & Milestones**: Crises speed up from 30s to ~18s, with a midpoint **Lunch Break** calm period and a risky **Mentor Visit** scope-creep gamble.
  - **12 Achievements**: Saved locally with toast popups, viewable from the Title screen (`A`).
  - **Run Modifiers & Daily Seed**: Pick 1 of 3 modifiers (or Random) at run start; toggle **Daily Seed** (`D`) on the Title screen for a shared daily seed.
- **Living World & Character**:
  - Wandering teammate with reactive emote bubbles, walking Mentor NPC, animated lava lamp and blinking server rack.
  - Day-night window sky and subtle room lighting tint synced with the 6-hour clock, plus a wall clock showing exact in-game time.
  - Low-energy edge vignette, high-morale confetti sparkles, and clickable/walk-over floor bugs you can squash for score.
- **Graphics, Juice & Cutscenes**:
  - Crisp `960x540` rendering (`PX = 3` on a `320x180` design grid, integer-aligned, Sweetie-16 palette, no blur).
  - Screen shake presets, 60ms hit-stop, pixel particle bursts, floating score text, bar tweens, and pixel wipe scene transitions.
  - Optional CRT scanline/vignette overlay (`C`, default OFF, persisted).
  - 4-card skippable intro cutscene and distinct win/lose/secret finale cutscene cards.
  - **3-Phase Judge Boss**: Escalates at impression 33 and 66 with new procedural music patterns, arena color shifts, and attack animations.
- **Surprises & Easter Eggs**:
  - **Secret Ending**: Reach Demo Day with `progress >= 95` and `bugs == 0` to summon the Golden VC cameo (`SHIPPED TO PRODUCTION`).
  - **Share Card**: Download a `960x540` PNG recap card or copy text from the Recap screen.
  - **Panic Button (`P`)**: Clears the crisis timer on a 60s cooldown at a small morale cost.
  - **Hidden Eggs**: Konami code toggles a rainbow player trail, clicking the wall clock 5 times tells a joke, typing `pizza` in a crisis spawns a pizza pickup.

## Pixel rendering

The Phaser canvas uses a `960 x 540` logical size. Scene content stays authored on the `320 x 180` design grid and the shared `PX = 3` camera mapping draws each art pixel as a crisp `3 x 3` block. Press Start 2P is rasterized at `PX` resolution and scaled with nearest-neighbor CSS rendering.

## Requirements

- Node.js 22.x (also works on Node 24)
- npm

## Environment variables

Create `.env.local` (ignored by git) for optional live AI judging:

- `AI_API_KEY`: Gemini API key used only by `api/judge.ts` (never bundled into client code). If missing, `/api/judge` returns mock data and the client keeps bundled offline fallbacks.
- `AI_MODEL` (optional): Defaults to `gemini-3.8-flash`.

## Run the game without the API (offline / fallback mode)

```sh
npm install
npm run dev
```

## Run with the AI API

```sh
npm install
npm run vercel:dev
```

Verify your key and model directly:

```sh
npm run test:ai
```

## AI usage & rate-limit budget

- AI is used **only** for crisis events, free-text crisis judging, boss questions/judging, and the recap post-mortem. All mini-games, quests, achievements, modifiers, and Easter eggs are 100% local.
- `src/systems/aiClient.ts` enforces a single global queue spaced at least **6 seconds** apart (max ~10 requests/min).
- On HTTP `429` or timeout, the client backs off for **20 seconds** and uses local fallbacks seamlessly.
- Responses are cached and crisis/boss questions are prefetched so popups feel instant.

## Controls

- **Title**: `SPACE` or click to start, `H` How to Play, `A` Achievements, `D` toggle Daily Seed, `C` toggle CRT, `M` toggle Mute.
- **Name entry**: Up to 12 letters/numbers/spaces/`_`/`-`, saved locally.
- **Intro / Finale cutscenes**: `SPACE` / click next card, `ESC` skip.
- **Gameplay**: `WASD` / Arrow keys move, `E` use station mini-game, `P` Panic Button (60s cooldown), `C` CRT overlay, `M` Mute. Click or walk over floor bugs to squash them.
- **Mini-games**: `E` / `Space` / Arrow keys (typing only for Code Sprint), `ESC` skips with average results.
- **Crisis popup**: `1` / `2` / `3`, click, or type your own move and press `Enter`.
- **Demo Day boss**: Arrows / `W`/`S` + `E`/`Space`, or `1`–`4`. `F5` restarts the fight.
- **Recap**: `PNG CARD` downloads a share image, `COPY TEXT` copies your run summary, `PLAY AGAIN` / `ENTER` / `SPACE` starts a new run.
- **Dev / Debug shortcuts**: `F2` advances clock +1h, `F3` jumps to Boss, `F4` triggers a crisis. Add `?debug=1` to the URL to show AI/FALLBACK tags and unlock **`F10` QA Cheat Menu** (fill stats, secret ending setup, spawn any pickup, trigger any mini-game, jump to boss).
