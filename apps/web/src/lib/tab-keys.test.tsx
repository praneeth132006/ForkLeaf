// @vitest-environment jsdom
import React, { useState } from "react";
import { afterEach, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { tabKeys, tabStop } from "./tab-keys";

afterEach(cleanup);

function Tabs() {
  const [chosen, choose] = useState("One");
  return (
    <div role="tablist" onKeyDown={tabKeys}>
      {["One", "Two", "Three"].map((name) => (
        <button
          key={name}
          role="tab"
          aria-selected={chosen === name}
          tabIndex={tabStop(chosen === name)}
          onClick={() => choose(name)}
        >
          {name}
        </button>
      ))}
    </div>
  );
}

it("moves and chooses with the arrows, and wraps", () => {
  render(<Tabs />);
  screen.getByText("One").focus();
  const press = (key: string) => fireEvent.keyDown(document.activeElement!, { key });
  press("ArrowRight");
  expect(screen.getByRole("tab", { selected: true }).textContent).toBe("Two");
  expect(document.activeElement).toBe(screen.getByText("Two"));
  press("End");
  press("ArrowRight");
  expect(screen.getByRole("tab", { selected: true }).textContent).toBe("One");
  expect(screen.getAllByRole("tab").filter((tab) => tab.tabIndex === 0)).toHaveLength(1);
});
