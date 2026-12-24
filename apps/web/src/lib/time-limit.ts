import { createContext, Script } from "node:vm";

/** Work that was stopped because it had used up its time. */
export class TimeLimitError extends Error {}

/**
 * Runs synchronous work, and stops it if it takes too long.
 *
 * Some routes parse Markdown and diagrams from any public repository, for
 * anybody who asks. A parser can be given a small file it takes minutes to
 * read (a few thousand nested list markers will do it), and nothing else on
 * the server is answered meanwhile. A timer cannot help, because it only fires
 * once the work has finished; V8's own interrupt, which `node:vm` exposes,
 * stops the work itself.
 *
 * `node:vm` is used here for its clock and nothing more. It is not a sandbox,
 * and the function given to it is always this app's own code.
 */
export function withTimeLimit<T>(milliseconds: number, work: () => T): T {
  if (milliseconds < 1) throw new TimeLimitError("Out of time.");
  try {
    return CALL.runInContext(createContext({ work }), {
      timeout: Math.ceil(milliseconds),
    }) as T;
  } catch (error) {
    if ((error as { code?: unknown } | null)?.code === "ERR_SCRIPT_EXECUTION_TIMEOUT") {
      throw new TimeLimitError("Out of time.");
    }
    throw error;
  }
}

const CALL = new Script("work()");

/** One allowance of time shared by several pieces of work in a request. */
export function timeAllowance(milliseconds: number): <T>(work: () => T) => T {
  let left = milliseconds;
  return (work) => {
    const started = performance.now();
    try {
      return withTimeLimit(left, work);
    } finally {
      left -= performance.now() - started;
    }
  };
}
