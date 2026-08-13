import { createServer } from "http";
import express from "express";
import cors from "cors";
import { WebSocketServer } from "ws";
import { authRouter } from "./src/routes/authRoute";
import { lobbyRouter } from "./src/routes/lobbyRouter";
import { roomWebsocket } from "./src/routes/room";
import { authMiddleware } from "./src/auth/authMiddleware";
import { CORS_ORIGIN, PORT } from "./src/utils/config";

const app = express();

app.use(cors({ origin: CORS_ORIGIN }));
app.use(express.json({ limit: "16kb" }));

app.get("/health", (_req, res) => {
  res.json({ ok: true });
});

// Public.
app.use("/", authRouter);

// Everything past here needs a valid token.
app.use(authMiddleware);
app.use("/", lobbyRouter);

const server = createServer(app);

// Only the game path upgrades. Anything else gets refused rather than hanging.
const wss = new WebSocketServer({ server, path: "/ws" });
roomWebsocket(wss);

server.listen(PORT, () => {
  console.log(`scrawl backend -> http://localhost:${PORT}`);
});
