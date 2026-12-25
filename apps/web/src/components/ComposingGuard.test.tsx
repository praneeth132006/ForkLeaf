// @vitest-environment jsdom
import React from "react";
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ComposingGuard } from "./ComposingGuard";

afterEach(cleanup);

it("lets Enter through only when no word is being chosen", () => {
  const send = vi.fn();
  render(
    <>
      <ComposingGuard />
      <input aria-label="Name" onKeyDown={send} />
    </>,
  );
  const field = screen.getByLabelText("Name");
  fireEvent.keyDown(field, { key: "Enter", isComposing: true });
  fireEvent.keyDown(field, { key: "Enter", keyCode: 229 });
  expect(send).not.toHaveBeenCalled();
  fireEvent.keyDown(field, { key: "Enter" });
  expect(send).toHaveBeenCalledTimes(1);
});
