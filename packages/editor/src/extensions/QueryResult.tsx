import { useCallback, useEffect, useState } from "react";

/** Answers a ```dataview block from the notes, which only the app can see. */
export interface QueryBridge {
  run: (query: string) => Promise<{
    columns: string[];
    rows: { path: string; title: string; cells: string[] }[];
    total: number;
  }>;
  open: (path: string) => void;
}

type State =
  | { kind: "loading" }
  | { kind: "problem"; message: string }
  | { kind: "done"; result: Awaited<ReturnType<QueryBridge["run"]>> };

/** What a query finds, under the query. Nothing here is written into the note. */
export function QueryResult({ query, bridge }: { query: string; bridge: QueryBridge }) {
  const [state, setState] = useState<State>({ kind: "loading" });
  const { run } = bridge;

  const read = useCallback(
    async (live: () => boolean) => {
      try {
        const result = await run(query);
        if (live()) setState({ kind: "done", result });
      } catch (error) {
        if (live())
          setState({
            kind: "problem",
            message: error instanceof Error ? error.message : "The notes could not be read.",
          });
      }
    },
    [query, run],
  );

  useEffect(() => {
    let current = true;
    // Not on every key while the query is being typed.
    const timer = setTimeout(() => void read(() => current), 350);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [read]);

  const cell = "border-t border-[var(--fl-border)] px-3 py-1.5 text-left align-top";
  return (
    <div
      contentEditable={false}
      className="overflow-x-auto border-t border-[var(--fl-border)] bg-[var(--fl-surface)] font-sans text-[13px] text-[var(--fl-text)]"
    >
      {state.kind === "loading" && <p className="px-3 py-2 text-[var(--fl-muted)]">Reading…</p>}
      {state.kind === "problem" && (
        <p role="status" className="px-3 py-2">
          {state.message}
        </p>
      )}
      {state.kind === "done" && (
        <>
          <table className="w-full border-collapse">
            <thead>
              <tr>
                {["Note", ...state.result.columns].map((column, index) => (
                  <th key={index} scope="col" className="px-3 py-1.5 text-left font-medium">
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {state.result.rows.map((row, index) => (
                <tr key={index}>
                  <td className={cell}>
                    <button
                      type="button"
                      onClick={() => bridge.open(row.path)}
                      className="text-left text-[var(--fl-accent)] underline-offset-2 hover:underline"
                    >
                      {row.title}
                    </button>
                  </td>
                  {row.cells.map((value, at) => (
                    <td key={at} className={cell}>
                      {value}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <div className="flex items-center gap-3 border-t border-[var(--fl-border)] px-3 py-1.5 text-[12px] text-[var(--fl-muted)]">
            <span>
              {state.result.total === 0
                ? "No note matches."
                : state.result.rows.length < state.result.total
                  ? `${state.result.rows.length} of ${state.result.total}`
                  : `${state.result.total} found`}
            </span>
            <button
              type="button"
              onClick={() => void read(() => true)}
              className="underline underline-offset-2 hover:text-[var(--fl-text)]"
            >
              Refresh
            </button>
          </div>
        </>
      )}
    </div>
  );
}
