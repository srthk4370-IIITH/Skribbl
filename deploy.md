# Deploy — do this now

Backend on **Railway**, frontend on **Cloudflare Pages**. Two services, about
fifteen minutes. Written for one evening with real people in the room, so it
optimises for "nothing breaks at 9pm", not for elegance.

The repo is already deploy-ready: `backend/Dockerfile`, `backend/railway.json`,
and a frontend build that bakes in the API URL and writes its own `_redirects`.

---

## 0. Ten seconds of context you need

**The backend must run as exactly ONE instance that never sleeps.** Every room,
score, queue position and drawing lives in that process's memory. Two replicas
means two different worlds and half your players vanish. A restart wipes every
live room and every canvas on it.

That single fact drives every setting below.

---

## 1. Backend on Railway

### 1a. Get the code somewhere Railway can see it

The repo is on GitHub at https://github.com/srthk4370-IIITH/Skribbl.git and
Railway can deploy straight from it. If you would rather not connect GitHub,
push from your machine with the CLI instead:

```bash
npm i -g @railway/cli
railway login
cd backend
railway init          # name it scrawl-api
railway up            # uploads this folder and builds the Dockerfile
```

### 1b. Service settings

In the Railway dashboard, on the service:

| Setting                | Value                                   |
| ---------------------- | --------------------------------------- |
| Root directory         | `backend` (only if deploying from GitHub) |
| Builder                | Dockerfile (picked up from `railway.json`) |
| Region                 | **Singapore** (`asia-southeast1`)       |
| Replicas               | **1** — never more                      |
| App sleeping / serverless | **OFF**                              |
| Healthcheck            | `/health` (already in `railway.json`)   |

Singapore is the closest region Railway offers to India: roughly 60–90ms. That
matters more here than it does in a word game — the drawer's strokes are
streamed about twenty-five times a second — but 60–90ms is still under one
frame of that feed, so watchers see a line that keeps up with the pen. Only a
US region would feel bad; avoid `us-east`.

You need the **$5 hobby plan**. A free instance sleeps, and a sleeping instance
drops every WebSocket and destroys every room.

### 1c. Variables

Settings → Variables → add three:

```
JWT_PLAYER_SECRET   <long random string>
JWT_ADMIN_SECRET    <a different long random string>
ADMIN_PASSWORD      <your host password, not DesignFromCore>
```

Generate secrets with `openssl rand -hex 32`, or mash the keyboard — nothing
depends on them past tonight.

Deliberately **not** setting `CORS_ORIGIN`. It defaults to allowing any origin,
which removes an entire category of "the site loads but every request fails"
panic. Set it to your Pages URL only if the link is going somewhere public.

`ADMIN_USERNAME` stays `adminDecore` unless you change it — and if you do, also
change `HOST_USERNAME` at the top of `frontend/src/screens/Gate.tsx`, which is
what decides who gets asked for a password.

### 1d. Get the URL and check it

Settings → Networking → **Generate Domain**. You get something like
`scrawl-api.up.railway.app`. It is HTTPS, and the client rewrites `https` →
`wss` on its own, so sockets are secure with no extra work.

```bash
curl https://scrawl-api.up.railway.app/health
# {"ok":true}
```

If that returns JSON, the backend is done.

---

## 2. Frontend on Cloudflare Pages

### Option A — straight from your machine (fastest)

```bash
cd frontend
BUN_PUBLIC_API_URL=https://scrawl-api.up.railway.app bun run build
npx wrangler pages deploy dist --project-name scrawl
```

The build prints `api base -> https://…` — read that line. If it says
`localhost:3000`, the variable did not reach the build and the site will talk
to nothing. On Cloudflare Pages and any CI, that case fails the build outright
instead of shipping a broken bundle.

### Option B — connected to GitHub

Pages → Create → Connect to Git:

| Setting          | Value                          |
| ---------------- | ------------------------------ |
| Root directory   | `frontend`                     |
| Build command    | `bun install && bun run build` |
| Build output     | `dist`                         |

Environment variable, set on **both** Production and Preview:

```
BUN_PUBLIC_API_URL = https://scrawl-api.up.railway.app
BUN_VERSION = 1.3.14
```

No trailing slash on the URL. It is compiled into the bundle, so changing it
later means a rebuild, not a restart. `BUN_VERSION` matters because Pages ships
an older Bun by default and this build needs 1.2+ for HTML entrypoints.

`build.ts` already moves `index.html` to the dist root and writes `_redirects`
(`/* /index.html 200`), so refreshing on `/room/AB12CD` serves the app instead
of a 404.

---

## 3. Two minutes of testing before anyone arrives

**You need three devices besides the host**, because a round will not start
under three players — one drawer and two guessers is the smallest room where
the result says anything about the drawing. The host does not count.

1. Open the Pages URL. Landing page loads.
2. **Host a room** → name `adminDecore` → your password → room code appears.
3. On your **phone, on mobile data** (not the wifi): open the same URL, join
   with the code. You should appear in the host's player list.
4. Get two more devices into the same room. Until there are three players the
   host's Start button stays disabled and says how many more are needed.
5. One phone: "Put me in the queue". Host: Start game. That phone gets the word.
6. Draw on it. The host's screen should show the strokes arriving.
7. Another device: type the word into the guess box. It turns green and scores.
8. Host: "End round now" → the round card shows the word, who got it, and what
   the drawer earned.
9. Host: "End game" → standings. "New game" → back to the lobby.

If step 6 fails, the socket layer is wrong and everything else is cosmetic.

---

## 4. Running the night

**Settings to open with:** 80 seconds a round (the default) and self-queue on,
so people put their own names down and you are not typing them in all evening.

**Host controls, live from the deck:**
- Seconds per round, adjustable between rounds (locked while one is running).
- "Players may self queue" on or off.
- Reorder the queue, add someone, drop someone — any time.
- "End round now" whenever, "End game" behind a confirm.

**Rules of the evening:**
1. **Do not redeploy while people are playing.** A push restarts the process
   and every room dies. Freeze the repo before people arrive.
2. **The host tab stays open and the laptop stays awake.** A room is destroyed
   the moment it has no host *and* no connected player. Mains power, sleep off.
3. **Three players minimum, twenty maximum, both enforced.** Under three the
   Start button will not fire; the twenty-first joiner is refused by both the
   join call and the socket. Run a second room if you need more than twenty.
   Hosts count towards neither.
4. **Latecomers cannot join mid-round.** End the round, let them in, start the
   next one.
5. **Names are held until the room dies.** Someone who clears their browser and
   reuses their old name gets "Username already taken" — have them pick another
   rather than debugging it.
6. **The drawer disconnecting voids the round.** They get five seconds to come
   back; past that nothing is scored and the round does not count. Say so out
   loud once and nobody panics when it happens.

---

## 5. What happens when somebody's connection wobbles

- The seat, the score and the queue position are held on the server for the
  life of the room, so a reconnect costs nobody anything.
- The client retries a dropped socket every 1.2 seconds until it is back. A
  refusal from the server — bad token, no such room, room full, game already
  started — is *not* retried; it shows the reason instead of looping.
- On attach the server sends a full room state and replays the entire canvas,
  so somebody who joins or comes back mid-round sees the drawing so far rather
  than a blank sheet.
- The drawer resends the in-progress stroke every 40ms and the whole canvas
  every 1.5 seconds, and receivers replace strokes by id. A dropped frame
  therefore cannot persist as a hole in the drawing.
- The header says **Reconnecting** while this is going on rather than leaving a
  silent grey dot.

---

## 6. Fallback worth having in your pocket

If the venue's internet is bad but its wifi is fine, run everything on the host
laptop and skip the cloud — the lowest latency that exists, since packets never
leave the building:

```bash
cd backend  && bun index.ts
cd frontend && BUN_PUBLIC_API_URL=http://192.168.1.42:3000 bun run dev
```

Use the laptop's LAN IP from `ipconfig`, allow both ports through the Windows
firewall, and everyone opens `http://192.168.1.42:5173`. Same wifi required.

---

## 7. Changing the words

`backend/src/utils/words.ts` — that file and nothing else. 165 entries, plain
lowercase strings, single words wherever possible. Edit, redeploy, done. The
five rules at the top of that file are worth reading before you add anything;
each of them exists because an entry that broke it made a round unwinnable.

The list is written for one room on one evening: IIIT Hyderabad, at a Decore
event. So it is campus life and design work and nothing else — buildings,
hostel, mess, acads, Felicity, Hyderabad, and the tools and artefacts of
design. Campus names change; check the campus, hostel and mess blocks against
what things are actually called this year before you run it.

The bar for a word: could somebody put it on paper in eighty seconds and have
the room name it? If two people would draw it completely differently, cut it —
guessers will never land on the same word. And nothing that can only be drawn
by writing the word out.

The list is never sent to any client, the host included. Only a bcrypt hash of
the current word ever leaves the server, which is what lets a guess be checked
in the browser without the answer being sitting there in the page.

## 8. Cost

Railway hobby $5/month plus a little usage; Cloudflare Pages free. Delete the
Railway service tomorrow morning if this really was a one-evening thing.
