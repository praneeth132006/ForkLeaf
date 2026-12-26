import { NextResponse, type NextRequest } from "next/server";
import { appUrl, safeReturnPath } from "@/lib/app-url";
import { clientKey } from "@/lib/rate-limit";
import { sharedStore } from "@/lib/shared-store";
import {
  createOAuthState,
  githubOAuthConfigured,
  setDesktopPending,
  setReturnPath,
} from "@/lib/session";

/**
 * Starts the GitHub OAuth flow.
 *
 * There are two honest scopes to offer, and the caller picks with `?access=`.
 *
 * `repo` is the default, because notes usually belong in a private repository
 * and it is the narrowest classic scope that can write to one. It is also
 * broad: it covers every repository the account can reach, which is a lot to
 * hand over to a notes app.
 *
 * `public_repo` is the alternative for somebody who is only ever going to keep
 * public notes. It cannot touch a private repository at all, which is the
 * point — an app that cannot read your private code cannot leak it.
 *
 * Nothing else is asked for, and in particular not `read:user`. It used to be
 * in this list to get the name and avatar in the sidebar, but `GET /user`
 * returns those to any authenticated token; the only thing the scope added was
 * a second block on GitHub's consent screen saying the app can "read your
 * private profile information", which it neither needs nor wants. A permission
 * requested for a reason that does not survive being written down is a
 * permission to drop.
 *
 * What is genuinely not on offer is per-repository selection: classic OAuth
 * scopes have no such thing, and pretending otherwise in the UI would be worse
 * than saying so. The narrower `public_repo` grant is offered instead, from
 * the home page's ownership section and the documentation.
 */

/** The scopes this route will ask for, by the name the UI uses. */
const SCOPES: Record<string, string> = {
  // Everything, private repositories included.
  all: "repo",
  // Public repositories only.
  public: "public_repo",
};
export async function GET(request: NextRequest) {
  if (!githubOAuthConfigured()) {
    return NextResponse.redirect(appUrl(request, "/?error=oauth_not_configured"));
  }

  // Starting a sign-in is cheap for the client and not free for us: each one
  // sets a cookie and sends someone to GitHub. Bounded so a script cannot use
  // the route as a redirector or a cookie firehose.
  if (await tooManySignInAttempts(request)) {
    return NextResponse.redirect(appUrl(request, "/?error=too_many_attempts"));
  }

  const state = await createOAuthState();

  // Where to land afterwards. Somebody whose token expired mid-sentence is
  // signing in *from* the editor, and finishing on the dashboard with their
  // note nowhere in sight reads as though the sign-in went somewhere else.
  // Validated here, so nothing but a path on this deployment can be stored.
  await setReturnPath(safeReturnPath(new URL(request.url).searchParams.get("next")));

  // The desktop app signs in through this browser and sends the hash of a
  // secret it kept. See `openDesktopCode`.
  const desktop = new URL(request.url).searchParams.get("desktop");
  if (desktop && /^[A-Za-z0-9_-]{43}$/.test(desktop)) await setDesktopPending(state, desktop);

  const authorize = new URL("https://github.com/login/oauth/authorize");
  authorize.searchParams.set("client_id", process.env.GITHUB_OAUTH_CLIENT_ID!);
  authorize.searchParams.set("redirect_uri", appUrl(request, "/api/auth/callback").toString());
  // An allowlist, not a pass-through: this value ends up in the authorisation
  // request, and a scope taken from the query string unchecked is a way to ask
  // somebody to grant something they were never shown.
  const requested = new URL(request.url).searchParams.get("access") ?? "all";
  authorize.searchParams.set("scope", SCOPES[requested] ?? SCOPES.all!);
  authorize.searchParams.set("state", state);

  /**
   * "Switch account", which is a different errand from "sign in".
   *
   * GitHub remembers who you are, and ForkLeaf is already authorised, so the
   * ordinary flow goes through without a single screen — which is right the
   * day you are one person and wrong the day you keep work and personal notes
   * in two accounts: signing out and back in lands you in the account you were
   * trying to leave. `prompt=select_account` makes GitHub show the picker even
   * when a session is already open, which is the only part of this choice that
   * is ours to ask for. Not on by default: nobody with one account wants a
   * chooser between them and their notes.
   */
  if (new URL(request.url).searchParams.get("switch") === "1") {
    authorize.searchParams.set("prompt", "select_account");
  }

  return NextResponse.redirect(authorize);
}

/** Sign-in starts per client per minute, counted across instances. */
const ATTEMPT_LIMIT = 10;
const ATTEMPT_WINDOW_MS = 60_000;

async function tooManySignInAttempts(request: NextRequest): Promise<boolean> {
  const { count } = await sharedStore().hit(`sign-in:${clientKey(request)}`, ATTEMPT_WINDOW_MS);
  return count > ATTEMPT_LIMIT;
}
