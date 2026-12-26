/** Canonical links, so a repository move is a one-line change. */
export const REPO_URL = "https://github.com/praneeth132006/ForkLeaf";
export const ISSUES_URL = `${REPO_URL}/issues`;
export const LICENSE_URL = `${REPO_URL}/blob/main/LICENSE`;
export const CONTRIBUTING_URL = `${REPO_URL}/blob/main/CONTRIBUTING.md`;
export const SECURITY_URL = `${REPO_URL}/blob/main/SECURITY.md`;
export const ARCHITECTURE_URL = `${REPO_URL}/blob/main/docs/architecture.md`;
export const SPONSOR_URL = `https://github.com/sponsors/praneeth132006`;

/**
 * Where to write when something is wrong.
 *
 * The same address the legal pages give, on purpose: one inbox that answers
 * for the whole project is easier to trust than three that each answer for a
 * corner of it, and a support address nobody watches is worse than none.
 */
export const SUPPORT_EMAIL = "support@forkleaf.in";

/**
 * A pre-addressed message, so writing in is one click rather than a copy, a
 * paste and a subject line somebody has to invent.
 */
export const SUPPORT_MAILTO = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(
  "ForkLeaf support",
)}`;

/**
 * Where a "Sign in" or "Continue with GitHub" button goes: straight to GitHub,
 * asking for the private-and-public repository grant most people want. The
 * `/sign-in` page is still there for the cases that need a word of
 * explanation — an expired sign-in, a return path.
 */
export const GITHUB_SIGN_IN_URL = "/api/auth/github";

/** The same, for somebody who wants private repositories kept out of reach. */
export const GITHUB_PUBLIC_SIGN_IN_URL = "/api/auth/github?access=public";

/**
 * "Switch account", for somebody who keeps work notes and personal notes in
 * two different GitHub accounts.
 *
 * Signing out and back in does not do it: GitHub still has a session and
 * ForkLeaf is already authorised, so the round trip completes without a single
 * screen and returns the account you were trying to leave. `switch=1` asks
 * GitHub for its account picker on the way through.
 */
export const GITHUB_SWITCH_ACCOUNT_URL = "/api/auth/github?switch=1";
