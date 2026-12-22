// @vitest-environment jsdom
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import { WysiwygEditor } from "./WysiwygEditor";
import { CODE_LANGUAGES } from "./languages";

afterEach(cleanup);

/**
 * What a long technical note costs to open: each code block built a menu of
 * every language, and each block with no language was run through every grammar.
 */
async function mount(value: string) {
  const view = render(<WysiwygEditor value={value} onChange={vi.fn()} />);
  await waitFor(() => expect(view.container.querySelector(".fl-code-lang")).not.toBeNull());
  const select = view.container.querySelector<HTMLSelectElement>(".fl-code-lang")!;
  return { ...view, select };
}

describe("the language menu", () => {
  it("shows the language without holding the whole list", async () => {
    const { select } = await mount("```py\nprint(1)\n```");

    expect(select.value).toBe("python");
    expect(select.selectedOptions[0]?.textContent).toBe("Python");
    expect(select.options.length).toBe(2);
  });

  it("has every language once it is reached for, by pointer or by keyboard", async () => {
    const { select } = await mount("```py\nprint(1)\n```");
    fireEvent.focus(select);

    expect(select.options.length).toBe(CODE_LANGUAGES.length + 1);
    expect(select.value).toBe("python");
  });

  it("can set the language of a block that has none", async () => {
    const { select, container } = await mount("```\nhello\n```");
    fireEvent.pointerDown(select);
    fireEvent.change(select, { target: { value: "go" } });

    await waitFor(() => expect(container.querySelector("code.language-go")).not.toBeNull());
  });
});

describe("a block with no language", () => {
  it("is still coloured when it is clear what it is", async () => {
    const { container } = await mount("```\ndef add(a, b):\n    return a + b\n```");
    await waitFor(() => expect(container.querySelector(".hljs-keyword")).not.toBeNull());
  });
});
