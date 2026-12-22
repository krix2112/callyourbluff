# Hackathon Panic Sim

A Phaser 3 + TypeScript browser game prototype with a procedural dev room and server-backed AI crisis events.

## Pixel rendering

The Phaser canvas uses a 960 × 540 logical size. Scene content stays authored on the 320 × 180 design grid and the shared `PX = 3` camera mapping draws each art pixel as a 3 × 3 block. The bundled Press Start 2P font is rasterized at three times its authored size, then scaled by the same integer factor. The canvas uses nearest-neighbor CSS scaling for crisp display at different viewport sizes.

Procedural sprites use the shared 16-color palette in `src/config/palette.ts`; all temporary texture creation remains in `src/systems/placeholderArt.ts`.

## Requirements

- Node.js 22.x
- npm

## Run the game without the API

```sh
npm install
npm run dev
```

Vite-only mode uses the bundled crisis pool whenever `/api/judge` is unavailable.

## Run with the AI API

Install the Vercel CLI if needed (`npm install --global vercel`), log in once with `vercel login`, then run:

```sh
npm install
npm run vercel:dev
```

Vercel serves the Vite app and `/api/judge` together. Put `AI_API_KEY=...` in the ignored, server-only `.env.local` file. `AI_MODEL` is optional and defaults to `gemini-3.8-flash`. The key is read only by the Vercel function and is never bundled into client code.

Check the key and model directly, without launching the game:

```sh
npm run test:ai
```

The check prints the selected model, HTTP status, and first 200 response characters. It never prints the key.

To test missing-key fallback, temporarily move `.env.local` out of the project, restart `npm run vercel:dev`, and trigger an event. Restore `.env.local` and restart to return to AI mode. The API intentionally replies with mock data when no key is configured.

## Scenes and controls

- Title: press Space or click to start; H opens the how-to guide.
- Name entry: enter up to 12 letters, numbers, spaces, underscores, or hyphens. The name is saved locally and used in the game and recap.
- How to play: press Space to start the six-hour clock.
- Game scene: move with arrow keys or WASD; use F2 to advance the clock, F3 to jump to the boss, and F4 to open a crisis event.
- Crisis popup: choose with 1/2/3 or click, or type a move and press Enter. It auto-picks a small panic penalty after 10 seconds.
- Demo Day: use arrow keys or W/S to move through the menu, then Enter/E; 1-4 are shortcuts. Type honest answers in the answer prompt. F5 restarts the fight.
- Press M to mute or unmute the procedural sound effects. The audio context starts after the first key press.
- Recap: click Copy to copy the share line, or press Enter to replay immediately.

## Quick visual checks

- The title has a blinking start prompt and a How to Play screen with station and stat guidance.
- Name tags appear above the player and in the HUD. The recap uses the name and offers a copyable share line.
- Use E beside each station to see its action and stat feedback. F2 advances the clock; the final 30 seconds show a warning before Demo Day.
- Add `?debug=1` to the URL to show AI/FALLBACK source tags. With no `AI_API_KEY`, serverless calls return mock data and the client still has bundled fallbacks.
