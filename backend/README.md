# Scrawl - backend

Bun + Express + `ws`. Everything is in memory: rooms, scores, and usernames die
with the process, which is intended for a one-evening event.

```bash
bun install
bun --hot index.ts     # http://localhost:3000
```

Environment, all optional with development fallbacks:

| Variable | Default | Notes |
| --- | --- | --- |
| `PORT` | `3000` | |
| `JWT_PLAYER_SECRET` | dev value | Separate realm from admin, so a player token can never be replayed as an admin one |
| `JWT_ADMIN_SECRET` | dev value | |
| `ADMIN_USERNAME` | `adminDecore` | |
| `ADMIN_PASSWORD` | `DesignFromCore` | Hashed with bcrypt at boot; only the hash is held |
| `CORS_ORIGIN` | reflect request origin | |

## REST

| Route | Auth | Notes |
| --- | --- | --- |
| `GET /health` | none | |
| `POST /auth` | none | `{username}` for players, `{username, password}` for the host. 409 if the name is taken. |
| `GET /session` | token | Confirms a stored token still works |
| `POST /create` | host | Returns a six character room code |
| `GET /join/:roomid` | token | 409 if the game has started and you were not already seated, or if the room is at 20 players |

## Websocket

`ws://host/ws?token=<jwt>&room=<CODE>`. The token is verified before a player
object exists. Refusals close with a 4000-range code: `4001` bad token, `4004`
no such room, `4009` game already started, `4010` room full.

**Client to server:** `queue:join`, `queue:leave`, `queue:add`, `queue:remove`,
`queue:move`, `settings`, `round:start`, `round:end`, `game:end`, `game:reset`,
`guess`, `chat`, `stroke`, `canvas:sync`, `canvas:clear`, `canvas:undo`.

Two rate buckets per socket. Commands and chat get 12 burst / 4 per second.
Canvas frames get 90 / 45, because the drawer emits ~25 a second by design and
sharing one bucket silently ate most of them. Over-budget messages are dropped
without a reply.

**Server to client:** `state` (viewer-specific snapshot - the word appears only
in the drawer's copy, never the host's), `tick`, `correct`, `round:end`, `round:void`,
`stroke`, `canvas:replay`, `canvas:clear`, `error`.

## Layout

```
index.ts                 express + cors + ws wiring
src/auth/auth.ts         POST /auth and verifyToken, used by REST and the socket
src/auth/authMiddleware.ts
src/routes/room.ts       the websocket handler and message dispatch
src/routes/lobbyRouter.ts
src/store/lobby.ts       create / join / session handlers
src/utils/config.ts      every knob, secrets, the boot-time password hash
src/utils/types.ts       shared shapes, mirrored by the frontend
src/utils/room.ts        game state, scoring, rounds, standings
src/utils/roomController.ts  rooms, sockets, broadcast, the round clock
src/utils/player.ts
src/utils/words.ts       THE WORD LIST - pure data, edit this one
src/utils/wordplay.ts    picking, normalising, and word shape
src/utils/validation.ts  zod schemas
src/utils/data.ts        username registry
```

## Things worth knowing

- **The word never leaves the server as plaintext except to the drawer.** Not the
  host either. Everyone else gets a bcrypt hash (cost 8) plus the shape of the
  answer, one length per word.
- **`words.ts` is data and nothing else**, so the list can be edited without
  touching game code. The logic that uses it lives in `wordplay.ts`.
- **The list is chosen for drawability**, not vocabulary coverage. If a term
  cannot be sketched in eighty seconds it does not belong in it.
- **The server re-verifies every guess.** The client-side bcrypt check is a load
  filter, not an authority.
- **Strokes are relayed, not parsed.** Each carries an id and is upserted, so a
  resend corrects rather than duplicates. The drawer also pushes the whole
  canvas every 1.5s (`canvas:sync`), which repairs anything lost in transit. A
  client whose `bufferedAmount` is over 512KB loses stroke frames, nothing else.
- **The host owns the game length.** There is no round setting. Rounds run until
  the host ends the game; `game:reset` starts a fresh one with the same people.
- **A disconnected drawer gets five seconds.** Miss it and the round is voided:
  nothing scored, round counter rolled back.
- **Usernames are released when the room is destroyed**, not on disconnect, so a
  reconnect keeps the name and the score.
