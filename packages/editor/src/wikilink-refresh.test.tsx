// @vitest-environment jsdom
import React from "react";
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, render, waitFor } from "@testing-library/react";
import { WysiwygEditor } from "./WysiwygEditor";
import type { LinkBridge } from "./links";

afterEach(cleanup);

const knowing = (...names: string[]): LinkBridge => ({
  open: () => undefined,
  resolve: (link) => ({ href: "#", exists: names.includes(link.target), title: link.target }),
});

it("stops calling a link missing once its note is known, without editing the note", async () => {
  const onChange = vi.fn();
  // Ends in a card: a transaction here would add a paragraph and report an edit.
  const value = "See [[Compost]].\n\n```flashcards\nQ :: A\n```\n";
  const view = render(<WysiwygEditor value={value} onChange={onChange} links={knowing()} />);
  const link = () => view.container.querySelector("[data-wikilink]")?.className ?? "";
  await waitFor(() => expect(link()).toContain("fl-wikilink-missing"), { timeout: 4000 });

  view.rerender(<WysiwygEditor value={value} onChange={onChange} links={knowing("Compost")} />);
  await waitFor(() => expect(link()).toContain("fl-wikilink-found"));

  view.rerender(<WysiwygEditor value={value} onChange={onChange} links={knowing()} />);
  await waitFor(() => expect(link()).toContain("fl-wikilink-missing"));
  expect(onChange).not.toHaveBeenCalled();
});
