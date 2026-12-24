import "server-only";
import { EncryptJWT, jwtDecrypt } from "jose";
import { cookies } from "next/headers";
import type { SessionUser } from "@forkleaf/types";
import { refreshUserToken, TokenRefused } from "@/lib/github-oauth";

/**
 * Server-side session handling.
 *
 * The GitHub access token is the whole security story of this app: it can read
 * and write every repository the user granted. So it is never sent to the
 * browser. It is encrypted (JWE, A256GCM) into an httpOnly cookie that only the
 * server can open, and every GitHub call is proxied through our own routes.
 *
 * A token in localStorage — the usual shortcut — would be readable by any
 * script that ever runs on the page.
 */

/**
 * One sign-in per cookie, and a pointer at the one in use.
 *
 * There used to be a single `forkleaf_session`, which made "signed in" and
 * "signed in as" the same fact and meant a second account could only ever
 * arrive by evicting the first. Somebody who keeps work notes and personal
 * notes in two GitHub accounts does not have one sign-in; they have two, and
 * one of them is in front.
 *
 * So each account's sealed session lives in its own cookie, named for the
 * GitHub account id, and a separate pointer says which is active. Separate
 * cookies rather than one carrying a list: a sealed session is the better part
 * of a kilobyte, three of them in one cookie would crowd the 4 KB a browser
 * promises to keep, and a renewal would have to rewrite every account's token
 * to save one of them.
 *
 * The id in the name is GitHub's own numeric account id — never the login,
 * which a person can change, and which would make the cookie a place a
 * username is quietly stored.
 */
/**
 * Secure, and therefore `__Host-`.
 *
 * Every cookie here qualifies for the prefix already — `Path=/`, no `Domain`,
 * `Secure` in production — and without it that was worth nothing, because the
 * qualifying is not what a browser enforces. The prefix is.
 *
 * What it buys is protection from the site's own neighbours. A cookie with no
 * `Domain` is host-only *when this server writes it*; anything able to answer
 * for a sibling name — a forgotten subdomain, a dangling CNAME, a scripting
 * bug on a docs or status host, a plain-http subdomain on a shared network —
 * can set `forkleaf_active` and `forkleaf_acct_<id>` for `.the-domain`, and
 * the browser will send those to this origin alongside the real ones. The
 * attacker seals nothing and forges nothing: they sign in as themselves,
 * copy their own perfectly valid cookies, and plant them. The victim then
 * reads and writes notes inside the attacker's repository, believing it is
 * theirs. That is session fixation, and the whole of it is reachable from any
 * subdomain.
 *
 * `__Host-` ends it at the browser: a `Set-Cookie` for such a name is refused
 * outright if it carries a `Domain`, or a `Path` other than `/`, or no
 * `Secure`. A sibling host cannot write one at all.
 *
 * The prefix is tied to `Secure` because the browser ties them: without that
 * attribute the cookie is rejected, so a development server on plain http —
 * `http://192.168.1.5:3000` from a phone, which is how the installed app gets
 * tested — would not be able to sign in at all. Development keeps the bare
 * names; production, which is the only place this attack exists, gets the
 * prefix.
 */
const SECURE_COOKIES = process.env.NODE_ENV === "production";
const HOST_PREFIX = SECURE_COOKIES ? "__Host-" : "";

const ACCOUNT_PREFIX = `${HOST_PREFIX}forkleaf_acct_`;
const ACTIVE_COOKIE = `${HOST_PREFIX}forkleaf_active`;

/**
 * How many account cookies are opened before this stops counting.
 *
 * Opening one is an AES-GCM decrypt, and the loop below used to run once for
 * every cookie whose name began with the prefix — a number decided by whoever
 * sent the request. A browser will hold dozens per origin and a crafted
 * request can carry far more, so a signed-out stranger could spend this
 * server's CPU by the kilobyte. Nobody is signed in to six GitHub accounts in
 * one browser.
 */
const MAX_ACCOUNTS = 6;

/**
 * The single-session cookie that came before this, no longer read.
 *
 * It was read for one reason — so nobody signed in on upgrade day had to sign
 * in again — and that convenience cannot survive the prefix above. An
 * unprefixed name is exactly what a sibling host is able to write, so a
 * server that still honoured `forkleaf_session` would have closed the front
 * door and left this one open: plant that name instead, and the fixation
 * works unchanged.
 *
 * So it is gone, along with its ended-marker. Deploying this signs everybody
 * out once. That is the whole cost, it is paid a single time, and the thing
 * bought with it is that no cookie this server trusts can be written by
 * anything but this server.
 */

/**
 * Names a sign-in that has ended, by a fingerprint of its token, per account.
 *
 * Ending a session used to mean deleting the session cookie, and that was the
 * cause of "the app on my home screen keeps signing me out". Responses do not
 * arrive in the order their requests were sent. A phone waking the installed
 * app fires a burst of requests at once; one of them renews the eight-hour
 * token and sets a new cookie, while another, sent a moment earlier with the
 * old cookie, finds the old refresh token already spent and deletes the
 * cookie. If that deletion lands second it erases the brand-new, perfectly
 * good session along with the dead one.
 *
 * A marker that names the dead token cannot do that. The browser keeps
 * whichever session cookie it was handed last, and the marker only matches the
 * session it was written about, so a newer sign-in sails straight past it.
 *
 * One marker per account, because one account's token dying says nothing about
 * another's — and a shared marker would have let a burst from one account end
 * the other's session.
 */
const ENDED_PREFIX = `${HOST_PREFIX}forkleaf_ended_`;

const STATE_COOKIE = `${HOST_PREFIX}forkleaf_oauth_state`;
const RETURN_COOKIE = `${HOST_PREFIX}forkleaf_return_to`;
const MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days

export interface SessionPayload {
  token: string;
  user: SessionUser;
  /**
   * What GitHub actually granted, as it reported it back.
   *
   * Kept because it is the only way to tell a "not found" that means *not
   * found* from one that means "you did not give this app access to private
   * repositories". Those two need completely different things said to the
   * person reading them, and guessing between them is how an app ends up
   * telling somebody their repository does not exist.
   */
  scopes?: string[];
  /**
   * Unix seconds when the GitHub token stops working.
   *
   * A GitHub App's user token lasts eight hours, which is shorter than one
   * working day and far shorter than this cookie. Knowing when it runs out is
   * what makes it possible to renew it a minute early instead of finding out
   * from a 401 in the middle of somebody's writing.
   *
   * Absent for a token with no lifetime — an OAuth App, or a GitHub App with
   * token expiration switched off.
   */
  expiresAt?: number;
  /** GitHub's six-month refresh token, if this deployment gets one. */
  refreshToken?: string;
  /** Unix seconds when the refresh token itself expires. */
  refreshExpiresAt?: number;
}

let cachedKey: Uint8Array | null = null;

/**
 * Derives the 256-bit encryption key from SESSION_SECRET.
 *
 * Fails loudly rather than falling back to a default: a hardcoded fallback
 * secret would mean anyone could forge a session cookie on every deployment
 * that forgot to set it.
 */
async function encryptionKey(): Promise<Uint8Array> {
  if (cachedKey) return cachedKey;

  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error(
      "SESSION_SECRET must be set to a random string of at least 32 characters. " +
        "Generate one with: openssl rand -base64 32",
    );
  }

  // SHA-256 gives exactly the 32 bytes A256GCM needs, whatever the secret's length.
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret));
  cachedKey = new Uint8Array(digest);
  return cachedKey;
}

/** True when the server is configured for GitHub sign-in. */
export function githubOAuthConfigured(): boolean {
  return Boolean(
    process.env.GITHUB_OAUTH_CLIENT_ID &&
    process.env.GITHUB_OAUTH_CLIENT_SECRET &&
    process.env.SESSION_SECRET,
  );
}

/**
 * What a session cookie says it is.
 *
 * The same key seals the session, MCP access and refresh tokens, and OAuth
 * codes. Each of those carries its purpose and is refused for any other; the
 * session carries one too, so nothing sealed for an assistant — scoped to one
 * notebook — can ever be presented as a session, which reaches every
 * repository the token can.
 *
 * A cookie without a purpose used to be accepted here, for the sessions
 * written before purposes existed. Those are the same cookies the rename
 * above has just stopped reading, so the allowance has no producer left — and
 * an allowance with no producer is only a gap waiting for one. A session now
 * says it is a session.
 */
const SESSION_PURPOSE = "session";

export async function encryptSession(payload: SessionPayload): Promise<string> {
  return new EncryptJWT({ ...payload, purpose: SESSION_PURPOSE })
    .setProtectedHeader({ alg: "dir", enc: "A256GCM" })
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE_SECONDS}s`)
    .encrypt(await encryptionKey());
}

export async function decryptSession(value: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtDecrypt(value, await encryptionKey());
    // Everything the cookie carries, not a hand-picked two.
    //
    // This used to rebuild the session as `{ token, user }`, which quietly
    // dropped every other field on the way out: `scopes` — written at sign-in
    // precisely so a "not found" could be told apart from "you did not grant
    // access to private repositories" — arrived as undefined at both of its
    // readers, and the renewal fields below would have gone the same way.
    if (payload.purpose !== SESSION_PURPOSE) return null;
    const session = payload as unknown as SessionPayload;
    const { token, user } = session;
    if (typeof token !== "string" || !user) return null;

    return {
      token,
      user,
      ...(Array.isArray(session.scopes) ? { scopes: session.scopes } : {}),
      ...(typeof session.expiresAt === "number" ? { expiresAt: session.expiresAt } : {}),
      ...(typeof session.refreshToken === "string" ? { refreshToken: session.refreshToken } : {}),
      ...(typeof session.refreshExpiresAt === "number"
        ? { refreshExpiresAt: session.refreshExpiresAt }
        : {}),
    };
  } catch {
    // Tampered, expired, or encrypted under a rotated secret.
    return null;
  }
}

const cookieOptions = {
  httpOnly: true,
  // Lax rather than Strict so the OAuth redirect back from GitHub still
  // carries the cookie; Strict would drop it on that cross-site navigation.
  sameSite: "lax" as const,
  secure: SECURE_COOKIES,
  path: "/",
};

/**
 * Stores a sign-in and makes it the active one.
 *
 * Both halves on purpose. A sign-in that is stored and not pointed at is a
 * person who pressed "Continue with GitHub" and watched nothing happen, and a
 * renewal writes the account it renewed, which is the active one already — so
 * there is no case where the pointer should stay where it was.
 */
export async function setSessionCookie(payload: SessionPayload): Promise<void> {
  const store = await cookies();
  const id = payload.user.id;

  store.set(accountCookie(id), await encryptSession(payload), {
    ...cookieOptions,
    maxAge: MAX_AGE_SECONDS,
  });
  store.set(ACTIVE_COOKIE, String(id), { ...cookieOptions, maxAge: MAX_AGE_SECONDS });
}

/** The cookie a given account's sealed session lives in. */
function accountCookie(id: number): string {
  return `${ACCOUNT_PREFIX}${id}`;
}

/**
 * Every account signed in on this browser, in no particular order.
 *
 * Sessions that have been ended are left out, so a caller never has to know
 * the marker exists. The legacy cookie counts as one until something rewrites
 * it.
 */
export async function listSessions(): Promise<SessionPayload[]> {
  const store = await cookies();
  const found: SessionPayload[] = [];

  let opened = 0;
  for (const cookie of store.getAll()) {
    if (!cookie.name.startsWith(ACCOUNT_PREFIX)) continue;
    // Counted before the decrypt, so a request carrying a hundred of these
    // pays for six of them and no more.
    if (++opened > MAX_ACCOUNTS) break;
    // The id is in the name, but the session inside is what decides who this
    // is: the name is a label on a sealed envelope, and only the seal is
    // evidence. A renamed cookie therefore proves nothing and changes nothing.
    const session = await openSession(store, cookie.value);
    if (session) found.push(session);
  }

  return found;
}

/** Decrypts one cookie's session, unless that sign-in has ended. */
async function openSession(
  store: Awaited<ReturnType<typeof cookies>>,
  value: string,
): Promise<SessionPayload | null> {
  const session = await decryptSession(value);
  if (!session) return null;
  return (await hasEnded(store, session)) ? null : session;
}

/**
 * Whether this exact sign-in has been ended.
 *
 * Safe to consult at all because a marker holds a fingerprint of one token: it
 * can only ever match the session it was written about, so one left behind
 * cannot end a newer sign-in.
 */
async function hasEnded(
  store: Awaited<ReturnType<typeof cookies>>,
  session: SessionPayload,
): Promise<boolean> {
  const marker = store.get(`${ENDED_PREFIX}${session.user.id}`)?.value;
  if (!marker) return false;

  return marker === (await fingerprint(session.token));
}

/**
 * The sign-in this request is being made as.
 *
 * The pointer decides, and everything else is recovery: a browser that has one
 * sign-in and no pointer is either mid-upgrade from the single-session cookie
 * or has had the pointer expire under it, and in both cases the answer is
 * obvious and refusing to give it would sign somebody out for nothing. With
 * two sessions and no pointer there is no obvious answer, so none is invented
 * — signing in again is a button, and guessing wrong is somebody's work notes
 * opened under their personal account.
 */
export async function getSession(): Promise<SessionPayload | null> {
  const store = await cookies();
  const active = Number(store.get(ACTIVE_COOKIE)?.value);

  if (Number.isSafeInteger(active)) {
    const value = store.get(accountCookie(active))?.value;
    if (value) {
      const session = await openSession(store, value);
      // The pointer is a name, not a credential: a session that has ended, or
      // a cookie that will not open, is not a session because the pointer says
      // so. It is also not a reason to fall back to another account.
      if (session && session.user.id === active) return session;
      return null;
    }
  }

  const sessions = await listSessions();
  return sessions.length === 1 ? sessions[0]! : null;
}

/**
 * Brings one of the signed-in accounts to the front.
 *
 * Refuses an account this browser is not signed in to, which is what keeps
 * this from being a way to point the app at an id and see what happens.
 */
export async function setActiveAccount(id: number): Promise<boolean> {
  const sessions = await listSessions();
  const match = sessions.find((session) => session.user.id === id);
  if (!match) return false;

  const store = await cookies();
  store.set(ACTIVE_COOKIE, String(id), { ...cookieOptions, maxAge: MAX_AGE_SECONDS });
  return true;
}

/** A short, one-way name for a token: enough to recognise it, useless to anyone holding it. */
async function fingerprint(token: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest).slice(0, 16), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}

/**
 * Ends one particular sign-in, without touching any other.
 *
 * For a session GitHub has stopped honouring. A person pressing "Sign out" is
 * different — that is `clearSessionCookie`, which removes whatever is there.
 */
export async function endSession(session: Pick<SessionPayload, "token" | "user">): Promise<void> {
  const store = await cookies();
  store.set(`${ENDED_PREFIX}${session.user.id}`, await fingerprint(session.token), {
    ...cookieOptions,
    maxAge: MAX_AGE_SECONDS,
  });
}

/** Ends whichever sign-in this request was made with. */
export async function endCurrentSession(): Promise<void> {
  const session = await getSession();
  if (session) await endSession(session);
}

/**
 * How early a token is renewed, in seconds.
 *
 * A token that expires "in twenty seconds" is a token that will expire during
 * the request it was about to be used for. The margin also covers clock skew
 * between this server and GitHub's, which is not guaranteed to be zero.
 */
const RENEW_BEFORE_SECONDS = 300;

/**
 * One renewal at a time, per refresh token.
 *
 * Opening a note is a burst of parallel requests — the tree, the file, one call
 * per image — and every one of them passes through here. Without this they
 * would all notice the same expired token at the same moment and each spend
 * the same single-use refresh token; the first would win, and the rest would
 * come back refused, ending the session that was in the middle of being saved.
 *
 * Per instance, which is all that can be promised on serverless. Requests that
 * land on another instance, or after the renewal has finished, are what
 * `renewed` below and the ended-session marker are for.
 */
const renewing = new Map<string, Promise<SessionPayload | null>>();

/**
 * Renewals that have finished, by the refresh token they spent.
 *
 * `renewing` only covers requests that arrive while a renewal is in flight. A
 * request sent with the old cookie just before the new one reached the browser
 * arrives a moment *after*, finds the same expired token, and would spend a
 * refresh token GitHub has already retired — and be refused. Remembering the
 * answer for a few minutes lets that request carry on with the renewed
 * session, and hands the browser the new cookie once more for good measure.
 */
const renewed = new Map<string, { session: SessionPayload; at: number }>();
const RENEWED_FOR_MS = 10 * 60 * 1000;
const RENEWED_MAX = 500;

function rememberRenewal(spent: string, session: SessionPayload): void {
  const now = Date.now();
  for (const [key, entry] of renewed) {
    if (now - entry.at > RENEWED_FOR_MS || renewed.size >= RENEWED_MAX) renewed.delete(key);
  }
  renewed.set(spent, { session, at: now });
}

function recentRenewal(spent: string): SessionPayload | null {
  const entry = renewed.get(spent);
  if (!entry) return null;
  if (Date.now() - entry.at > RENEWED_FOR_MS) {
    renewed.delete(spent);
    return null;
  }
  return entry.session;
}

/** For tests: forget every renewal this instance has seen. */
export function forgetRenewalsForTesting(): void {
  renewing.clear();
  renewed.clear();
}

/** True when the token has expired, or is about to. */
function needsRenewal(session: SessionPayload): boolean {
  if (session.expiresAt === undefined) return false;
  return session.expiresAt - RENEW_BEFORE_SECONDS <= Math.floor(Date.now() / 1000);
}

/**
 * The session, with a working token in it.
 *
 * `getSession` reads the cookie and nothing more, which is right for a page
 * that only wants a name and an avatar. Anything that is about to *call*
 * GitHub wants this instead: a GitHub App's user token lasts eight hours, so
 * the token in a perfectly valid thirty-day cookie is, most of the time, an
 * expired one. Renewing it here is the difference between a sign-in that lasts
 * as long as the cookie says it does and one that ends every working morning.
 *
 * Only safe from a route handler, because it writes the cookie back — and it
 * must write it back, since GitHub retires each refresh token as it is spent.
 */
export async function getLiveSession(): Promise<SessionPayload | null> {
  const session = await getSession();
  if (!session || !needsRenewal(session)) return session;

  // Expired, and nothing to renew it with: an OAuth App token that has been
  // revoked, or a refresh token past its six months. Either way this session
  // is over, and saying so here saves every route behind it a round trip to
  // GitHub to be told the same thing.
  if (!session.refreshToken) {
    await endSession(session);
    return null;
  }

  const already = recentRenewal(session.refreshToken);
  if (already) {
    await setSessionCookie(already);
    return already;
  }

  const inFlight = renewing.get(session.refreshToken);
  if (inFlight) return inFlight;

  const attempt = renew(session).finally(() => {
    renewing.delete(session.refreshToken!);
  });
  renewing.set(session.refreshToken, attempt);

  return attempt;
}

async function renew(session: SessionPayload): Promise<SessionPayload | null> {
  try {
    const grant = await refreshUserToken(session.refreshToken!);

    const next: SessionPayload = {
      ...session,
      token: grant.token,
      // A GitHub App returns no scopes on a renewal; keeping what the sign-in
      // recorded is more honest than replacing it with an empty list.
      ...(grant.scopes.length > 0 ? { scopes: grant.scopes } : {}),
      ...(grant.expiresAt !== undefined ? { expiresAt: grant.expiresAt } : {}),
      ...(grant.refreshToken !== undefined ? { refreshToken: grant.refreshToken } : {}),
      ...(grant.refreshExpiresAt !== undefined ? { refreshExpiresAt: grant.refreshExpiresAt } : {}),
    };

    // Before it is used, not after: the refresh token just spent is now dead,
    // and a renewal whose replacement never reached the cookie has thrown away
    // the session's only way back.
    await setSessionCookie(next);
    rememberRenewal(session.refreshToken!, next);
    return next;
  } catch (error) {
    if (error instanceof TokenRefused) {
      // GitHub will say the same thing next time — the authorisation was
      // revoked, or the refresh token is past its six months. The session is
      // genuinely over.
      console.warn("[forkleaf] GitHub refused to renew the session token:", error.message);
      await endSession(session);
      return null;
    }

    // Could not reach GitHub. That says nothing about whether this session is
    // still good, and signing somebody out over a network blip would be a much
    // worse answer than letting the call they were making fail on its own.
    console.error("[forkleaf] Could not renew the session token:", error);
    return session;
  }
}

/**
 * Signs out — every account, not only the one in front.
 *
 * "Sign out" has meant "this browser is no longer signed in to ForkLeaf" for
 * as long as there has been one, and a second account quietly keeping its
 * token in a cookie afterwards would be a worse surprise than any convenience
 * it bought. Signing out of one account while staying signed in to another is
 * a real thing to want and a different button, which the account menu will
 * grow when there is a menu to grow it in.
 */
export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();

  for (const cookie of store.getAll()) {
    if (cookie.name.startsWith(ACCOUNT_PREFIX)) store.delete(cookie.name);
  }
  store.delete(ACTIVE_COOKIE);
}

// ─── OAuth CSRF state ───────────────────────────────────────────────────────

/**
 * How many sign-in attempts can be in flight at once, and for how long.
 *
 * The cookie used to hold exactly one state, overwritten by every start. That
 * is correct for somebody who presses one button once and comes straight back,
 * and wrong for everybody else: ForkLeaf offers sign-in from the hero, from
 * the nav, from the sidebar and from the editor, so clicking one, thinking
 * better of it, clicking another and finishing the first ended at "that
 * sign-in link expired or did not match". An installed app made it the normal
 * case — github.com is outside the app's scope, so the browser moves the
 * navigation into its own view, which can run the start again and leave the
 * cookie holding a state GitHub was never given.
 *
 * So a few recent attempts are remembered rather than only the last, and any
 * one of them may be the one that comes back. Each is still random, httpOnly,
 * single use and short lived — finishing one clears them all — so the
 * login-CSRF check this exists for is exactly as strong as it was. Four is
 * enough for a person with a busy finger and small enough to stay a cookie.
 *
 * Thirty minutes rather than ten because the round trip is not ours: it runs
 * through signing in to GitHub, two-factor, and sometimes choosing between
 * accounts. Ten minutes was declaring a real sign-in a forgery.
 */
const MAX_PENDING_STATES = 4;
const STATE_TTL_SECONDS = 1_800;

/**
 * Creates the OAuth `state` parameter and stores it in a short-lived cookie.
 *
 * Without this check an attacker can complete the OAuth flow in the victim's
 * browser and silently bind the victim's session to the attacker's GitHub
 * account — a login-CSRF that ends with the victim's notes in someone else's
 * repository.
 */
export async function createOAuthState(): Promise<string> {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  const state = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");

  const store = await cookies();
  const pending = [state, ...readStates(store.get(STATE_COOKIE)?.value)].slice(
    0,
    MAX_PENDING_STATES,
  );
  store.set(STATE_COOKIE, pending.join("."), { ...cookieOptions, maxAge: STATE_TTL_SECONDS });

  return state;
}

/** The states still in flight, newest first. Hex and dots, nothing else. */
function readStates(value: string | undefined): string[] {
  if (!value) return [];
  return value.split(".").filter((state) => /^[0-9a-f]{48}$/.test(state));
}

/**
 * Remembers where to go once GitHub has answered.
 *
 * In a cookie rather than in the `state` parameter or GitHub's `redirect_uri`:
 * the redirect URI has to match what is registered on the OAuth app exactly,
 * and `state` is compared byte for byte as a CSRF token. A cookie keeps the
 * destination on this origin, where it was already checked.
 */
export async function setReturnPath(path: string | null): Promise<void> {
  const store = await cookies();
  if (!path) {
    store.delete(RETURN_COOKIE);
    return;
  }
  store.set(RETURN_COOKIE, path, { ...cookieOptions, maxAge: 600 });
}

/** Reads and clears the remembered destination. Single use, like the state. */
export async function consumeReturnPath(): Promise<string | null> {
  const store = await cookies();
  const value = store.get(RETURN_COOKIE)?.value ?? null;
  store.delete(RETURN_COOKIE);
  return value;
}

/**
 * Verifies and consumes the state parameter. Single use.
 *
 * Any of the attempts still in flight will do — see `MAX_PENDING_STATES` — and
 * all of them are dropped either way, so a state can never be replayed and an
 * abandoned attempt cannot outlive the sign-in that finished.
 */
export async function consumeOAuthState(received: string | null): Promise<boolean> {
  const store = await cookies();
  const pending = readStates(store.get(STATE_COOKIE)?.value);
  store.delete(STATE_COOKIE);

  if (!received) return false;
  // Every candidate is compared, rather than stopping at the first match, so
  // the work does not depend on which attempt came back.
  return pending.reduce((found, state) => timingSafeEqual(state, received) || found, false);
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

// ─── Sealed values for connected assistants ─────────────────────────────────

/**
 * Encrypts a value for one purpose, under the same key as the session.
 *
 * The purpose travels inside the encrypted payload and is checked on the way
 * out, so a value sealed as one thing — a client registration, a code, a
 * token — can never be presented as another, and a session cookie is none of
 * them.
 */
export async function sealValue(
  payload: Record<string, unknown>,
  purpose: string,
  ttlSeconds: number,
): Promise<string> {
  return new EncryptJWT({ ...payload, purpose })
    .setProtectedHeader({ alg: "dir", enc: "A256GCM" })
    .setIssuedAt()
    .setExpirationTime(`${Math.max(1, Math.floor(ttlSeconds))}s`)
    .encrypt(await encryptionKey());
}

/** Opens a sealed value, or null when it is expired, tampered with, or for another purpose. */
export async function openValue<T>(
  value: string | null | undefined,
  purpose: string,
): Promise<T | null> {
  if (!value) return null;
  try {
    const { payload } = await jwtDecrypt(value, await encryptionKey());
    return payload.purpose === purpose ? (payload as unknown as T) : null;
  } catch {
    return null;
  }
}

// ─── Signing in to the desktop app ──────────────────────────────────────────

const DESKTOP_PENDING_COOKIE = `${HOST_PREFIX}forkleaf_desktop_pending`;
const DESKTOP_CODE_COOKIE = `${HOST_PREFIX}forkleaf_desktop_code`;
const DESKTOP_PURPOSE = "desktop-sign-in";
/** Long enough to answer "Open ForkLeaf?", and no longer. */
const DESKTOP_CODE_TTL_SECONDS = 180;

/**
 * Remembers that a sign-in was started by the desktop app.
 *
 * `challenge` is the SHA-256 of a secret only that app holds. It is kept
 * beside the OAuth state it belongs to, so an attempt abandoned in this
 * browser can never claim a later, ordinary sign-in.
 */
export async function setDesktopPending(state: string, challenge: string): Promise<void> {
  const store = await cookies();
  store.set(DESKTOP_PENDING_COOKIE, `${state}.${challenge}`, {
    ...cookieOptions,
    maxAge: STATE_TTL_SECONDS,
  });
}

/** The challenge waiting on this state, or null. Single use. */
export async function consumeDesktopPending(state: string | null): Promise<string | null> {
  const store = await cookies();
  const [pendingState, challenge] = (store.get(DESKTOP_PENDING_COOKIE)?.value ?? "").split(".");
  if (!state || !challenge || pendingState !== state) return null;
  store.delete(DESKTOP_PENDING_COOKIE);
  return challenge;
}

/** Holds a finished sign-in for the app that asked, sealed to its challenge. */
export async function setDesktopCode(session: SessionPayload, challenge: string): Promise<void> {
  const store = await cookies();
  const code = await sealValue({ session, challenge }, DESKTOP_PURPOSE, DESKTOP_CODE_TTL_SECONDS);
  store.set(DESKTOP_CODE_COOKIE, code, { ...cookieOptions, maxAge: DESKTOP_CODE_TTL_SECONDS });
}

export async function readDesktopCode(): Promise<string | null> {
  return (await cookies()).get(DESKTOP_CODE_COOKIE)?.value ?? null;
}

/** The session inside a code, for whoever holds the secret behind it. */
export async function openDesktopCode(
  code: string,
  verifier: string,
): Promise<SessionPayload | null> {
  const sealed = await openValue<{ session: SessionPayload; challenge: string }>(
    code,
    DESKTOP_PURPOSE,
  );
  if (!sealed) return null;
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  const challenge = Buffer.from(digest).toString("base64url");
  return timingSafeEqual(challenge, sealed.challenge) ? sealed.session : null;
}

const MCP_PENDING_COOKIE = `${HOST_PREFIX}forkleaf_mcp_pending`;

/** Keeps an assistant's authorisation request across the round trip to GitHub. */
export async function setMcpPending(value: string): Promise<void> {
  const store = await cookies();
  store.set(MCP_PENDING_COOKIE, value, { ...cookieOptions, maxAge: 600 });
}

/** Reads and clears it. Single use, like the OAuth state. */
export async function consumeMcpPending(): Promise<string | null> {
  const store = await cookies();
  const value = store.get(MCP_PENDING_COOKIE)?.value ?? null;
  if (value) store.delete(MCP_PENDING_COOKIE);
  return value;
}
