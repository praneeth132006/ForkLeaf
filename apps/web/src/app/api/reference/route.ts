import { type NextRequest } from "next/server";
import { ApiError, handle } from "@/lib/api-helpers";
import { readDoi } from "@/lib/bibliography";
import { enforceRateLimit } from "@/lib/rate-limit";
import { assertPublicUrl, fetchPublic } from "@/lib/safe-fetch";
import { getSession } from "@/lib/session";

/**
 * A reference by its DOI, as BibTeX.
 *
 * doi.org hands the question on to whoever registered the paper. It is asked
 * from here, so they see this server and the DOI, and not the reader. Only
 * ever when somebody presses Look up.
 */

const TIMEOUT_MS = 10_000;
const MAX_LENGTH = 40_000;
const MAX_REDIRECTS = 4;
const RATE_LIMIT = { name: "reference", limit: 40, windowMs: 5 * 60_000 };

const UNREACHABLE = "That reference could not be looked up just now. Try again in a minute.";

export async function GET(request: NextRequest) {
  return handle(async () => {
    if (!(await getSession())) throw new ApiError(401, "unauthorized", "Sign in to look it up.");
    await enforceRateLimit(request, RATE_LIMIT);

    const doi = readDoi(new URL(request.url).searchParams.get("doi") ?? "");
    if (!doi) throw new ApiError(400, "validation", "A DOI looks like 10.1038/nature12373.");

    const signal = AbortSignal.timeout(TIMEOUT_MS);
    let url = new URL(`https://doi.org/${doi.split("/").map(encodeURIComponent).join("/")}`);
    for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
      const response = await fetchPublic(url, {
        signal,
        redirect: "manual",
        headers: {
          "user-agent": "ForkLeaf/1.0 (+https://github.com/praneeth132006/ForkLeaf)",
          accept: "application/x-bibtex",
        },
      }).catch(() => {
        throw new ApiError(502, "unreachable", UNREACHABLE);
      });

      const next = response.headers.get("location");
      if (response.status >= 300 && response.status < 400 && next) {
        // Checked again at each step, so a redirect cannot lead inside.
        url = await assertPublicUrl(new URL(next, url).toString()).catch(() => {
          throw new ApiError(502, "unreachable", UNREACHABLE);
        });
        continue;
      }
      if (response.status === 404) {
        throw new ApiError(404, "not-found", "Nobody has registered that DOI. Check it for typos.");
      }
      const text = response.ok ? (await response.text()).slice(0, MAX_LENGTH) : "";
      if (/^\s*@\w+\s*\{/.test(text)) return { bibtex: text.trim() };
      break;
    }
    throw new ApiError(502, "unreachable", UNREACHABLE);
  });
}
