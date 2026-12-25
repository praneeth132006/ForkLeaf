/**
 * British spellings, for a dictionary that only has the American ones.
 *
 * "Colour" and "organise" are not mistakes, and underlining them tells most of
 * the world's English writers that their own spelling is wrong. Rather than a
 * second dictionary, a word is turned into its American form and that is
 * looked up, so every ending ("organisers", "colouring") comes along.
 */
const RULES: readonly (readonly [RegExp, string])[] = [
  [
    /^((?:un|dis|re|mis|multi)?(?:col|behavi|fav|lab|hon|hum|neighb|harb|rum|flav|vap|arm|endeav|sav|vig|tum|od|parl|rig|splend|val|glam|cand|clam|demean|ferv|ranc|succ))our/,
    "$1or",
  ],
  [/is(e|es|ed|er|ers|ing|ation|ations|ational|able)$/, "iz$1"],
  [/ys(e|es|ed|er|ers|ing)$/, "yz$1"],
  [/((?:^|.)(?:cent|met|lit|theat|spect|lust|calib|fib|sab|somb|meag|och))re(s?)$/, "$1er$2"],
  [/ll(ed|ing|er|ers|or|ors)$/, "l$1"],
  [/^(program|kilogram|gram)me(s?)$/, "$1$2"],
  [/ogue(s?)$/, "og$1"],
  [/^(def|off|pret)ence(s?)$/, "$1ense$2"],
  [/aem/, "em"],
  [/^(ortho)?paed/, "$1ped"],
  [/oe(strogen|sophag)/, "e$1"],
  [/^grey/, "gray"],
];

/** The American spellings a British word may stand for; empty when it is not one. */
export function americanForms(word: string): string[] {
  const forms: string[] = [];
  for (const [pattern, american] of RULES) {
    if (pattern.test(word)) forms.push(word.replace(pattern, american));
  }
  return forms;
}
