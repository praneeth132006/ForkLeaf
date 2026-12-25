/**
 * The words that give an argument away, in languages other than English.
 *
 * English keeps its own finer patterns in argument-map. These are the plain
 * signposts somebody actually writes: "because", "however", "according to",
 * and the headings and labels an essay is set out with. A word that is also an
 * everyday English one ("car", "want") is left out.
 */

export type LabelRole = "claim" | "reason" | "evidence" | "objection" | "rebuttal";

/** Languages with spaces between words: Spanish, French, German, Portuguese, Italian, Dutch, Hindi. */
const SPACED = {
  reason:
    "porque|puesto que|ya que|debido a|en primer lugar|en segundo lugar|además|parce que|parce qu|puisque|puisqu|premièrement|deuxièmement|d['’]abord|ensuite|de plus|en outre|weil|denn|erstens|zweitens|drittens|außerdem|zudem|darüber hinaus|pois|já que|uma vez que|em primeiro lugar|em segundo lugar|além disso|perché|poiché|in primo luogo|in secondo luogo|inoltre|omdat|ten eerste|ten tweede|bovendien|क्योंकि|पहला|दूसरा|इसके अलावा|साथ ही",
  objection:
    "sin embargo|no obstante|los críticos|algunos (?:dicen|argumentan|sostienen)|cependant|toutefois|néanmoins|certains (?:disent|affirment|pensent)|les critiques|jedoch|allerdings|dennoch|kritiker|manche (?:sagen|meinen|behaupten)|einige (?:sagen|meinen|behaupten)|no entanto|contudo|todavia|os críticos|alguns (?:dizem|argumentam)|tuttavia|i critici|alcuni (?:dicono|sostengono)|echter|toch|critici|sommigen (?:zeggen|vinden)|लेकिन|हालांकि|हालाँकि|आलोचक|कुछ लोग",
  evidence:
    "según|un estudio|una encuesta|los datos|la investigación|selon|une étude|une enquête|les données|une recherche|laut|eine studie|studien|eine umfrage|die daten|segundo (?:um|uma|o|a)|de acordo com|um estudo|uma pesquisa|os dados|secondo (?:uno|una|il|la|lo)|uno studio|un sondaggio|i dati|volgens|een studie|een onderzoek|uit onderzoek|के अनुसार|एक अध्ययन|अध्ययन|सर्वेक्षण|आंकड़े|आँकड़े",
  thesis:
    "este (?:ensayo|artículo|trabajo) (?:sostiene|argumenta|defiende)|sostengo que|cet (?:essai|article) (?:soutient|défend|montre)|je soutiens que|dieser (?:aufsatz|artikel|text) (?:argumentiert|zeigt|vertritt)|ich (?:behaupte|argumentiere)|este (?:ensaio|artigo|trabalho) (?:defende|argumenta|sustenta)|defendo que|questo (?:saggio|articolo) (?:sostiene|dimostra)|sostengo che|dit (?:essay|artikel) (?:betoogt|stelt)|ik betoog|यह (?:निबंध|लेख) (?:तर्क देता|दिखाता)",
  conclusion:
    "por lo tanto|por tanto|en conclusión|donc|par conséquent|en conclusion|daher|deshalb|somit|zusammenfassend|portanto|em conclusão|quindi|pertanto|in conclusione|dus|daarom|kortom|इसलिए|अतः|निष्कर्ष",
} as const;

/** Chinese and Japanese run words together, so nothing marks where one ends. */
const JOINED = {
  reason:
    "因为|因為|由于|由於|首先|其次|此外|而且|なぜなら|というのも|まず|第一に|第二に|また|さらに",
  objection: "然而|但是|不过|不過|批评者|批評者|有人认为|有人認為|しかし|だが|一方で|批判者|反対派",
  evidence:
    "根据|根據|研究表明|研究显示|研究顯示|调查|調查|数据|數據|によると|によれば|調査|研究では|データ",
  thesis: "本文认为|本文認為|我认为|我認為|本稿では|本論では|私は.{0,30}と(?:考える|主張する)",
  conclusion: "因此|所以|总之|總之|したがって|よって|結論として",
} as const;

const EDGE = String.raw`[\p{L}\p{M}\p{N}]`;
type Cue = keyof typeof SPACED;

const pattern = (cue: Cue, start: boolean) =>
  new RegExp(
    start
      ? `^(?:(?:${SPACED[cue]})(?!${EDGE})|(?:${JOINED[cue]}))`
      : `(?<!${EDGE})(?:${SPACED[cue]})(?!${EDGE})|(?:${JOINED[cue]})`,
    "iu",
  );

/** Signposts count where a sentence opens with them; naming a source counts anywhere. */
export const FOREIGN = {
  reason: pattern("reason", true),
  objection: pattern("objection", true),
  evidence: pattern("evidence", false),
  thesis: pattern("thesis", false),
  conclusion: pattern("conclusion", true),
};

const LABELS: Record<LabelRole, string> = {
  claim:
    "claim|thesis|tesis|afirmación|thèse|these|behauptung|tese|afirmação|tesi|affermazione|stelling|bewering|दावा|论点|論點|主张|主張",
  reason:
    "reason|razón|motivo|raison|motif|grund|begründung|razão|ragione|reden|argument|argumento|argomento|कारण|तर्क|理由|原因",
  evidence:
    "evidence|evidencia|prueba|pruebas|preuve|preuves|beleg|belege|beweis|nachweis|evidência|prova|prove|bewijs|प्रमाण|सबूत|证据|證據|証拠|根拠",
  objection:
    "objection|counter-?argument|objeción|contraargumento|contre-argument|einwand|gegenargument|objeção|contra-argumento|obiezione|controargomento|bezwaar|tegenargument|आपत्ति|反对|反對|反论|反論|反对意见|異議",
  rebuttal:
    "rebuttal|réplica|refutación|respuesta|réfutation|réponse|erwiderung|widerlegung|resposta|refutação|replica|confutazione|weerlegging|उत्तर|खंडन|反驳|反駁|再反論",
};

const LABEL = new RegExp(
  `^(?:${(Object.keys(LABELS) as LabelRole[]).map((role) => `(?<${role}>${LABELS[role]})`).join("|")})\\s*[:：]\\s*`,
  "iu",
);

/** "Razón: …" — a line that says outright what it is. */
export function readLabel(sentence: string): { role: LabelRole; rest: string } | null {
  const match = LABEL.exec(sentence);
  if (!match) return null;
  const role = (Object.keys(LABELS) as LabelRole[]).find((each) => match.groups?.[each]);
  return role ? { role, rest: sentence.slice(match[0].length) } : null;
}

const heading = (words: string) => new RegExp(`^(?:${words})(?:\\s*[:：])?\\s*$`, "iu");

export const FOREIGN_HEADING = {
  objection: heading(
    "(?:las |les |die |as |le |de )?(?:objeciones|contraargumentos|críticas|objections|contre-arguments|critiques|limites|einwände|gegenargumente|kritik|risiken|objeções|contra-argumentos|obiezioni|controargomenti|critiche|bezwaren|tegenargumenten|kritiek)|आपत्तियाँ|आपत्तियां|反对意见|反對意見|反论|反論|批判|異議",
  ),
  frame: heading(
    "introducción|conclusión|conclusiones|resumen|contexto|introduction|conclusion|résumé|contexte|einleitung|einführung|fazit|schluss|zusammenfassung|hintergrund|introdução|conclusão|resumo|introduzione|conclusione|conclusioni|riassunto|inleiding|conclusie|samenvatting|परिचय|भूमिका|निष्कर्ष|सारांश|引言|导言|導言|结论|結論|摘要|序論|はじめに|おわりに|まとめ",
  ),
  sources: heading(
    "referencias|bibliografía|fuentes|notas|références|bibliographie|sources|literatur|literaturverzeichnis|quellen|quellenverzeichnis|referências|bibliografia|fontes|riferimenti|fonti|note|bronnen|literatuur|संदर्भ|स्रोत|参考文献|參考文獻|参考资料|注释|脚注",
  ),
};
