import { type NextRequest } from "next/server";
import { ApiError, handle } from "@/lib/api-helpers";
import { openDesktopCode, setSessionCookie } from "@/lib/session";

/**
 * Finishes a desktop sign-in.
 *
 * The app sends the code its browser handed over and the secret it kept, and
 * gets the session cookie. The code alone is worth nothing.
 */
export async function POST(request: NextRequest) {
  return handle(async () => {
    const body = (await request.json().catch(() => null)) as {
      code?: unknown;
      verifier?: unknown;
    } | null;
    const { code, verifier } = body ?? {};
    const session =
      typeof code === "string" && typeof verifier === "string"
        ? await openDesktopCode(code, verifier)
        : null;
    if (!session) {
      throw new ApiError(400, "validation", "That sign-in has expired. Start again from the app.");
    }

    await setSessionCookie(session);
    return { ok: true };
  });
}
