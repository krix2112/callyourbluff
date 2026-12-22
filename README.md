# Hackathon Panic Sim

A Phaser 3 + TypeScript browser game prototype with a procedural dev room and server-backed AI crisis events.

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

## Controls

- Title scene: press Space to close the first-run guide, then Space again to start; press H to toggle the guide.
- Game scene: move with arrow keys or WASD; use F2 to advance the clock, F3 to jump to the boss, and F4 to open a crisis event.
- Crisis popup: choose with 1/2/3 or click, or type a move and press Enter. It auto-picks a small panic penalty after 10 seconds.
- Demo Day: use arrow keys or W/S to move through the menu, then Enter/E; 1–4 are shortcuts. Type honest answers in the answer prompt. F5 restarts the fight.
- Press M to mute or unmute the procedural sound effects. The audio context starts after the first key press.
- Recap: click Copy to copy the share line, or press Enter to play again.
