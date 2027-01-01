import { createHash } from "node:crypto";
import { type NextRequest } from "next/server";
import { ApiError, assertName, handle, requireClient } from "@/lib/api-helpers";
import { getLiveSession } from "@/lib/session";
import { sharedStore } from "@/lib/shared-store";
import { activityKey, readActivity } from "@/lib/live-activity";

/**
 * What has happened in a repository's conversations since a version.
 *
 * A short question, asked every few seconds, rather than a stream held open.
 * A serverless host charges for the server's memory for as long as any request
 * is in flight, including the time it spends waiting, so a stream cost the
 * same as a server running all day for each tab. This is over in milliseconds.
 *
 * Open to anybody who can read the repository and to nobody else, since the
 * entries name discussions and quote the start of messages. GitHub is asked
 * about that once every few minutes, as it was once per stream; otherwise only
 * the shared activity log is read, so asking costs no API quota.
 *
 * 204 when this server has no webhook secret, which tells the browser to stop
 * asking and go back to its slower timers. A page from before this change
 * opens an EventSource here; JSON is not an event stream, so it gives up and
 * does the same.
 */

export const maxDuration = 15;

/** How long GitHub's "yes, they can read it" is believed. */
const ACCESS_MS = 5 * 60_000;
const MAX_ACCESS = 5_000;
const access = new Map<string, number>();

/** Bounded: expired answers go first, then all of them. */
function rememberAccess(key: string): void {
  const now = Date.now();
  if (access.size >= MAX_ACCESS) {
    for (const [known, until] of access) if (until <= now) access.delete(known);
    if (access.size >= MAX_ACCESS) access.clear();
  }
  access.set(key, now + ACCESS_MS);
}

export async function GET(request: NextRequest) {
  // Before the session: a server without webhooks has nothing to look up.
  if (!process.env.GITHUB_WEBHOOK_SECRET) return new Response(null, { status: 204 });

  return handle(async () => {
    const params = new URL(request.url).searchParams;
    const owner = assertName(params.get("owner") ?? "", "owner");
    const repo = assertName(params.get("repo") ?? "", "repository");
    const asked = params.get("since");
    const since = asked !== null && /^\d{1,12}$/.test(asked) ? Number(asked) : null;

    const session = await getLiveSession();
    if (!session) throw new ApiError(401, "unauthorized", "Sign in with GitHub to continue.");

    const log = activityKey(owner, repo);
    // By token, not by login: one person's two sign-ins can differ in what
    // they may read. Hashed, so no token is kept in memory.
    const reader = `${createHash("sha256").update(session.token).digest("hex")}:${log}`;
    if ((access.get(reader) ?? 0) <= Date.now()) {
      const { client } = await requireClient();
      const found = await client.getRepo(owner, repo);
      if (!found) throw new ApiError(404, "not-found", "That repository is not one you can read.");
      rememberAccess(reader);
    }

    return readActivity(sharedStore(), log, since);
  });
}
