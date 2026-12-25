import { expect, it } from "vitest";
import { findCards } from "./flashcards";
import { picturesIn, readPictureLabels, withinPicture, withPictureLabels } from "./picture-cards";

const heart = { alt: "Heart", src: "./assets/heart.png" };
const aorta = { label: "Aorta", left: 40, top: 12, width: 15, height: 8 };
const note = "# Heart\n\n![Heart](./assets/heart.png)\ncaption\n\nMore text.\n";

it("writes hidden parts under the picture, and reads them back", () => {
  const written = withPictureLabels(note, heart, [aorta]);
  expect(written).toBe(
    "# Heart\n\n![Heart](./assets/heart.png)\ncaption\n\n```labels\n![Heart](./assets/heart.png)\nAorta | 40 12 15 8\n```\n\nMore text.\n",
  );
  expect(readPictureLabels(written)).toEqual([{ ...heart, parts: [aorta], line: 5 }]);
  expect(picturesIn(written)).toEqual([heart]);
});

it("changes a block in place, and takes it away with its last part", () => {
  const written = withPictureLabels(note, heart, [aorta]);
  const vein = { ...aorta, label: "Vein | cava" };
  const changed = withPictureLabels(written, heart, [vein]);
  expect(changed.match(/```labels/g)).toHaveLength(1);
  expect(changed).toContain("Vein   cava | 40 12 15 8");
  expect(withPictureLabels(written, heart, [])).toBe(note);
  expect(withPictureLabels(note, heart, [])).toBe(note);
});

it("handles an address with spaces, and skips a picture shown as code", () => {
  const spaced = { alt: "", src: "my heart.png" };
  const text = "```\n![x](no.png)\n```\n\n![](<my heart.png>)\n";
  expect(picturesIn(text)).toEqual([spaced]);
  expect(readPictureLabels(withPictureLabels(text, spaced, [aorta]))[0]).toMatchObject(spaced);
});

it("keeps a box inside the picture", () => {
  expect(withinPicture({ left: 95, top: -4, width: 20, height: 0 })).toEqual({
    left: 80,
    top: 0,
    width: 20,
    height: 1,
  });
});

it("makes one card for each part, only where the picture can be shown", () => {
  const written = withPictureLabels(note, heart, [aorta, { ...aorta, label: "Vein", left: 5 }]);
  const cards = findCards("a.md", "Heart", written, { pictures: true });
  expect(cards.map((card) => [card.question, card.answer, card.kind])).toEqual([
    ["Heart: what is hidden?", "Aorta", "picture"],
    ["Heart: what is hidden?", "Vein", "picture"],
  ]);
  expect(cards[0]!.id).not.toBe(cards[1]!.id);
  expect(cards[0]!.picture).toMatchObject({ src: heart.src, box: { left: 40 } });
  expect(findCards("a.md", "Heart", written)).toEqual([]);
});
