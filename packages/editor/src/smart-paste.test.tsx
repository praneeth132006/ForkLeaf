// @vitest-environment jsdom
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, waitFor } from "@testing-library/react";
import type { Editor } from "@tiptap/core";
import { WysiwygEditor, markdownOf } from "./WysiwygEditor";
import { runRichAction } from "./insert-actions";

afterEach(cleanup);

/**
 * What happens to something pasted in from somewhere else.
 *
 * A script copied out of a notes app used to arrive as one paragraph per line,
 * with a paragraph's margin between every line of it, and turning the lot into
 * code afterwards produced one code block per line. These drive the real paste
 * hook with the two flavours a clipboard actually carries, because the bug was
 * in which of them the editor believed.
 */

async function mount(value = ""): Promise<Editor> {
  let editor: Editor | null = null;
  render(
    <WysiwygEditor
      value={value}
      onChange={vi.fn()}
      onReady={(instance) => {
        editor = instance;
      }}
    />,
  );

  await waitFor(() => expect(editor).not.toBeNull(), { timeout: 4000 });
  return editor!;
}

/**
 * A paste, as ProseMirror sees one.
 *
 * `clipboardData` is a stub because jsdom has no clipboard: what matters is
 * that both flavours are offered, since the whole question is which one the
 * editor should trust.
 */
function paste(editor: Editor, text: string, html = ""): boolean {
  const { view } = editor;
  const event = {
    clipboardData: {
      files: [] as File[],
      // Only the two flavours a real clipboard offers here. Anything else —
      // `vscode-editor-data`, say — has to come back empty, because the
      // handler that reads it parses whatever it is given.
      getData: (type: string) => (type === "text/html" ? html : type === "text/plain" ? text : ""),
    },
    preventDefault: () => {},
  };

  return Boolean(
    view.someProp("handlePaste", (handler) =>
      handler(view, event as unknown as ClipboardEvent, view.state.selection.content()),
    ),
  );
}

const SCRIPT = `#!/bin/bash
domain=$1

info_path="$domain/info"
mkdir -p "$info_path"
whois "$domain" > "$info_path/whois.txt"`;

const COMMANDS = `whois tcm-sec.com
subfinder -d tcm-sec.com
assetfinder tcm-sec.com
cat tesla.txt | sort -u | httprobe -s -p https:443`;

describe("pasting code", () => {
  it("makes one code block, not one paragraph per line", async () => {
    const editor = await mount();

    expect(paste(editor, SCRIPT)).toBe(true);

    const blocks = editor.state.doc.content.content.filter(
      (node) => node.type.name === "codeBlock",
    );
    expect(blocks).toHaveLength(1);
    expect(blocks[0]!.textContent).toBe(SCRIPT);
  });

  it("tags it with the language it is in", async () => {
    const editor = await mount();
    paste(editor, SCRIPT);

    expect(markdownOf(editor)).toContain("```bash");
  });

  it("catches a run of shell commands, which carries no shebang", async () => {
    const editor = await mount();
    paste(editor, COMMANDS);

    const markdown = markdownOf(editor);
    expect(markdown).toContain("```bash");
    expect(markdown).toContain("cat tesla.txt | sort -u");
    // One fence, opened and closed, rather than one per command.
    expect(markdown.match(/```/g)).toHaveLength(2);
  });

  it("does it even when the clipboard also carries the source's own HTML", async () => {
    const editor = await mount();
    const html = COMMANDS.split("\n")
      .map((line) => `<p>${line}</p>`)
      .join("");

    paste(editor, COMMANDS, html);

    expect(markdownOf(editor)).toContain("```bash");
  });

  it("leaves the note somewhere to carry on writing", async () => {
    const editor = await mount();
    paste(editor, SCRIPT);

    const last = editor.state.doc.lastChild;
    expect(last?.type.name).toBe("paragraph");
  });

  it("names the language of an unlabelled block from what is pasted into it", async () => {
    const editor = await mount("```\n\n```");
    editor.commands.setTextSelection(1);

    expect(paste(editor, "def main():\n    return 1\n\n\nmain()")).toBe(true);
    expect(editor.state.doc.firstChild?.attrs.language).toBe("python");
    // The gap between functions is the author's, and stays.
    expect(editor.state.doc.firstChild?.textContent).toBe("def main():\n    return 1\n\n\nmain()");
  });

  it("leaves a block somebody set to plain text as they set it", async () => {
    const editor = await mount("```\n\n```");
    editor.commands.setTextSelection(1);
    editor.commands.updateAttributes("codeBlock", { language: "" });

    expect(paste(editor, "def main():\n    return 1")).toBe(false);
  });

  it("makes a block of one line of code pasted on a line of its own", async () => {
    const editor = await mount();

    expect(paste(editor, "const total = 5;")).toBe(true);
    expect(markdownOf(editor)).toContain("```javascript");
  });

  it("leaves one line of code pasted into a sentence where it was put", async () => {
    const editor = await mount("The fix is");

    expect(paste(editor, "const total = 5;")).toBe(false);
  });

  it("believes a page that says what language its code is in", async () => {
    const editor = await mount();
    const code = "a = 1\nb = 2";
    paste(editor, code, `<pre><code class="language-py">${code}</code></pre>`);

    expect(editor.state.doc.firstChild?.attrs.language).toBe("python");
  });

  it("names unlabelled code that arrives in the middle of an article", async () => {
    const editor = await mount();
    const html = "<p>Then add this:</p><pre><code>def main():\n    return 1</code></pre>";
    // jsdom has no ClipboardEvent, so ProseMirror is handed one.
    editor.view.pasteHTML(html, {} as ClipboardEvent);

    expect(markdownOf(editor)).toContain("```python");
  });

  it("stays out of a code block, where a paste is just text", async () => {
    const editor = await mount("```js\nconst a = 1;\n```");
    editor.commands.setTextSelection(3);

    expect(paste(editor, COMMANDS)).toBe(false);
  });

  it("leaves ordinary writing alone", async () => {
    const editor = await mount();
    const prose = "Met the team about the migration.\nWe ship the importer first.";

    expect(paste(editor, prose)).toBe(false);
  });
});

describe("pasting a list copied off a web page", () => {
  const ITEMS = [
    [
      "Threat modeling",
      "Like imagining all the ways someone might break into your house, threat modeling helps developers figure out potential risks to the app early on.",
    ],
    [
      "Servers and databases",
      "These are like the land your house sits on and the water supply it uses. If they aren’t secure, the whole system is at risk.",
    ],
    [
      "Authentication and authorization",
      "Think of these as high-quality locks on your doors, so only the right people get in.",
    ],
  ];
  const INTRO = "In software development, Security by Design works the same way. This can include:";
  const TEXT = [INTRO, "", ...ITEMS.map(([term, body]) => `    ${term}: ${body}`)].join("\n");
  const HTML = `<p>${INTRO}</p><ul>${ITEMS.map(([term, body]) => `<li><code>${term}</code>: ${body}</li>`).join("")}</ul>`;

  it("keeps it a list rather than making a code block of it", async () => {
    const editor = await mount();

    // Handed back to ProseMirror, which builds the list from the HTML.
    expect(paste(editor, TEXT, HTML)).toBe(false);
    expect(editor.state.doc.content.content.some((node) => node.type.name === "codeBlock")).toBe(
      false,
    );
  });

  it("keeps it out of a code block when only the plain text arrives", async () => {
    const editor = await mount();

    expect(paste(editor, TEXT)).toBe(false);
  });
});

describe("pasting from something that writes one paragraph per line", () => {
  const LINES = ["Subfinder - https://github.com/projectdiscovery/subfinder", "Amass - see wiki"];
  const HTML = LINES.map((line) => `<p>${line}</p>`).join("");

  it("keeps them as lines rather than as spaced-out paragraphs", async () => {
    const editor = await mount();

    expect(paste(editor, LINES.join("\n"), HTML)).toBe(true);

    // One paragraph holding both lines with a break between them, rather than
    // two paragraphs with a margin between them.
    expect(editor.state.doc.childCount).toBe(1);
    expect(countHardBreaks(editor)).toBe(1);
    // And one newline in the file, which is what a line break is here.
    expect(markdownOf(editor).trim().split("\n")).toHaveLength(2);
  });

  it("finds the links in them", async () => {
    const editor = await mount();
    paste(editor, LINES.join("\n"), HTML);

    expect(markdownOf(editor)).toContain("https://github.com/projectdiscovery/subfinder");
    expect(hasLink(editor)).toBe(true);
  });

  it("leaves real structure to ProseMirror, which handles it", async () => {
    const editor = await mount();
    const structured = "<h1>Setup</h1><ul><li>one</li><li>two</li></ul>";

    expect(paste(editor, "Setup\none\ntwo", structured)).toBe(false);
  });
});

describe("turning a selection into code", () => {
  it("makes one block out of everything selected, not one block per line", async () => {
    const editor = await mount("whois tcm-sec.com\n\nsubfinder -d tcm-sec.com\n\namass enum");
    editor.commands.selectAll();

    runRichAction(editor, "code");

    const blocks = editor.state.doc.content.content.filter(
      (node) => node.type.name === "codeBlock",
    );
    expect(blocks).toHaveLength(1);
    expect(blocks[0]!.textContent.split("\n")).toHaveLength(3);
  });

  it("keeps the lines apart instead of running them together", async () => {
    const editor = await mount("assetfinder tcm-sec.com\n\namass enum -d tcm-sec.com");
    editor.commands.selectAll();

    runRichAction(editor, "code");

    expect(editor.state.doc.firstChild?.textContent).toContain("tcm-sec.com\namass");
  });

  it("still toggles a single block the way it always did", async () => {
    const editor = await mount("one line");
    // A selection within the one paragraph, which is the case Tiptap's own
    // toggle already handles correctly and which this must not take over.
    editor.commands.setTextSelection({ from: 1, to: 9 });

    runRichAction(editor, "code");
    expect(editor.isActive("codeBlock")).toBe(true);

    runRichAction(editor, "code");
    expect(editor.isActive("codeBlock")).toBe(false);
  });
});

/** How many hard breaks the document holds, at any depth. */
function countHardBreaks(editor: Editor): number {
  let count = 0;
  editor.state.doc.descendants((node) => {
    if (node.type.name === "hardBreak") count += 1;
  });
  return count;
}

/** Whether anything in the document carries a link mark. */
function hasLink(editor: Editor): boolean {
  let found = false;
  editor.state.doc.descendants((node) => {
    if (node.marks.some((mark) => mark.type.name === "link")) found = true;
  });
  return found;
}

describe("pasting a table", () => {
  /** The whole way in, as the browser would take it: HTML to note. */
  async function pasteHtml(html: string): Promise<Editor> {
    vi.stubGlobal("ClipboardEvent", class extends Event {});
    const editor = await mount();
    editor.view.pasteHTML(html);
    vi.unstubAllGlobals();
    return editor;
  }

  it.each([
    [
      "on its cells",
      '<table><tbody><tr><th colwidth="120"><b>Test</b></th><th colwidth="149">Look for</th></tr><tr><td>Timing</td><td><code>bcrypt</code></td></tr></tbody></table>',
    ],
    [
      "on its columns",
      '<table><colgroup><col width="120"><col width="149"></colgroup><tbody><tr><th><b>Test</b></th><th>Look for</th></tr><tr><td>Timing</td><td><code>bcrypt</code></td></tr></tbody></table>',
    ],
  ])("ignores the widths the source put %s", async (_where, html) => {
    const editor = await pasteHtml(html);

    const widths: unknown[] = [];
    editor.state.doc.descendants((node) => {
      if ("colwidth" in node.attrs) widths.push(node.attrs.colwidth);
    });
    expect(widths).toEqual([null, null, null, null]);
    expect(editor.view.dom.querySelector("table")!.style.width).toBe("");
    // What is in the table is untouched.
    expect(markdownOf(editor)).toContain("| **Test** | Look for |");
    expect(markdownOf(editor)).toContain("| Timing | `bcrypt` |");
  });
});

describe("pasting a table of code examples", () => {
  const TEXT = [
    '2. Master "Context" First',
    "",
    "They paste <script>alert(1)</script> everywhere:",
    "",
    "Where\tExample\tHow",
    "1. Between Tags\t<div>USER_INPUT</div>\tInject a tag:",
    "<img src=x onerror=alert(1)> or <svg onload=alert(1)>",
    '2. Attribute\t<input value="USER_INPUT">\tClose the quote:',
    '" autofocus onfocus=alert(1) x="',
    "4. Script\t<script>var x = 'USER_INPUT';</script>\tClose the string:",
    "';alert(1);//",
    "5. Template\t<script>var x = `USER_INPUT`;</script>\tInject an expression:",
    "${alert(1)}",
  ].join("\n");

  const shape = (editor: Editor) => editor.state.doc.content.content.map((node) => node.type.name);

  it("leaves it to its HTML, which has the table", async () => {
    const editor = await mount();
    const html =
      "<div>They paste</div><table><tr><th>Where</th><th>Example</th></tr><tr><td>Tags</td><td><code>&lt;script&gt;</code></td></tr></table>";
    expect(paste(editor, TEXT, html)).toBe(false);
  });

  it("keeps a heading the page made out of a div", async () => {
    const editor = await mount();
    editor.view.pasteHTML('<div role="heading" aria-level="3">Master context</div><p>Then</p>', {
      clipboardData: null,
      preventDefault: () => {},
    } as unknown as ClipboardEvent);
    expect(markdownOf(editor)).toContain("### Master context");
  });

  it("keeps the backticks that are part of the code", async () => {
    const editor = await mount();
    editor.view.pasteHTML("<p><code>var x = `USER_INPUT`;</code> and `typed`</p>", {
      clipboardData: null,
      preventDefault: () => {},
    } as unknown as ClipboardEvent);
    // The rule runs on what was pasted a moment after it lands.
    await waitFor(() => expect(editor.getText()).not.toContain("`typed`"));
    expect(editor.getText()).toBe("var x = `USER_INPUT`; and typed");
  });

  it("rebuilds it when only the plain text arrives, and saves it whole", async () => {
    const editor = await mount();
    expect(paste(editor, TEXT)).toBe(true);
    expect(shape(editor)).toContain("table");
    expect(shape(editor)).not.toContain("codeBlock");

    const markdown = markdownOf(editor);
    cleanup();
    const reopened = await mount(markdown);
    const text = (from: Editor) =>
      from.state.doc.textBetween(0, from.state.doc.content.size, "|", "/");
    expect(shape(reopened)).toContain("table");
    // The blank line after it is somewhere to carry on writing, and is not saved.
    expect(text(reopened)).toBe(text(editor).replace(/\|$/, ""));
    expect(text(reopened)).toContain("<script>var x = `USER_INPUT`;</script>");
  });
});
