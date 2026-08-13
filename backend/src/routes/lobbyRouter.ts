import express from "express";
import { createRoom, joinRoom, session } from "../store/lobby";

export const lobbyRouter = express.Router();

lobbyRouter.get("/session", session);
// State-changing, so it is a POST. A prefetcher must never be able to open a room.
lobbyRouter.post("/create", createRoom);
lobbyRouter.get("/join/:roomid", joinRoom);
