import type { Request, Response } from "express";
import { RoomController } from "../utils/roomController";
import type { AuthedRequest } from "../auth/authMiddleware";
import { MAX_PLAYERS } from "../utils/config";

export const createRoom = (req: Request, res: Response): any => {
  const auth = (req as AuthedRequest).auth;
  if (!auth?.isAdmin) {
    return res.status(403).json({ error: "Only the host can create a room." });
  }
  const room = RoomController.createRoom(auth.username);
  return res.status(201).json({ roomId: room.roomid });
};

export const joinRoom = (req: Request, res: Response): any => {
  const auth = (req as AuthedRequest).auth;
  const roomId = String(req.params.roomid ?? "").toUpperCase();
  const room = RoomController.rooms.get(roomId);

  if (!room) return res.status(404).json({ error: "Room not found." });
  if (auth?.isAdmin) return res.status(200).json({ roomid: room.roomid, reconnect: false });

  const username = auth?.username ?? "";
  const seated = room.players.has(username);

  // A seated player can always come back, even mid-game. Nobody new can.
  if (!seated && room.phase !== "lobby") {
    return res.status(409).json({ error: "That game has already started." });
  }
  if (!seated && room.isFull) {
    return res.status(409).json({ error: `This room is full (${MAX_PLAYERS} players).` });
  }

  return res.status(200).json({ roomid: room.roomid, reconnect: seated });
};

export const session = (req: Request, res: Response): any => {
  const auth = (req as AuthedRequest).auth;
  return res.status(200).json({ username: auth?.username, isAdmin: auth?.isAdmin });
};
