import { Schema } from "@tiptap/pm/model";
import { expect, it } from "vitest";
import { LONG_TABLE_ROWS, longTableColumns } from "./LongTables";

const schema = new Schema({
  nodes: {
    doc: { content: "table+" },
    table: { content: "row+" },
    row: { content: "cell+" },
    cell: { content: "text*", attrs: { colspan: { default: 1 }, rowspan: { default: 1 } } },
    text: {},
  },
});
const row = (cells: number, attrs = {}) =>
  schema.node(
    "row",
    null,
    Array.from({ length: cells }, () => schema.node("cell", attrs)),
  );
const table = (rows: number, last = row(3)) =>
  schema.node("table", null, [...Array.from({ length: rows - 1 }, () => row(3)), last]);

it("marks a table only once it is long", () => {
  expect(longTableColumns(table(LONG_TABLE_ROWS - 1))).toBeNull();
  expect(longTableColumns(table(LONG_TABLE_ROWS))).toBe(3);
});

it("leaves a table alone when its cells span or its rows are uneven", () => {
  expect(longTableColumns(table(LONG_TABLE_ROWS, row(2, { colspan: 2 })))).toBeNull();
  expect(longTableColumns(table(LONG_TABLE_ROWS, row(2)))).toBeNull();
});
