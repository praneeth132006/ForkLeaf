import { Extension, markInputRule } from "@tiptap/core";

/**
 * `**bold**` and its relations on any line, and inside brackets.
 *
 * The marks' own rules want a space or the start of the block before them.
 * Enter makes a line inside the paragraph here, so on every line but the first
 * the asterisks stayed asterisks until the note was opened again; and
 * "(==this==)" never matched at all.
 *
 * What comes before is looked at and not matched, because a match that takes in
 * a line break is refused: its length in text and in the document differ.
 */
const BEFORE = String.raw`(?<=%leaf%|\n|[(\[{"'“‘«¿¡/—–-])`;

const MARKS: readonly (readonly [mark: string, sign: string, inside: string])[] = [
  ["bold", String.raw`\*\*`, "[^*]"],
  ["bold", "__", "[^_]"],
  ["italic", String.raw`\*`, "[^*]"],
  ["italic", "_", "[^_]"],
  ["strike", "~~", "[^~]"],
  ["highlight", "==", "[^=]"],
];

export const MarksAfterLineBreak = Extension.create({
  name: "marksAfterLineBreak",

  addInputRules() {
    return MARKS.flatMap(([name, sign, inside]) => {
      const type = this.editor.schema.marks[name];
      if (!type) return [];
      const find = new RegExp(
        `${BEFORE}(${sign}(?!\\s)(${inside}*[^\\s${inside.slice(2)})${sign})$`,
      );
      return [markInputRule({ find, type })];
    });
  },
});
