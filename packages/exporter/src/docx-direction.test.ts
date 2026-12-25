import { expect, it } from "vitest";
import JSZip from "jszip";
import { toDocx } from "./docx";

it("tells Word which paragraphs run from right to left", async () => {
  const blob = await toDocx("שלום עולם\n\nHello", "Notes");
  const zip = await JSZip.loadAsync(await blob.arrayBuffer());
  const xml = await zip.file("word/document.xml")!.async("string");
  const paragraph = (text: string) => xml.split("<w:p>").find((part) => part.includes(text))!;
  expect(paragraph("שלום")).toMatch(/<w:bidi\/>/);
  expect(paragraph("שלום")).toMatch(/<w:rtl\/>/);
  expect(paragraph("Hello")).not.toMatch(/<w:(bidi|rtl)\/>/);
});
