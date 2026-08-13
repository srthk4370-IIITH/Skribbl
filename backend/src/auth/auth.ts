import type { Request, Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { usernameValidation } from "../utils/validation";
import { claimUsername, usernameTaken } from "../utils/data";
import {
  ADMIN_PASSWORD_HASH,
  ADMIN_SECRET,
  ADMIN_USERNAME,
  PLAYER_SECRET,
} from "../utils/config";

export type Identity = { username: string; isAdmin: boolean };

/**
 * Verifies a token against both realms. Admin tokens are signed with a
 * different secret than player tokens, so a player token can never be replayed
 * as an admin one.
 */
export function verifyToken(token: string | undefined): Identity | null {
  if (!token) return null;

  try {
    const payload = jwt.verify(token, ADMIN_SECRET);
    if (typeof payload === "object" && payload.username === ADMIN_USERNAME) {
      return { username: ADMIN_USERNAME, isAdmin: true };
    }
  } catch {
    /* not an admin token, fall through */
  }

  try {
    const payload = jwt.verify(token, PLAYER_SECRET);
    if (typeof payload === "object" && typeof payload.username === "string") {
      return { username: payload.username, isAdmin: false };
    }
  } catch {
    /* not a player token either */
  }

  return null;
}

export const auth = (req: Request, res: Response): any => {
  const username = usernameValidation(req.body?.username);
  if (!username.success) {
    return res.status(400).json({ error: username.error.issues[0]?.message ?? "Invalid username." });
  }

  if (username.data === ADMIN_USERNAME) {
    const password = req.body?.password;
    if (typeof password !== "string" || !bcrypt.compareSync(password, ADMIN_PASSWORD_HASH)) {
      return res.status(401).json({ error: "Host password is wrong." });
    }
    const token = jwt.sign({ username: ADMIN_USERNAME }, ADMIN_SECRET, { expiresIn: "1d" });
    return res.status(200).json({ token, username: ADMIN_USERNAME, isAdmin: true });
  }

  if (usernameTaken(username.data)) {
    return res.status(409).json({ error: "Username already taken." });
  }

  claimUsername(username.data);
  const token = jwt.sign({ username: username.data }, PLAYER_SECRET, { expiresIn: "1d" });
  return res.status(200).json({ token, username: username.data, isAdmin: false });
};
