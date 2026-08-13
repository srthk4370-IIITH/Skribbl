# Deterministic build for Railway / Fly / anything that takes a container.
FROM oven/bun:1.3-alpine

WORKDIR /app

# Dependencies first so a code change does not reinstall the world.
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

COPY . .

ENV NODE_ENV=production
ENV PORT=3000
EXPOSE 3000

# One process. Room state lives in its memory, so never run two of these.
CMD ["bun", "index.ts"]
