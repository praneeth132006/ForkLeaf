// @vitest-environment jsdom
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { EditorStatusBar, type EditorStatusBarProps } from "./EditorStatusBar";

afterEach(cleanup);

function renderBar(over: Partial<EditorStatusBarProps> = {}) {
  const props = {
    sync: {
      status: "local",
      pendingCount: 0,
      blockedCount: 0,
      conflicts: [],
      lastError: null,
      lastErrorCode: null,
      lastErrorDetail: null,
      lastSyncedAt: null,
      mode: "auto",
    },
    workspace: null,
    notePath: null,
    cursor: null,
    words: 0,
    syncPreference: { mode: "auto" },
    onSyncModeChange: vi.fn(),
    onSyncNow: vi.fn(),
    onShowConflicts: vi.fn(),
    onSwitchBranch: vi.fn(),
    onPropose: vi.fn(),
    onSignIn: vi.fn(),
    onDiscardChange: vi.fn(),
    onShrinkChange: vi.fn(),
    onLocateChange: vi.fn(),
    ...over,
  } as unknown as EditorStatusBarProps;
  const view = render(<EditorStatusBar {...props} />);
  return { props, ...view };
}

const DEEP =
  "PRACTICAL ETHICAL HACKING/18. Finding and exploiting web vulnerabilities/18.6 Authentication attacks/18.6.1-brute-force.md";

describe("the status bar", () => {
  it("no longer carries the AI assistant button, which lives in help", () => {
    renderBar({ notePath: DEEP });
    expect(screen.queryByRole("button", { name: /Connect AI assistant/ })).toBeNull();
  });

  it("never says saved while a note could not be stored", () => {
    renderBar({ unsaved: 1 });
    expect(screen.getByText(/1 note is not saved/)).toBeTruthy();
    expect(screen.queryByText(/^Saved/)).toBeNull();
  });

  it("does not talk about pushing in a notebook that only lives here", () => {
    renderBar({
      workspace: { isLocal: true, repo: {} } as never,
      sync: { status: "pending", pendingCount: 2, conflicts: [], mode: "auto" } as never,
    });
    expect(screen.getByText("Saved on this device, not backed up")).toBeTruthy();
    expect(screen.queryByText(/push/)).toBeNull();
  });

  it("stays one line tall however long the path is", () => {
    const { container } = renderBar({ notePath: DEEP, words: 22 });
    const footer = container.querySelector("footer")!;

    expect(footer.className).toContain("h-8");
    expect(footer.className).toContain("overflow-x-clip");
    // Never both axes: the sync panel and menus open upward out of the bar.
    expect(footer.className).not.toContain("overflow-hidden");
    expect(footer.className).toContain("whitespace-nowrap");
  });

  it("gives the path a fixed allowance and the whole path as its title", () => {
    renderBar({ notePath: DEEP });
    const path = screen.getByTitle(DEEP);

    expect(path.className).toContain("fl-marquee");
    expect(path.className).toMatch(/max-w-\[/);
  });
});

describe("the flashcards count", () => {
  it("says how many cards are waiting, and starts studying when clicked", () => {
    const onStudy = vi.fn();
    renderBar({ dueCards: 12, onStudy });
    fireEvent.click(screen.getByRole("button", { name: /12 cards to study/ }));
    expect(onStudy).toHaveBeenCalledOnce();
  });

  it("says nothing when nothing is due, or while still counting", () => {
    renderBar({ dueCards: 0, onStudy: vi.fn() });
    expect(screen.queryByRole("button", { name: /to study/ })).toBeNull();
    cleanup();
    renderBar({ dueCards: null, onStudy: vi.fn() });
    expect(screen.queryByRole("button", { name: /to study/ })).toBeNull();
  });
});
