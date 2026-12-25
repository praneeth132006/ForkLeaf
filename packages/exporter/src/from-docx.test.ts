// @vitest-environment jsdom
import JSZip from "jszip";
import { expect, it } from "vitest";
import { fromDocx } from "./from-docx";
import { toDocx } from "./docx";

const NS =
  'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:w14="http://schemas.microsoft.com/office/word/2010/wordml" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math"';

const run = (text: string, looks = "") =>
  `<w:r><w:rPr>${looks}</w:rPr><w:t xml:space="preserve">${text}</w:t></w:r>`;
const p = (inside: string, looks = "") => `<w:p><w:pPr>${looks}</w:pPr>${inside}</w:p>`;
const styled = (id: string) => `<w:pStyle w:val="${id}"/>`;
const listed = (num: number, level = 0) =>
  `<w:numPr><w:ilvl w:val="${level}"/><w:numId w:val="${num}"/></w:numPr>`;

async function word(body: string, more: Record<string, string | Uint8Array> = {}) {
  const zip = new JSZip();
  zip.file("word/document.xml", `<w:document ${NS}><w:body>${body}</w:body></w:document>`);
  for (const [path, content] of Object.entries(more)) zip.file(path, content);
  return zip.generateAsync({ type: "uint8array" });
}
const read = async (body: string, more?: Record<string, string | Uint8Array>) =>
  (await fromDocx(await word(body, more))).markdown.trim();

const STYLES = `<w:styles ${NS}>
<w:style w:styleId="Rubrik1"><w:name w:val="heading 1"/></w:style>
<w:style w:styleId="Mine"><w:name w:val="My section"/><w:basedOn w:val="H2"/></w:style>
<w:style w:styleId="H2"><w:name w:val="heading 2"/></w:style>
<w:style w:styleId="Q"><w:name w:val="Quote"/></w:style>
<w:style w:styleId="C"><w:name w:val="Source Code"/></w:style></w:styles>`;
const NUMBERS = `<w:numbering ${NS}>
<w:abstractNum w:abstractNumId="7"><w:lvl w:ilvl="0"><w:numFmt w:val="decimal"/></w:lvl><w:lvl w:ilvl="1"><w:numFmt w:val="bullet"/></w:lvl></w:abstractNum>
<w:num w:numId="3"><w:abstractNumId w:val="7"/></w:num></w:numbering>`;

it("reads headings by what a style is called or built on, in any language of Word", async () => {
  const body = p(run("Start", "<w:b/>"), styled("Rubrik1")) + p(run("Part"), styled("Mine"));
  expect(await read(body, { "word/styles.xml": STYLES })).toBe("# Start\n\n## Part");
});

it("joins the runs a sentence was split into, and keeps spaces outside the marks", async () => {
  const body = p(
    run("One ") + run("bo", "<w:b/>") + run("ld ", "<w:b/>") + run("word", '<w:b w:val="0"/>'),
  );
  expect(await read(body)).toBe("One **bold** word");
});

it("does not turn plain text into formatting", async () => {
  expect(await read(p(run("2 * 3 * 4 [x] costs $5")))).toBe("2 \\* 3 \\* 4 \\[x\\] costs \\$5");
  expect(await read(p(run("# not a heading")))).toBe("\\# not a heading");
  expect(await read(p(run("snake_case")))).toBe("snake_case");
});

it("nests lists under what they belong to", async () => {
  const body =
    p(run("First"), listed(3)) + p(run("Inside"), listed(3, 1)) + p(run("Second"), listed(3));
  expect(await read(body, { "word/numbering.xml": NUMBERS })).toBe(
    "1. First\n   - Inside\n1. Second",
  );
});

it("makes a list of bullets somebody typed", async () => {
  const typed = `<w:r><w:tab/><w:t>•</w:t><w:tab/></w:r>${run("Beans")}`;
  const { markdown } = await fromDocx(await word(p(typed) + p(run("• Peas"))));
  expect(markdown.trim()).toBe("- Beans\n- Peas");
});

it("reads checkboxes, quotes, code and tables", async () => {
  const cell = (text: string, looks = "") =>
    `<w:tc><w:tcPr>${looks}</w:tcPr>${p(run(text))}</w:tc>`;
  const body =
    p(
      `<w:sdt><w:sdtPr><w14:checkbox><w14:checked w14:val="1"/></w14:checkbox></w:sdtPr><w:sdtContent>${run("☒")}</w:sdtContent></w:sdt>${run(" Pay")}`,
    ) +
    p(run("Said"), styled("Q")) +
    p(run("let a = 1;"), styled("C")) +
    p(run("a * b"), styled("C")) +
    `<w:tbl><w:tr>${cell("A")}${cell("B|C")}</w:tr><w:tr>${cell("wide", '<w:gridSpan w:val="2"/>')}</w:tr></w:tbl>`;
  expect(await read(body, { "word/styles.xml": STYLES })).toBe(
    "- [x] Pay\n\n> Said\n\n```\nlet a = 1;\na * b\n```\n\n| A | B\\|C |\n| --- | --- |\n| wide |  |",
  );
});

it("keeps links people can follow, and leaves deleted text out", async () => {
  const rels = `<Relationships><Relationship Id="r1" Type="x/hyperlink" Target="https://a.org/b(c)" TargetMode="External"/><Relationship Id="r2" Type="x/hyperlink" Target="javascript:alert(1)" TargetMode="External"/></Relationships>`;
  const body = p(
    `<w:hyperlink r:id="r1">${run("site")}</w:hyperlink>${run(" and ")}<w:hyperlink r:id="r2">${run("trap")}</w:hyperlink><w:del>${run("gone")}</w:del><w:ins>${run(" new")}</w:ins>`,
  );
  expect(await read(body, { "word/_rels/document.xml.rels": rels })).toBe(
    "[site](https://a.org/b%28c%29) and trap new",
  );
});

it("brings pictures and footnotes", async () => {
  const rels = `<Relationships><Relationship Id="r1" Type="x/image" Target="media/image 1.png"/><Relationship Id="r2" Type="x/image" Target="media/image2.emf"/></Relationships>`;
  const picture = (id: string, about: string) =>
    `<w:r><w:drawing><wp:inline><wp:docPr descr="${about}"/><a:blip r:embed="${id}"/></wp:inline></w:drawing></w:r>`;
  const body =
    p(picture("r1", "A cat")) +
    p(picture("r2", "")) +
    p(`${run("Fact")}<w:r><w:footnoteReference w:id="4"/></w:r>`);
  const { markdown, pictures } = await fromDocx(
    await word(body, {
      "word/_rels/document.xml.rels": rels,
      "word/media/image 1.png": new Uint8Array([1, 2]),
      "word/media/image2.emf": new Uint8Array([3]),
      "word/footnotes.xml": `<w:footnotes ${NS}><w:footnote w:id="4">${p(run("Source."))}</w:footnote></w:footnotes>`,
    }),
    "Essay-pictures/",
  );
  expect(markdown).toBe(
    "![A cat](Essay-pictures/image%201.png)\n\n*(a picture that cannot be shown)*\n\nFact[^1]\n\n[^1]: Source.\n",
  );
  expect(pictures.map((each) => [each.name, each.data.length])).toEqual([["image 1.png", 2]]);
});

it("reads back what ForkLeaf writes", async () => {
  const note =
    "# Plan\n\nSome **bold** and *slanted* words.\n\n- one\n- two\n\n| A | B |\n| --- | --- |\n| 1 | 2 |";
  const blob = await toDocx(note, "Plan");
  const { markdown } = await fromDocx(await blob.arrayBuffer());
  expect(markdown).toContain("Plan");
  expect(markdown).toContain("Some **bold** and *slanted* words.");
  expect(markdown).toContain("- one\n- two");
  expect(markdown).toMatch(/\| .*A.* \| .*B.* \|\n\| --- \| --- \|\n\| 1 \| 2 \|/);
});

it("says so when the file is not a Word document", async () => {
  await expect(fromDocx(new Uint8Array([1, 2, 3]))).rejects.toThrow(/not a Word document/);
});
