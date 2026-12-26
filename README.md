# Moss & Moon

A cozy magical ecosystem simulation in the browser. You tend a small floating island that keeps growing while you are away.

**Status: M6.4 (a second island) is complete.** The floating island has weather, seasons, growing plants and eleven small inhabitants with lives of their own, also while you are away. You can look around from dawn to night, find hidden things, gather flowers, wood and stones, make decorations from them and place them on the island. Whatever you find is written into an illustrated journal. The inhabitants remember your visits and gifts, make friends with you and with each other, and tell you about it when you talk to them. Those who learn the island's secrets find the way to Moonrest, a second small island with plants, treasures and inhabitants of its own.

| To | Mouse | Keys | Touch |
| --- | --- | --- | --- |
| Turn | Drag | Arrow keys | One finger |
| Zoom | Wheel | `+` and `-` | Pinch |
| Move | Right-drag | | Two fingers |
| Select | Click | | Tap |
| Let go | Click empty space | Escape | Tap empty space |
| Turn what you are placing | Buttons | `Q` and `E` | Buttons |
| Move it a little | | `W` `A` `S` `D` | |
| Place it, or cancel | Buttons | Enter, Escape | Buttons |

## Run it

Needs Node 22 or later and a browser with WebGL 2.

```
npm install
npm run dev
```

Then open http://localhost:3000. No account, key or environment variable is needed.

### Free conversation (optional)

Creatures answer from written lines, so the game needs no key and no other service. If you want them to answer your own words too, copy `.env.example` to `.env.local`, set `CREATURE_TALK_AI=on` and add an Anthropic API key. The key stays on the server. What players write is then sent to Anthropic, costs money per question, and is kept there for up to 30 days. This connection has only been tested with simulated answers so far.

## Check it

| Command | What it does |
| --- | --- |
| `npm run typecheck` | TypeScript, strict mode |
| `npm run lint` | ESLint, including the architecture boundaries |
| `npm test` | Unit tests for simulation, saves, session, terrain, models, camera, interaction, items, crafting, placement, friendship and the journal |
| `npm run build` then `npm run test:e2e` | Browser tests against the production build |

`npm run models:build` rebuilds `public/models/lantern.glb`. You only need it after changing its script.

Browser tests use the installed Microsoft Edge on Windows. Elsewhere, run `npx playwright install chromium` first, or set `PLAYWRIGHT_CHANNEL=chrome`.

The build downloads two fonts from Google Fonts and serves them from the app.

## Read next

- [ARCHITECTURE.md](ARCHITECTURE.md): how the code is organised and why
- [GAME_DESIGN.md](GAME_DESIGN.md): the world, its rules and its look
- [TODO.md](TODO.md): milestones and known issues
- [DEVELOPMENT_LOG.md](DEVELOPMENT_LOG.md): what was done and measured
