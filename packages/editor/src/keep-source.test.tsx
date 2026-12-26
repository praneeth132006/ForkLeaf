// @vitest-environment jsdom
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, waitFor } from "@testing-library/react";
import type { Editor } from "@tiptap/core";
import { WysiwygEditor } from "./WysiwygEditor";

afterEach(cleanup);

/** A note with everything in it that a rich document cannot say. */
const AWKWARD = `Setext title
===

A claim with a footnote[^1] and one in a word[^long-name]. Money: $5 and $10.
<!-- a comment to myself -->
Press <kbd>Ctrl</kbd> and H<sub>2</sub>O, in _this_ and __that__ way.

* starred
* list
    * nested by four

> [!warning]- Folded callout
> with *text*

Inline $\\{a_1, b_2\\}$ and $$x$$.

$$
\\begin{aligned}
a &= b \\\\
c &= d
\\end{aligned}
$$

| Left | Centre | Right |
|:-----|:------:|------:|
| a \\| b | \`x \\| y\` |  1 |



<details>
<summary>More</summary>

Hidden

</details>

~~~sh
curl one \\
  two \\[\\[not a link\\]\\]
~~~

[ref]: https://example.com "A title"

See [the reference][ref] and [[Note|alias]].

1) one
2) two

[^1]: Smith
[^long-name]: https://example.com/paper

***

last words
`;

async function mount(value: string) {
  let editor: Editor | null = null;
  const onChange = vi.fn();
  render(
    <WysiwygEditor value={value} onChange={onChange} onReady={(instance) => (editor = instance)} />,
  );
  await waitFor(() => expect(editor).not.toBeNull(), { timeout: 4000 });
  const type = (find: string, text: string) => {
    let at = -1;
    editor!.state.doc.descendants((node, pos) => {
      if (at < 0 && node.isText && node.text!.includes(find)) {
        at = pos + node.text!.indexOf(find) + find.length;
      }
    });
    expect(at, `"${find}" is in the document`).toBeGreaterThan(-1);
    act(() => editor!.view.dispatch(editor!.state.tr.insertText(text, at)));
  };
  return { editor: editor!, type, saved: () => onChange.mock.lastCall?.[0] as string };
}

describe("editing one block in Rich view", () => {
  it("changes that block and not one byte of the others", async () => {
    const note = await mount(AWKWARD);
    note.type("last words", "!");
    expect(note.saved()).toBe(AWKWARD.replace("last words", "last words!"));
  });

  it("does the same from the top of the note", async () => {
    const note = await mount(AWKWARD);
    note.type("Setext title", "s");
    expect(note.saved()).toBe(AWKWARD.replace("Setext title\n===", "# Setext titles"));
  });

  it("gives the original text back on undo", async () => {
    const note = await mount(AWKWARD);
    note.type("starred", "!");
    expect(note.saved()).not.toBe(AWKWARD);
    note.editor.commands.undo();
    expect(note.saved()).toBe(AWKWARD);
  });

  it("keeps footnotes, tags and comments in the paragraph being edited", async () => {
    const note = await mount(AWKWARD);
    note.type("A claim", "ed");
    const saved = note.saved();
    expect(saved).toContain("A claimed with a footnote[^1] and one in a word[^long-name].");
    expect(saved).toContain("Money: $5 and $10.");
    expect(saved).toContain("<!-- a comment to myself -->");
    expect(saved).toContain("<kbd>Ctrl</kbd> and H<sub>2</sub>O");
  });

  it("keeps a callout a callout", async () => {
    const note = await mount(AWKWARD);
    note.type("Folded callout", "s");
    expect(note.saved()).toContain("> [!warning]- Folded callouts\n> with *text*");
  });

  it("keeps formulas as they were typed", async () => {
    const note = await mount(AWKWARD);
    note.type("Inline ", "maths ");
    expect(note.saved()).toContain("Inline maths $\\{a_1, b_2\\}$ and $$x$$.");
  });

  it("keeps a table's columns, their alignment and the pipes in its cells", async () => {
    const note = await mount(AWKWARD);
    note.type("Centre", "d");
    expect(note.saved()).toContain(
      "| Left | Centred | Right |\n| :--- | :---: | ---: |\n| a \\| b | `x \\| y` | 1 |",
    );
  });

  it("leaves the backslashes in code alone", async () => {
    const note = await mount(AWKWARD);
    note.type("curl one", "!");
    expect(note.saved()).toContain("curl one! \\\n  two \\[\\[not a link\\]\\]\n");
  });

  it("keeps text that has nothing to show for it when its neighbours change", async () => {
    const note = await mount(AWKWARD);
    note.type("See ", "also ");
    expect(note.saved()).toContain('[ref]: https://example.com "A title"\n\n');
  });

  it("does not lose a block when the ones around it are deleted", async () => {
    const note = await mount("one\n\n<!-- keep -->\n\n* a\n* b\n\nfour\n");
    note.editor.view.dispatch(
      note.editor.state.tr.delete(0, note.editor.state.doc.child(0).nodeSize),
    );
    expect(note.saved()).toBe("<!-- keep -->\n\n* a\n* b\n\nfour\n");
  });

  it("keeps Windows line endings", async () => {
    const note = await mount("one\r\ntwo\r\n\r\n* a\r\n");
    note.type("two", "!");
    expect(note.saved()).toBe("one\r\ntwo!\r\n\r\n* a\r\n");
  });
});

describe("what Rich view writes for something new", () => {
  it("writes a cell with several lines as one row", async () => {
    const note = await mount("| a | b |\n| --- | --- |\n| c | d |");
    let at = 0;
    note.editor.state.doc.descendants((node, pos) => {
      if (node.isText && node.text === "c") at = pos + 1;
    });
    note.editor.chain().setTextSelection(at).splitBlock().insertContent("e").run();
    expect(note.saved()).toBe("| a | b |\n| --- | --- |\n| c<br>e | d |");
  });

  it("keeps an unknown tag visible rather than letting it vanish", async () => {
    const note = await mount("one");
    note.type("one", " Array<string> & a < b -> c");
    expect(note.saved()).toBe("one Array&lt;string> & a < b -> c");
  });

  it("makes a formula of $x^2$ and not of two prices", async () => {
    const note = await mount("one");
    const press = (text: string) => {
      for (const key of text) {
        const { from, to } = note.editor.state.selection;
        const taken = note.editor.view.someProp("handleTextInput", (handle) =>
          handle(note.editor.view, from, to, key, () => note.editor.state.tr),
        );
        if (!taken) note.editor.view.dispatch(note.editor.state.tr.insertText(key));
      }
    };
    note.editor.commands.focus("end");
    act(() => press(" $x_1$ costs $5-$10 "));
    expect(note.editor.state.doc.firstChild!.child(1).attrs.tex).toBe("x_1");
    expect(note.saved()).toBe("one $x_1$ costs $5-$10 ");
  });

  it("keeps the bullets a list is written with", async () => {
    const note = await mount("* milk\n* eggs\n\nend");
    note.type("eggs", "!");
    expect(note.saved()).toBe("* milk\n* eggs!\n\nend");
  });

  it("gives a checkbox only to the items that have one", async () => {
    const note = await mount("- milk\n- [ ] eggs\n- [x] flour\n\nend");
    expect(note.editor.view.dom.querySelectorAll('input[type="checkbox"]')).toHaveLength(2);
    note.type("end", "!");
    expect(note.saved()).toBe("- milk\n- [ ] eggs\n- [x] flour\n\nend!");
    note.type("milk", "!");
    expect(note.saved()).toContain("- milk!\n\n- [ ] eggs\n- [x] flour\n\nend!");
  });

  it("draws the formulas in the note", async () => {
    const note = await mount("Energy $E=mc^2$\n\n$$\nx^2\n$$");
    expect(note.editor.view.dom.querySelectorAll(".katex")).toHaveLength(2);
  });
});

describe("saving a table with bold in it", () => {
  const edited = async (value: string) => {
    let editor: Editor | null = null;
    const onChange = vi.fn();
    render(
      <WysiwygEditor
        value={value}
        onChange={onChange}
        onReady={(instance) => {
          editor = instance;
        }}
      />,
    );
    await waitFor(() => expect(editor).not.toBeNull(), { timeout: 4000 });
    // Typed at the end of the last cell, so every row is written again. What is
    // reported first is what matters: a second writing reuses the rows.
    let end = 0;
    editor!.state.doc.descendants((node, at) => {
      if (node.type.name === "tableCell") end = at + node.nodeSize - 2;
    });
    act(() => editor!.view.dispatch(editor!.state.tr.insertText("!", end)));
    return onChange.mock.calls[0]?.[0] as string;
  };

  it.each([
    ["a bold heading in each column", "| **What to Test in Caido** | **What to Look For** |"],
    ["bold beside code", "| **Keep at** `1` (`Sequential`) | a **100–200 character** (`b`) word |"],
    ["bold and italic side by side", "| **One***two* three | *four* and **five** |"],
    ["both at once", "| ***Everything here*** | **Next cell over** |"],
    ["struck out", "| ~~Not this one~~ | **But this one** |"],
  ])("keeps every letter: %s", async (_what, row) => {
    const table = (last: string) => `${row}\n| --- | --- |\n${row}\n| x | y${last} |`;
    expect((await edited(table(""))).trim()).toBe(table("!"));
  });
});
