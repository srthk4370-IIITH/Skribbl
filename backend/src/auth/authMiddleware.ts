import type { NextFunction, Request, Response } from "express";
import { verifyToken, type Identity } from "./auth";

export type AuthedRequest = Request & { auth?: Identity };

export const authMiddleware = (req: Request, res: Response, next: NextFunction): any => {
  const header = req.headers.authorization;
  const token = header?.startsWith("Bearer ") ? header.slice(7) : undefined;

  const identity = verifyToken(token);
  if (!identity) {
    return res.status(401).json({ error: "Invalid or missing token. Sign in again." });
  }

  (req as AuthedRequest).auth = identity;
  return next();
};
