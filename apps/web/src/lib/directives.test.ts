import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

/**
 * "use client" only counts as the first statement of a file. Below an import it
 * is a plain string: types and tests pass, and the page does not build.
 */
it("keeps every directive above the imports", () => {
  const root = join(__dirname, "..");
  const misplaced = readdirSync(root, { recursive: true, encoding: "utf8" })
    .filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file))
    .filter((file) => {
      const text = readFileSync(join(root, file), "utf8");
      if (!/^\(?["']use (?:client|server)["']\)?;/m.test(text)) return false;
      return !/^(?:\s|\/\/[^\n]*\n|\/\*[\s\S]*?\*\/)*["']use (?:client|server)["'];/.test(text);
    });
  expect(misplaced).toEqual([]);
});
