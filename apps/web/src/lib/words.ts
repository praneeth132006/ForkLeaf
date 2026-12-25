/**
 * The words of a text, in the languages the study tools know: English, Spanish,
 * French, German, Portuguese, Italian, Dutch, Hindi, Chinese and Japanese.
 */

/** Letters with the marks that belong to them: Hindi vowels are marks. */
const WORD = /[\p{L}\p{N}][\p{L}\p{M}\p{N}]*/gu;
/** Written without spaces, so the browser has to say where a word ends. */
const JOINED =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Khmer}\p{Script=Lao}]/u;

let segmenter: Intl.Segmenter | null | undefined;

export function wordsOf(text: string): string[] {
  const found = text.match(WORD) ?? [];
  if (!JOINED.test(text)) return found;
  segmenter ??=
    typeof Intl !== "undefined" && "Segmenter" in Intl
      ? new Intl.Segmenter(undefined, { granularity: "word" })
      : null;
  const words = segmenter;
  if (!words) return found;
  return found.flatMap((word) =>
    JOINED.test(word)
      ? [...words.segment(word)].filter((part) => part.isWordLike).map((part) => part.segment)
      : [word],
  );
}

/** Two characters can be a whole idea in these scripts; "of" is not one. */
export const isShortWord = (word: string) =>
  JOINED.test(word) ? /^\p{Script=Hiragana}*$/u.test(word) : word.length < 3;

const list = (words: string) => new Set(words.split(" "));

/**
 * Words every sentence of a language has. Kept apart by language, because
 * "die" and "sin" say nothing in German and Spanish and a lot in English.
 */
const COMMON: Record<string, ReadonlySet<string>> = {
  es: list(
    "el la los las un una unos unas de del al y o u que en con por para sin sobre entre es son era eran fue fueron ser está están estar ha han haber hay se su sus lo le les me mi tu te nos no sí más muy pero como cuando donde porque este esta estos estas ese esa eso esto también ya si",
  ),
  fr: list(
    "le la les un une des de du et ou que qui en dans avec par pour sans sur entre est sont était étaient fut être été a ont avait il elle ils elles on nous vous je tu se son sa ses leur leurs ce cet cette ces ne pas plus très mais comme quand où parce aussi au aux si",
  ),
  de: list(
    "der die das den dem des ein eine einen einem einer eines und oder dass in im mit von vom zu zum zur für ohne auf an am aus bei nach über unter zwischen ist sind war waren sein wird werden wurde wurden hat haben hatte er sie es wir ihr ich du sich nicht auch nur sehr mehr aber wie wenn wo weil als so dieser diese dieses",
  ),
  pt: list(
    "o a os as um uma uns umas de do da dos das e ou que em no na nos nas com por pelo pela para sem sobre entre é são era eram foi foram ser está estão ter tem têm há se seu sua seus suas lhe me não mais muito mas como quando onde porque este esta esse essa isso isto também já ao à",
  ),
  it: list(
    "il lo la i gli le un uno una di del della dei delle degli e o che in nel nella con per da dal dalla senza su sul sulla tra fra è sono era erano fu furono essere ha hanno aveva si suo sua suoi sue mi ti ci non più molto ma come quando dove perché questo questa questi queste anche già se al alla",
  ),
  nl: list(
    "de het een en of dat die in op met van voor zonder aan uit bij naar over onder tussen is zijn was waren wordt worden werd werden heeft hebben had hij zij ze wij we je jij ik zich niet ook maar meer zeer hoe als wanneer waar omdat dit deze er te om door",
  ),
  hi: list(
    "का के की को से में पर और या है हैं था थी थे हो होता होती होते कि जो यह ये वह वे एक ने तो भी ही नहीं इस उस इन उन अपने कर करते करता लिए साथ तक गया गई गए",
  ),
  zh: list(
    "的 了 和 是 在 有 也 不 就 都 而 及 与 與 或 这 這 那 一个 一個 我们 我們 他们 他們 它 它们",
  ),
  ja: list(
    "の は が を に で と も へ や から まで です ます した する して いる ある こと もの これ それ この その",
  ),
};

/** How many of a text's words another language must claim before it is taken for it. */
const ENOUGH = 2;

/**
 * The words that say nothing in this text, beyond the English ones.
 *
 * Decided by which language's small words it uses most, and only when it uses
 * at least two of them and more than it does English ones.
 */
export function commonWords(
  words: readonly string[],
  english: ReadonlySet<string>,
): ReadonlySet<string> {
  let best: ReadonlySet<string> = english;
  let most = Math.max(ENOUGH - 1, words.filter((word) => english.has(word)).length);
  for (const language of Object.values(COMMON)) {
    const hits = words.filter((word) => language.has(word)).length;
    if (hits > most) {
      most = hits;
      best = language;
    }
  }
  return best;
}

const EDGE = String.raw`[\p{L}\p{M}\p{N}]`;
const anywhere = (spaced: string, joined: string) =>
  new RegExp(`(?<!${EDGE})(?:${spaced})(?!${EDGE})|(?:${joined})`, "iu");

/** Says that something is so: "is", "causes", "always". */
export const ASSERTS_ELSEWHERE = anywhere(
  "es|son|fue|fueron|causa|causan|aumenta|aumentó|reduce|redujo|demuestra|muestra|siempre|nunca|todos|todas|" +
    "est|sont|était|cause|causent|augmente|réduit|montre|prouve|toujours|jamais|tous|toutes|" +
    "ist|sind|wurde|wurden|verursacht|erhöht|steigt|sinkt|zeigt|beweist|immer|nie|niemals|alle|" +
    "é|são|foi|foram|causam|reduz|mostra|prova|sempre|" +
    "è|sono|furono|aumenta|riduce|dimostra|mai|tutti|tutte|" +
    "zijn|werd|werden|veroorzaakt|verhoogt|verlaagt|toont|bewijst|altijd|nooit|" +
    "है|हैं|था|थी|थे|बढ़ता|घटता|हमेशा|कभी",
  "是|导致|導致|增加|减少|減少|表明|证明|證明|总是|總是|从不|である|です|した。|増加|減少|示す|示した|常に|必ず",
);

/** An opinion, a guess or a plan. */
export const HEDGED_ELSEWHERE = anywhere(
  "creo que|quizás|quizá|tal vez|probablemente|podría|debería|en mi opinión|" +
    "je pense|je crois|peut-être|probablement|pourrait|devrait|à mon avis|" +
    "ich glaube|ich denke|vielleicht|wahrscheinlich|könnte|sollte|meiner meinung|" +
    "acho que|talvez|provavelmente|poderia|deveria|na minha opinião|" +
    "credo che|penso che|forse|probabilmente|potrebbe|dovrebbe|secondo me|" +
    "ik denk|misschien|waarschijnlijk|zou kunnen|volgens mij|" +
    "शायद|मुझे लगता",
  "也许|也許|可能|大概|我觉得|我覺得|我想|かもしれない|と思う|と思います|たぶん|おそらく",
);

/** Whether a sentence is written without spaces between its words. */
export const isJoined = (text: string) => JOINED.test(text);
