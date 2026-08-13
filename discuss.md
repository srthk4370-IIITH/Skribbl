# discuss.md

Status after the backend pass. Everything in the old §1.2 has been implemented,
the frontend is wired to the real server, and the rules you answered are in
place. What is left is at the bottom.

---

## 1. Things to ponder on

### 1.1 Canvas broadcasting: separate pub/sub, separate socket, or the same one?

Four shapes. The important thing first: **a second WebSocket served by the same
Bun process buys you almost nothing.** Both sockets land on the same event loop,
so a flood of stroke frames still delays the chat frames behind them.
"Separate connection" is only real isolation when it is a separate *process*.

**A. One socket, one channel.** Ordering between "stroke" and "round ended" is
free, which matters more than it sounds: on separate pipes a stroke can land
after the round-end message and paint on a canvas that should already be clear.
One auth handshake, one reconnect path. The cost is volume, and volume is a
throttling problem, not an architecture problem.

**B. Two sockets, same process.** Separate backpressure bookkeeping, identical
CPU cost, double the reconnect logic, and you now reconcile ordering yourself.
Worst complexity-to-benefit ratio of the four.

**C. Two processes with Redis between them.** Genuine isolation and the only one
that scales horizontally, because room state stops being process-local. Costs
you shared auth and membership, plus one more thing that can be down on event
night in a venue whose wifi you do not control.

**D. WebRTC datachannel, drawer to peers.** Lowest latency, no server hop. Needs
STUN/TURN, which campus networks routinely break, and there is no server-side
replay so a late joiner sees a blank canvas.

**Chosen: A, self-correcting rather than incremental.** The first cut sent
append-only segments at 25Hz, and any frame that went missing left a watcher
permanently wrong. As built now:

- Every stroke carries an id. The drawer resends the **whole in-progress stroke**
  every 40ms and receivers replace by id, so a lost frame is repaired by the next
  one instead of leaving a hole.
- On top of that the drawer pushes the **whole canvas** every 1.5s
  (`canvas:sync`). That is the belt to the braces above and is what makes drift
  impossible rather than merely unlikely.
- Canvas frames have their own rate bucket. Sharing the command bucket meant the
  server silently dropped roughly four out of five stroke frames, which is what
  made watchers see a broken drawing.
- Everyone draws into the same 16:10 logical frame, letterboxed inside whatever
  space they have. Normalising against each client's own box put the same point
  in different places on different screens.
- Coordinates are 0-1 with 3 decimals, so a phone and a projector agree and the
  payload stays small.
- The server does not interpret stroke data. It checks "is this socket the
  current drawer" and fans it out untouched.
- `ws.bufferedAmount > 512KB` means that client is behind, so it loses stroke
  frames and nothing else. Chat and state are never dropped.
- The round's stroke log is retained so a reconnect or a mid-round arrival gets
  `canvas:replay` and sees the drawing so far.

At 20 players that is a few hundred small sends a second. Revisit only if you
ever run several rooms on one box.

### 1.2 What changed in the backend

All of it. Summary of what was wrong and what it is now:

| Was | Now |
| --- | --- |
| `wss.on("message")` - fires on the server, not the connection, so **no gameplay message was ever handled** | `ws.on("message")` inside the connection handler, with a typed dispatch |
| Admin name mismatch (`adminDecore` vs `decoreAdmin`) | One constant in `config.ts` |
| `authMiddleware` could return without `next()` or a response, hanging the request | Single `verifyToken` path, always answers |
| Socket accepted any username from the URL | JWT on the socket handshake, verified before a `Player` exists |
| Nothing called `disconnectPlayer`; no `close` handler | `close` and `error` both detach, with the drawer grace timer |
| Usernames burned for the life of the process | Released when the room is torn down; the client keeps its token, so a refresh never re-auths |
| `broadcastMessage` double-encoded JSON | Objects in, one `JSON.stringify` |
| No rounds, timer, scoring, queue, or word list | All implemented server-side; the server is the only thing that awards points |
| `GET /create` | `POST /create` |
| Hardcoded JWT secrets | `config.ts`, env with dev fallbacks |
| Variable-length room codes with confusable characters | Fixed 6 chars from an alphabet with no `0/O` or `1/I/l` |
| No CORS | `cors` middleware |
| No rate limiting | Two per-socket token buckets: 12 burst / 4 per sec for commands and chat, 90 / 45 for canvas frames. Over-budget messages are dropped silently |
| No input validation past the username | zod on settings, chat, and stroke payloads |

New files: `utils/config.ts` (every knob), `utils/types.ts` (shared shapes),
`utils/words.ts` (the word list).

---

## 2. Rules as implemented

Straight from your answers.

**Words.** 236 entries in `backend/src/utils/words.ts`, 203 of them single
words. That file is pure data with an editing guide at the top, so the list can
be changed without reading any game code; the logic that uses it sits in
`wordplay.ts`. One rule decides what belongs: could somebody put it on paper in eighty
seconds and have the room name it? That means concrete things with a silhouette.
A creative-studio flavour runs through it (paintbrush, clapperboard, photoshop,
figma, film strip, video cut, storyboard) but nothing is in there only because
it is design vocabulary, and everything you cannot point at is out. Phrases
survive only when the phrase is itself the picture: `hot air balloon`,
`drag and drop`, `ice cream cone`. Guessers receive the *shape* only, one length
per word, so `video cut` arrives as `[5, 3]` and renders as two groups of slots.
No word repeats inside a room until the list is exhausted.

**bcrypt.** The hash is broadcast at round start and never rendered or explained
anywhere in the UI. Guessers run `bcrypt.compare` in the browser; a miss is drawn
locally and never touches the network; a match is sent and **the server compares
it again** before scoring. Cost factor is 8, which keeps a compare near 25ms on a
mid-range phone. The point of it is server load, not secrecy, and the code says
so in a comment rather than on screen.

**Chat.** One box, three jobs:

- Before you solve it, it is a guess box. Wrong guesses are private, rendered
  struck-through in your own feed, and never sent.
- Once you solve it, it becomes the chat among everyone who solved it. Server
  scope `winners`.
- The moment the round is not running, that chat opens to the whole room and
  stays open until the next round starts, which clears the log.
- The drawer cannot type while drawing. The host can always talk, and host
  messages are scoped to everyone.

**Host password.** `DesignFromCore`, hashed with bcrypt at boot in
`config.ts` and only the hash held in memory. Override with `ADMIN_PASSWORD`.
Wrong password gets a 401 and no token.

**Reconnect.** Stateful. The token lives in the browser, the seat lives in the
room. Score, queue position, and whether you already solved this round all
survive a refresh or a dropped connection. Disconnected players show as `away`
in the score rail rather than vanishing.

**Drawer disconnect.** Five second grace. Come back inside it and the round
carries on where it was. Miss it and the round is voided: nothing is scored, the
canvas is cleared, and **the round counter rolls back**, so the room still gets
the number of rounds it was promised.

**Nobody sees the word except the drawer.** Not even the host: one fewer
screen in the room that can be read over a shoulder. The host watches the same
letter slots as the guessers and finds out at the end like everyone else.

**Re-queueing.** A drawer can put their name down again after their turn. There
is no round cap any more, so the only rule is that a name cannot sit in the
queue twice at once. The host decides when the game ends.

**Capacity.** 20 players. Hosts do not count.

**Late joiners.** Blocked once the game leaves the lobby. Someone who was
already seated can always come back, whatever the phase.

**Ties.** Dense ranking, so equal scores share a rank and the results screen says
"x and y tie" when the top is shared.

---

## 3. Running it

```bash
cd backend  && bun install && bun --hot index.ts     # http://localhost:3000
cd frontend && bun install && bun dev                # http://localhost:5173
```

One door for everyone at `/join`. Type the reserved host name and a password
field appears; every other name goes straight to the room code. `/host`
redirects there with the name prefilled.

To be two different people in one browser, add `?seat=anything` to the join URL.
That namespaces the token slot per tab.

Environment (all optional, all have dev fallbacks): `PORT`, `JWT_PLAYER_SECRET`,
`JWT_ADMIN_SECRET`, `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `CORS_ORIGIN`. Frontend
reads `BUN_PUBLIC_API_URL`, default `http://localhost:3000`.

---

## 4. Still open

1. **Nothing releases a username while a room is alive.** If a player closes
   their browser entirely and clears storage, their name is held until the room
   is torn down. Fine for one evening; say if you want a TTL.
2. **One host account.** Several people cannot host at once, and there is no
   handover if the host's laptop dies mid-game. The room survives (state is
   server-side) and they can sign in again, but nobody else can take over.
3. **A voided round returns nobody to the queue.** The drawer who dropped is not
   re-added. Say if they should go back to the front.
7. **Round count is host-driven, not preset.** The game runs until the host ends
   it, and "New game" resets scores while keeping everyone seated.
4. **No idle-room cleanup.** Rooms die when the last socket leaves. A room where
   everyone drops without closing their tab will linger until the process
   restarts.
5. **The stroke log is unbounded per round** beyond a 4000-segment cap. Fine at
   80 seconds a round, worth revisiting if you ever allow much longer rounds.
6. **Hints are random letters** at the 50% and 25% marks. Say if you would rather
   they were positional (first letter, then last) or off entirely.
