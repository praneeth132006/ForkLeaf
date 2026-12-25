import { expect, it } from "vitest";
import { readBibtex, withReferences } from "./bibliography";

const bib = `@comment{ignored, x = {y}}
@article{Smith2020,
  author = {Smith, Jane Q. and M{\\"u}ller, Karl},
  title = "The {DNA} of \\& cells",
  journal = {Nature}, volume = 12, number = {3}, pages = {1--9},
  year = 2020, doi = {10.1/abc}
}
@book{knuth84, author={Donald Knuth}, title={The {\\TeX}book}, publisher={Addison}, year={1984}}`;

it("reads what a reference manager exports", () => {
  expect(readBibtex(bib)).toEqual([
    {
      key: "Smith2020",
      text: "Smith, J. Q. & Müller, K. (2020). The DNA of & cells. *Nature* 12(3), 1–9. https://doi.org/10.1/abc",
    },
    { key: "knuth84", text: "Knuth, D. (1984). *The book*. Addison." },
  ]);
  expect(readBibtex("not bibtex")).toEqual([]);
});

it("turns citations into numbered notes, once, and says what is missing", () => {
  const references = readBibtex(bib);
  const once = withReferences(
    "As shown [@smith2020; @knuth84], but [@nobody]. `[@knuth84]`",
    references,
  );
  expect(once.content).toContain("As shown [^Smith2020][^knuth84], but [@nobody]. `[@knuth84]`");
  expect(once.content.match(/^\[\^knuth84\]: /gm)).toHaveLength(1);
  expect(once.missing).toEqual(["nobody"]);
  const twice = withReferences(once.content + "\n\nAgain [@knuth84].", references);
  expect(twice.content.match(/^\[\^knuth84\]: /gm)).toHaveLength(1);
});

it("lists them all when nothing is cited", () => {
  const made = withReferences("# Essay", readBibtex(bib));
  expect(made.listed).toBe(2);
  expect(made.content).toContain("## References\n\n- Knuth, D. (1984).");
});

it("reads citations as the rich view saves them", () => {
  const made = withReferences("See \\[@knuth84\\] now", readBibtex(bib));
  expect(made.content).toContain("See [^knuth84] now");
});
