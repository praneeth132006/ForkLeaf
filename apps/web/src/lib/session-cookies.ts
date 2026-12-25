/** Names only, so the proxy can look for a sign-in without opening one. */
export const HOST_PREFIX = process.env.NODE_ENV === "production" ? "__Host-" : "";
export const ACTIVE_COOKIE = `${HOST_PREFIX}forkleaf_active`;
