/**
 * Username registry. A name is reserved when a token is issued and released
 * when the room holding it is torn down, so a refresh or a dropped connection
 * does not burn the name for the rest of the evening. The client keeps its
 * token, so a returning player never hits /auth again.
 */
export const players = new Set<string>();

export function claimUsername(username: string): boolean {
  const key = username.toLowerCase();
  if (players.has(key)) return false;
  players.add(key);
  return true;
}

export function usernameTaken(username: string): boolean {
  return players.has(username.toLowerCase());
}

export function releaseUsername(username: string): void {
  players.delete(username.toLowerCase());
}
