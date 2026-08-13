import * as z from "zod";
import { CHAT_MAX_LENGTH } from "./config";

export const usernameValidation = (username: unknown) => {
  const schema = z
    .string()
    .min(3, { message: "Username must be 3 characters." })
    .max(20, { message: "Username must not be more than 20 characters." })
    .regex(/^[a-zA-Z0-9_]+$/, {
      message: "Username must only contain letters, numbers and underscores.",
    });
  return schema.safeParse(username);
};

export const chatValidation = (body: unknown) => {
  const schema = z.string().trim().min(1).max(CHAT_MAX_LENGTH);
  return schema.safeParse(body);
};

export const settingsValidation = (patch: unknown) => {
  const schema = z
    .object({
      roundSeconds: z.number().int().min(30).max(180).optional(),
      openQueue: z.boolean().optional(),
    })
    .strict();
  return schema.safeParse(patch);
};

const point = z.object({ x: z.number(), y: z.number() });

export const strokeValidation = (stroke: unknown) => {
  const schema = z.object({
    id: z.string().min(1).max(40),
    points: z.array(point).min(1).max(600),
    colour: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    width: z.number().min(1).max(64),
    erase: z.boolean(),
  });
  return schema.safeParse(stroke);
};

/** Whole-canvas resync from the drawer. Bounded so one client cannot flood. */
export const canvasValidation = (strokes: unknown) => {
  const schema = z.array(
    z.object({
      id: z.string().min(1).max(40),
      points: z.array(point).min(1).max(600),
      colour: z.string().regex(/^#[0-9a-fA-F]{6}$/),
      width: z.number().min(1).max(64),
      erase: z.boolean(),
    }),
  ).max(400);
  return schema.safeParse(strokes);
};
