// @vitest-environment jsdom
import { afterEach, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { SealedNotesContext, SealedNotice } from "./SealedNotice";

afterEach(cleanup);

it("says how many encrypted notes were left out", async () => {
  render(
    <SealedNotesContext.Provider value={async () => 2}>
      <SealedNotice left="compared" />
    </SealedNotesContext.Provider>,
  );
  expect((await screen.findByRole("note")).textContent).toBe(
    "2 encrypted notes were not compared.",
  );
});
