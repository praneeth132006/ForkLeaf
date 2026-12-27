// @vitest-environment jsdom
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { dailyNotePath, isTemplatePath } from "@/lib/templates";
import { resizesPictures } from "@/lib/resize-pictures";
import { SettingsDialog } from "./SettingsDialog";

beforeEach(() => window.localStorage.clear());
afterEach(cleanup);

describe("SettingsDialog", () => {
  it("changes sizes, switches and folders straight away", () => {
    const toggle = vi.fn();
    render(
      <SettingsDialog
        onClose={() => {}}
        spelling={{ on: true, toggle }}
        glossary={{ on: false, toggle: () => {} }}
        pdf={{
          placement: "document",
          options: [{ value: "document", label: "In place of the note" }],
          choose: () => {},
          following: true,
          setFollowing: () => {},
        }}
        folders={["", "Daily", "Skeletons"]}
        onErase={() => {}}
      />,
    );
    fireEvent.change(screen.getByLabelText("Size of the writing"), { target: { value: "larger" } });
    expect(document.documentElement.dataset.textSize).toBe("larger");
    expect(window.localStorage.getItem("forkleaf:text-size")).toBe("larger");

    fireEvent.change(screen.getByLabelText("Hide side columns until the mouse reaches the edge"), {
      target: { value: "both" },
    });
    expect(window.localStorage.getItem("forkleaf:edge-columns")).toBe("both");

    fireEvent.click(screen.getByLabelText("Underline misspelt English words"));
    expect(toggle).toHaveBeenCalled();

    const resize = screen.getByLabelText<HTMLInputElement>(/Resize pictures that are too big/);
    expect(resize.checked).toBe(true);
    fireEvent.click(resize);
    expect(resize.checked).toBe(false);
    expect(resizesPictures()).toBe(false);

    fireEvent.change(screen.getByLabelText("Folder for templates"), {
      target: { value: "Skeletons" },
    });
    expect(isTemplatePath("Skeletons/meeting.md")).toBe(true);
    expect(isTemplatePath("templates/meeting.md")).toBe(false);

    fireEvent.change(screen.getByLabelText("Folder for daily notes and reviews"), {
      target: { value: "Daily" },
    });
    expect(dailyNotePath(new Date(2026, 0, 2))).toBe("Daily/2026-01-02.md");
  });
});
