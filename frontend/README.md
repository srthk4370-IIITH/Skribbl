# Scrawl - frontend

React 19 + Bun + Tailwind v4 + Motion. Dark pixel-arcade look, built from the two
boards and the hero clip in `../References`.

Wired to the real backend. Start that first (`cd ../backend && bun --hot index.ts`).

## Run

```bash
bun install
bun dev            # http://localhost:5173, override with PORT=5311 bun dev
bun run build      # -> dist/
```

`BUN_PUBLIC_API_URL` points at the backend, default `http://localhost:3000`.

**Two people in one browser:** add `?seat=anything` to the join URL. The token
slot is namespaced per tab, which is the only way to be both the host and a
player on one machine.

## Screens

| Route | What it is |
| --- | --- |
| `/` | Landing. Hero with a self-drawing doodle, scroll-panned queue explainer, playable scoring model, host section. |
| `/join` | One door. Username, then a room code. Typing the reserved host name reveals a password field and opens a room instead. |
| `/host` | Redirects to `/join?host=1` with the host name prefilled. |
| `/room/:code` | Lobby, live board, round break, standings. Switches on `room.phase`. |

## Layout

```
src/
  index.html / index.tsx / index.ts   entry + Bun dev server
  App.tsx                             routes + StoreProvider
  lib/
    api.ts        REST client, token storage, seat namespacing
    types.ts      mirrors backend/src/utils/types.ts
    store.tsx     socket client, canvas event bus, useGuessCheck
    scoring.ts    display-only mirror of the server's points maths
    motion.ts     shared easings and transitions - pull from here, do not inline
  components/
    primitives.tsx    Button, Field, Panel, Grain, Logo, Reveal, Ticker
    Doodle.tsx        stroke-replay doodles and the word slots
    game/
      Canvas.tsx      drawing surface, batched outbound strokes, inbound replay
      GuessFeed.tsx   guess box / winners chat / open chat, one component
      panels.tsx      score rail, drawer queue, round HUD, host controls
  screens/
    Landing.tsx  Gate.tsx  Room.tsx  NotFound.tsx
```

## How it talks to the server

- **REST** for `/auth`, `/session`, `/create`, `/join/:code`. The token is kept
  in storage so a refresh comes back as the same player with the same score.
- **One websocket** at `/ws?token=&room=`. The server pushes a viewer-specific
  `state` snapshot on every change, plus `tick`, `stroke`, `canvas:replay`,
  `canvas:clear`, `correct`, and `error` frames.
- **Strokes never touch React state.** They go through a subscriber set in
  `StoreProvider`, so a pointermove repaints the canvas without rendering the
  tree. The drawer resends the whole in-progress stroke every 40ms and the whole
  canvas every 1.5s; receivers upsert by stroke id, so a dropped frame cannot
  leave two people looking at different drawings.
- **Everyone draws into the same 16:10 logical frame**, letterboxed inside
  whatever space each client has. Without that, the drawer's canvas and a
  watcher's canvas have different aspect ratios and the same normalised point
  lands somewhere else on each screen.
- **Guesses are checked locally.** `useGuessCheck` runs `bcrypt.compare` against
  the broadcast hash; a miss is drawn in your own feed and never sent.
- The socket retries with a 1.2s backoff unless the server refused it outright
  (close codes 4001-4010), in which case the reason is shown instead.

## Design rules the code follows

- One theme (dark), one accent (`--color-signal`), one semantic state colour
  (`--color-correct`, only ever a solved guess). Radius is 0 everywhere.
- Type: Silkscreen for display, Space Grotesk for prose, JetBrains Mono for
  anything a person reads as data (names, scores, codes, the clock).
- Motion comes from `lib/motion.ts`. UI feedback stays under 300ms; only the
  landing reveals and the doodle replay run longer, because they explain
  something.
- Everything positional is gated on `useReducedMotion()`, with a CSS
  reduced-motion block as a backstop.
- Only `transform` and `opacity` animate. The round timer bar and the standings
  bars are both `scaleX`.
- The clock does not animate. It changes every second and people stare at it.
- The word list appears nowhere in this codebase, and the answer reaches only the
  drawer's client. Everyone else, host included, receives the shape of the answer
  and whatever letters the server chooses to reveal.
