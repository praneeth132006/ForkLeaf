// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { RemotePicturesBar } from "./RemotePicturesBar";

afterEach(cleanup);

it("names the site and offers copies only when they can be fetched", () => {
  const onShow = vi.fn();
  render(<RemotePicturesBar hosts={["a.example"]} count={1} onShow={onShow} onAlways={vi.fn()} />);
  expect(screen.getByRole("region").textContent).toContain("1 picture is on a.example");
  expect(screen.queryByRole("button", { name: /Save copies/ })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Show" }));
  expect(onShow).toHaveBeenCalled();
});
