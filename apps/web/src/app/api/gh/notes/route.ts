import { type NextRequest } from "next/server";
import { MAX_BLOBS } from "@forkleaf/github-client";
import { ApiError, handle, readRepoRefFromBody, requireClient } from "@/lib/api-helpers";
import { enforceRateLimit } from "@/lib/rate-limit";

const SHA = /^[0-9a-f]{40,64}$/;

/**
 * Many notes in one request, by the blob the file tree named for each.
 *
 * What fills a new device with the whole notebook, so searching it does not
 * depend on which notes were opened there. A POST because the list is long; it
 * changes nothing.
 */
export async function POST(request: NextRequest) {
  return handle(async () => {
    const { client } = await requireClient();
    await enforceRateLimit(request, { name: "notes-read", limit: 300, windowMs: 5 * 60_000 });

    const body = ((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>;
    const repo = readRepoRefFromBody(body);
    const { shas } = body;
    if (
      !Array.isArray(shas) ||
      shas.length === 0 ||
      shas.length > MAX_BLOBS ||
      !shas.every((sha): sha is string => typeof sha === "string" && SHA.test(sha))
    ) {
      throw new ApiError(400, "validation", `Ask for 1 to ${MAX_BLOBS} notes by their SHA.`);
    }
    return { texts: await client.readBlobs(repo, shas) };
  });
}
