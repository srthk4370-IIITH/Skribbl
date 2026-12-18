# Scrawl

One player draws, everybody else guesses. Points go to whoever gets it fastest, and to the drawer for how many people got it at all.

The difference from the game it borrows from: turns are not a fixed rotation. Players add themselves to a draw queue, and only people in the queue draw. A host opens the room and runs the game without playing in it.

Strokes are broadcast about twenty-five times a second, so the canvas moves while the drawer is still moving.

## Running it

Two processes.

```bash
cd backend  && bun install && bun --hot index.ts   # http://localhost:3000
cd frontend && bun install && bun dev              # http://localhost:5173
```

Open the frontend. The host creates a room, and everyone else joins it with a name.

## Stack

```
backend/    Bun + Express 5 + ws, JWT auth, zod validation. Room state in memory.
frontend/   Bun + React 19 + Tailwind + Radix + react-router + motion.
```

## Hosting it in a room

For a party or a venue, run both processes on one laptop and have everyone open its LAN address. Packets never leave the building, which matters here more than in a word game. Step-by-step setup for a Windows host laptop is in [Host.md](Host.md).

For a real deployment, see [deploy.md](deploy.md). The backend ships with a Dockerfile and a Railway config.

## Design notes

[discuss.md](discuss.md) has the decisions behind the canvas broadcasting and the game rules.
