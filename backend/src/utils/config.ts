import bcrypt from "bcryptjs";

/**
 * Single place for every knob. Secrets read from the environment with
 * development fallbacks, so nothing sensitive is hardcoded into a handler.
 */

export const PORT = Number(process.env.PORT ?? 3000);

export const PLAYER_SECRET = process.env.JWT_PLAYER_SECRET ?? "dev-player-secret";
export const ADMIN_SECRET = process.env.JWT_ADMIN_SECRET ?? "dev-admin-secret";

export const ADMIN_USERNAME = process.env.ADMIN_USERNAME ?? "adminDecore";

/**
 * The host password is never stored in plaintext at rest. It is hashed once at
 * boot and only the hash is kept in memory for the life of the process.
 */
const ADMIN_PASSWORD_PLAIN = process.env.ADMIN_PASSWORD ?? "DesignFromCore";
export const ADMIN_PASSWORD_HASH = bcrypt.hashSync(ADMIN_PASSWORD_PLAIN, 10);

export const CORS_ORIGIN = process.env.CORS_ORIGIN ?? true;

/** Hard ceiling on players in a room. Hosts do not count towards it. */
export const MAX_PLAYERS = 20;

/**
 * Floor on players before a round can start. Hosts do not count towards it.
 *
 * Three means one drawer and two guessers, which is the smallest room where
 * the game is actually itself: with two, the single guesser either gets it —
 * and the drawer banks the full 110 for an audience of one — or does not, and
 * both of them score nothing. Neither outcome says anything about the drawing.
 */
export const MIN_PLAYERS = 3;

/**
 * Cost factor for the broadcast word hash. Guessers run bcrypt.compare in the
 * browser on every guess, so this trades brute-force resistance against phone
 * battery. 8 keeps a compare near 25ms on a mid-range device.
 */
export const WORD_HASH_COST = 8;

/** How long a disconnected drawer has to come back before the round is voided. */
export const DRAWER_GRACE_MS = 5_000;

/** Room codes: fixed length, no characters people misread off a projector. */
export const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const CODE_LENGTH = 6;

export const CHAT_MAX_LENGTH = 140;

/** Per-socket token bucket for commands and chat: burst and refill per second. */
export const RATE_BURST = 12;
export const RATE_REFILL_MS = 1_000;
export const RATE_REFILL_TOKENS = 4;

/**
 * Canvas frames get their own, far larger budget. The drawer sends ~25 a second
 * by design; sharing the command bucket silently ate most of them and watchers
 * saw a broken drawing.
 */
export const CANVAS_BURST = 90;
export const CANVAS_REFILL_TOKENS = 45;
