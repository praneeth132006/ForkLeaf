import { NextResponse, type NextRequest } from "next/server";
import { GitHubClient } from "@forkleaf/github-client";
import { appBaseUrl, appUrl, safeReturnPath } from "@/lib/app-url";
import { exchangeCodeForToken } from "@/lib/github-oauth";
import { grantFrom, openPending, sealCode } from "@/lib/mcp-grants";
import { redirectWith } from "@/lib/mcp-oauth";
import {
  consumeDesktopPending,
  consumeMcpPending,
  consumeOAuthState,
  consumeReturnPath,
  setDesktopCode,
  setSessionCookie,
  type SessionPayload,
  githubOAuthConfigured,
} from "@/lib/session";

/**
 * Completes the GitHub OAuth flow.
 *
 * Exchanges the short-lived code for an access token, verifies the CSRF state,
 * and stores the token in an encrypted httpOnly cookie. The token is never sent
 * to the browser, and never appears in a URL or a redirect.
 */
export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const oauthError = url.searchParams.get("error");

  // Always this deployment's own origin — never one derived from a request
  // header, which is what makes this redirect safe to hand a user.
  const home = appUrl(request, "/");

  // The user pressed "Cancel" on GitHub's consent screen.
  if (oauthError) {
    // Cancelled while connecting an assistant: the assistant is told, rather
    // than the person being left on ForkLeaf's home page wondering.
    const pending = await openPending(await consumeMcpPending());
    if (pending && pending.oauthState === state) {
      return NextResponse.redirect(
        redirectWith(pending.redirectUri, { error: "access_denied", state: pending.state }),
      );
    }
    return NextResponse.redirect(withError(home, "access_denied"));
  }

  if (!githubOAuthConfigured()) {
    return NextResponse.redirect(withError(home, "oauth_not_configured"));
  }

  // Verify before doing anything else: this is the login-CSRF defence.
  if (!(await consumeOAuthState(state))) {
    return NextResponse.redirect(withError(home, "invalid_state"));
  }

  if (!code) {
    return NextResponse.redirect(withError(home, "missing_code"));
  }

  try {
    const grant = await exchangeCodeForToken(
      code,
      appUrl(request, "/api/auth/callback").toString(),
    );

    // Confirm the token works and capture the profile in one call.
    const client = new GitHubClient({ token: grant.token });
    const user = await client.getAuthenticatedUser();

    // Connecting an AI assistant, not signing in: the grant goes to the
    // assistant as an authorisation code, and this browser's own session is
    // left exactly as it was. Matched on the state, so a request abandoned
    // earlier can never capture a later, ordinary sign-in.
    const pending = await openPending(await consumeMcpPending());
    if (pending && pending.oauthState === state) {
      if (pending.target.login !== user.login) {
        return NextResponse.redirect(
          redirectWith(pending.redirectUri, {
            error: "access_denied",
            error_description: `GitHub signed in as ${user.login}, but the notebook was chosen by ${pending.target.login}.`,
            state: pending.state,
          }),
        );
      }
      const code = await sealCode({
        clientId: pending.clientId,
        redirectUri: pending.redirectUri,
        codeChallenge: pending.codeChallenge,
        grant: grantFrom(grant),
        target: pending.target,
      });
      return NextResponse.redirect(
        redirectWith(pending.redirectUri, {
          code,
          state: pending.state,
          iss: appBaseUrl(request).origin,
        }),
      );
    }

    /**
     * The refresh token is kept, not discarded.
     *
     * ForkLeaf is a GitHub App, and a GitHub App's user token expires eight
     * hours after this moment. Storing only the access token — which is what
     * this did — meant every session was over by the same afternoon it began,
     * with a thirty-day cookie still insisting otherwise. The refresh token
     * GitHub hands over alongside it is good for six months, and is the entire
     * reason nobody should have to sign in twice in a day.
     */
    const session: SessionPayload = {
      token: grant.token,
      scopes: grant.scopes,
      ...(grant.expiresAt !== undefined ? { expiresAt: grant.expiresAt } : {}),
      ...(grant.refreshToken !== undefined ? { refreshToken: grant.refreshToken } : {}),
      ...(grant.refreshExpiresAt !== undefined ? { refreshExpiresAt: grant.refreshExpiresAt } : {}),
      user: {
        id: user.id,
        login: user.login,
        name: user.name,
        avatarUrl: user.avatar_url,
      },
    };

    // Started by the desktop app: the sign-in is for it, and this browser's
    // own session is left as it was.
    const challenge = await consumeDesktopPending(state);
    if (challenge) {
      await consumeReturnPath();
      await setDesktopCode(session, challenge);
      return NextResponse.redirect(appUrl(request, "/desktop/signed-in"));
    }

    await setSessionCookie(session);

    // Back where the sign-in was started from, when it was started somewhere
    // specific — signing in again because a token expired should return to the
    // note that was open, not to a dashboard.
    //
    // Otherwise the dashboard, not the editor: a fresh sign-in has no
    // repository chosen yet, and dropping someone into an empty editor is how
    // the repo choice used to get made silently on their behalf.
    //
    // Re-checked on the way out as well as on the way in: a cookie is not a
    // safer source of a redirect target than a query string is.
    const back = safeReturnPath(await consumeReturnPath());
    return NextResponse.redirect(appUrl(request, back ?? "/dashboard"));
  } catch (error) {
    console.error("[forkleaf] OAuth callback failed:", error);
    return NextResponse.redirect(withError(home, "exchange_failed"));
  }
}

function withError(url: URL, code: string): URL {
  const next = new URL(url);
  next.searchParams.set("error", code);
  return next;
}
