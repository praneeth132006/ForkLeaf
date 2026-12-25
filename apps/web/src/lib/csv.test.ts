import { expect, it } from "vitest";
import { parseCsv } from "./csv";

it("reads quotes, commas and line breaks inside a cell", () => {
  expect(parseCsv('\uFEFFa,b\r\n"x, ""y""","two\nlines"\r\n\r\nlast,')).toEqual([
    ["a", "b"],
    ['x, "y"', "two\nlines"],
    ["last", ""],
  ]);
});
