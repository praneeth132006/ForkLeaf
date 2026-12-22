/**
 * The programming languages a code block can be set to, and how to tell which
 * one a piece of code is in.
 */

export interface CodeLanguage {
  /** What goes after the ``` fence. */
  id: string;
  label: string;
}

/**
 * What the language picker lists: coding languages, in alphabetical order.
 *
 * lowlight ships 192 grammars, most of which nobody has written a line of and
 * some of which are not languages at all. Data and document formats (JSON,
 * YAML, Markdown, diff) are deliberately absent too. Nothing is lost by it: a
 * block tagged with something outside this list is still highlighted, and
 * still shows its own tag in the picker.
 *
 * Kept sorted by label; a test holds it to that.
 */
export const CODE_LANGUAGES: readonly CodeLanguage[] = [
  { id: "x86asm", label: "Assembly" },
  { id: "c", label: "C" },
  { id: "csharp", label: "C#" },
  { id: "cpp", label: "C++" },
  { id: "clojure", label: "Clojure" },
  { id: "css", label: "CSS" },
  { id: "dart", label: "Dart" },
  { id: "elixir", label: "Elixir" },
  { id: "erlang", label: "Erlang" },
  { id: "fsharp", label: "F#" },
  { id: "fortran", label: "Fortran" },
  { id: "go", label: "Go" },
  { id: "groovy", label: "Groovy" },
  { id: "haskell", label: "Haskell" },
  { id: "html", label: "HTML" },
  { id: "java", label: "Java" },
  { id: "javascript", label: "JavaScript" },
  { id: "julia", label: "Julia" },
  { id: "kotlin", label: "Kotlin" },
  { id: "lisp", label: "Lisp" },
  { id: "lua", label: "Lua" },
  { id: "matlab", label: "MATLAB" },
  { id: "objectivec", label: "Objective-C" },
  { id: "ocaml", label: "OCaml" },
  { id: "perl", label: "Perl" },
  { id: "php", label: "PHP" },
  { id: "powershell", label: "PowerShell" },
  { id: "python", label: "Python" },
  { id: "r", label: "R" },
  { id: "ruby", label: "Ruby" },
  { id: "rust", label: "Rust" },
  { id: "scala", label: "Scala" },
  { id: "bash", label: "Shell" },
  { id: "sql", label: "SQL" },
  { id: "swift", label: "Swift" },
  { id: "typescript", label: "TypeScript" },
  { id: "vbnet", label: "VB.NET" },
];

/**
 * The fence labels people actually write, pointed at the grammar that handles
 * them. Without these, choosing HTML would have to mean writing ```xml, and a
 * block someone tagged ```py on GitHub would come back unhighlighted.
 */
export const GRAMMAR_ALIASES: Record<string, string[]> = {
  xml: ["html", "svg", "vue"],
  javascript: ["js", "jsx", "mjs", "cjs"],
  typescript: ["ts", "tsx"],
  python: ["py"],
  bash: ["sh", "zsh", "shell"],
  yaml: ["yml"],
  markdown: ["md"],
  csharp: ["cs"],
  cpp: ["c++", "cc", "hpp"],
  ruby: ["rb"],
  rust: ["rs"],
  kotlin: ["kt"],
  dockerfile: ["docker"],
  plaintext: ["text", "txt"],
};

/** Other names for a listed language, including the ones VS Code copies with. */
const LISTED_AS: Record<string, string> = {
  javascriptreact: "javascript",
  typescriptreact: "typescript",
  shellscript: "bash",
  golang: "go",
  "c#": "csharp",
  "f#": "fsharp",
  "objective-c": "objectivec",
  asm: "x86asm",
};
for (const [id, aliases] of Object.entries(GRAMMAR_ALIASES)) {
  if (!CODE_LANGUAGES.some((language) => language.id === id)) continue;
  for (const alias of aliases) LISTED_AS[alias] = id;
}

/** The listed language a tag means — `py` is Python — or the tag unchanged. */
export function canonicalLanguage(tag: string): string {
  const folded = tag.trim().toLowerCase();
  return LISTED_AS[folded] ?? (CODE_LANGUAGES.some(({ id }) => id === folded) ? folded : tag);
}

/** What a shebang line says to run, and the fence label that matches it. */
const INTERPRETERS: Record<string, string> = {
  bash: "bash",
  sh: "bash",
  zsh: "bash",
  dash: "bash",
  ksh: "bash",
  python: "python",
  python2: "python",
  python3: "python",
  node: "javascript",
  deno: "typescript",
  ruby: "ruby",
  perl: "perl",
  php: "php",
  pwsh: "powershell",
  lua: "lua",
  rscript: "r",
};

/** Commands that open a line of shell and are not ordinary English words. */
const COMMANDS =
  "sudo|apt|apt-get|brew|npm|npx|pnpm|yarn|pip|pip3|git|docker|kubectl|curl|wget|echo|cd|ls|mkdir|rm|cp|mv|chmod|chown|export|ssh|scp|grep|sed|awk|tar|whois|ping|nmap|systemctl|python3?|node|cargo";

const COMMAND = new RegExp(`^\\s*(\\$\\s+)?(${COMMANDS})\\s+(?!(is|are|was|has|and|or|can)\\b)\\S`);

/** A line that runs a well-known command — `npm install`, but not "git is…". */
export function isShellCommand(line: string): boolean {
  return COMMAND.test(line) && !/\w[.,:;!?]$/.test(line.trim());
}

type Signal = readonly [pattern: RegExp, weight: number];

/**
 * What each language looks like, and how sure each sign makes us.
 *
 * Every sign that appears adds its weight and the highest total wins. It used
 * to be a list checked top to bottom where the first match won, so one loose
 * pattern near the top decided everything: any `#include` was C++ before C was
 * asked, and `val x =` in Scala was always Kotlin.
 *
 * Hand-written rather than handed to highlight.js's automatic detection, which
 * confidently reports that a JavaScript function is an INI file.
 *
 * 5 and over: only this language writes it. 1–2: shared with its neighbours.
 */
const SIGNALS: Record<string, readonly Signal[]> = {
  php: [[/<\?(php|=)/, 20]],
  go: [
    [/^\s*package\s+\w+\s*$/m, 5],
    [/^\s*func\s+(\(\w+\s+\*?\w+\)\s*)?\w+\s*\([^)]*\)[^{\n:]*\{/m, 3],
    [/\w\s*:=\s/, 2],
    [/\bfmt\.\w+\(|\berr\s*!=\s*nil\b|\bmake\(|\bchan\s+\w|\bgo\s+func\b|\bdefer\s+\w/, 5],
    [/^\s*type\s+\w+\s+(struct|interface)\s*\{/m, 5],
  ],
  rust: [
    [/\bfn\s+\w+\s*(<[^>]*>)?\s*\(/, 5],
    [/\blet\s+mut\s+\w+/, 6],
    [/^\s*use\s+\w+(::[\w{*]+)+/m, 5],
    [/\b(println|format|vec|panic|assert_eq|eprintln)!\s*[([]/, 6],
    [/^\s*impl\b[^\n]*\{|^\s*(pub\s+)?(enum|trait|mod)\s+\w+|#\[derive/m, 3],
    [/&mut\s|&str\b|\b(Option|Result|Vec)</, 3],
    [/\blet\s+\w+(\s*:\s*[\w<>&]+)?\s*=/, 1],
  ],
  csharp: [
    [/^\s*using\s+[A-Z][\w.]*\s*;/m, 6],
    [/^\s*namespace\s+[A-Z][\w.]*\s*[;{]?\s*$/m, 4],
    [/\bConsole\.(Write|Read)\w*\(/, 6],
    [/\{\s*get;/, 6],
    [/\b(public|private|protected|internal)\s+[\w<>[\],\s]+/, 2],
    [/\bstring\[\]\s+args|\bforeach\s*\(\s*(var|\w+)\s+\w+\s+in\b|\basync\s+Task\b/, 5],
    [/^\s*(var|string|int|bool|double)\s+\w+\s*=/m, 1],
  ],
  java: [
    [/\bSystem\.(out|err|in)\b/, 6],
    [/^\s*import\s+(static\s+)?(java|javax|org|com)\.[\w.*]+\s*;/m, 6],
    [/^\s*package\s+[\w.]+\s*;/m, 5],
    [/\bpublic\s+static\s+void\s+main\b/, 5],
    [/\b(public|private|protected)\s+(static\s+|final\s+|abstract\s+)*[\w<>[\]]+/, 2],
    [/\bString(\[\])?\s+\w+|@Override\b|\bnew\s+(ArrayList|HashMap|Scanner)\b/, 3],
    [/\b(extends|implements|throws)\s+[A-Z]/, 1],
    [/^\s*(int|double|boolean|char|long|float)\s+\w+\s*[=;]/m, 1],
  ],
  c: [
    [/^\s*#\s*include\s*[<"]/m, 5],
    [/^\s*#\s*(define|ifdef|ifndef|endif|pragma)\b/m, 3],
    [/\b(printf|scanf|malloc|free|sizeof|strlen|fprintf)\s*\(/, 3],
    [
      /^\s*(int|void|char|float|double|long|unsigned|static|const)\s+\**\w+\s*\([^)]*\)\s*\{?\s*$/m,
      3,
    ],
    [/^\s*(typedef\s+)?struct\s+\w*\s*\{|\bchar\s*\*|\w->\w/m, 2],
    [/^\s*(int|char|float|double|long|unsigned)\s+\*?\w+(\[\w*\])*\s*[=;,]/m, 1],
  ],
  // On top of whatever it scores as C.
  cpp: [
    [/\bstd::/, 6],
    [/\b(cout|cin|cerr)\s*(<<|>>)/, 6],
    [/^\s*using\s+namespace\s+\w+\s*;/m, 6],
    [/^\s*#\s*include\s*<(\w+|bits\/stdc\+\+\.h)>/m, 5],
    [/^\s*template\s*<|\b(vector|unique_ptr|shared_ptr)\s*</m, 5],
    [/^\s*(public|private|protected)\s*:\s*$|\bnullptr\b|\w::~?\w/m, 3],
  ],
  objectivec: [
    [/^\s*@(interface|implementation|property|protocol)\b/m, 8],
    [/\bNS(String|Array|Log|Object|Dictionary|Integer)\b/, 6],
    [/^\s*#import\s*[<"]/m, 6],
  ],
  swift: [
    [/^\s*import\s+(Foundation|SwiftUI|UIKit|Combine|AppKit)\s*$/m, 8],
    [/\bfunc\s+\w+\s*(<[^>]*>)?\([^)]*\)\s*(async\s*)?(throws\s*)?(->\s*[^{\n]+)?\{/, 3],
    [/\bfunc\s+\w+\([^)]*\w+\s*:\s*[^)]*\)|\)\s*->\s*(String|Int|Bool|Void|some)\b/, 3],
    [/\b(guard|if)\s+(let|var)\s+\w+/, 5],
    [/\bvar\s+\w+\s*:\s*(some\s+)?[A-Z[]/, 3],
    [/\blet\s+\w+\s*(:\s*[A-Z[][\w<>[\]?]*)?\s*=/, 1],
    [/@(State|Published|main|objc|IBOutlet)\b/, 4],
    [/\\\(\w+/, 3],
  ],
  kotlin: [
    [/\bfun\s+(<[^>]+>\s*)?[\w.]+\s*\(/, 5],
    [/\bdata\s+class\s+\w+/, 6],
    [/\bval\s+\w+\s*(:\s*\w+[<>?\w]*\s*)?=/, 2],
    [/\bprintln\(/, 1],
    [/\?\.\w+|\?:\s|\bwhen\s*(\([^)]*\))?\s*\{/, 1],
  ],
  scala: [
    [/^\s*(case\s+class|object|trait)\s+\w+/m, 5],
    [/\bdef\s+\w+\s*(\[[^\]]+\])?(\([^)]*\))*\s*(:\s*[\w[\]]+\s*)?=/, 5],
    [/\bval\s+\w+\s*(:\s*\w+\s*)?=/, 2],
    [/^\s*import\s+scala\./m, 8],
    [/\bprintln\(/, 1],
  ],
  dart: [
    [/^\s*import\s+['"](package|dart):/m, 10],
    [/\bWidget\s+build\(|\bextends\s+State(less|ful)Widget\b/, 8],
    [/^\s*void\s+main\(\s*(List<String>\s+\w+)?\)\s*(async\s*)?(\{|=>)/m, 4],
    [/^\s*final\s+\w+\s*=|\blate\s+\w+/m, 2],
  ],
  javascript: [
    [/\b(const|let)\s+([\w$]+|[{[][^=\n]*[}\]])\s*=/, 3],
    [/\bvar\s+[\w$]+\s*=/, 2],
    [/\bfunction\s*\*?\s*[\w$]*\s*\([^)]*\)\s*\{/, 3],
    [/\)\s*=>|\b\w+\s*=>\s*[\w({[]/, 3],
    [/\bconsole\.\w+\(/, 6],
    [/\b(document|window|module|process)\.\w+|\brequire\(/, 4],
    [
      /^\s*import\s+[^;\n]*\bfrom\s*["'`]|^\s*import\s+["']|^\s*export\s+(default|const|function|class|async|\{)/m,
      6,
    ],
    [/===|!==|\bawait\s+\w|\basync\s+(function|\()/, 2],
    [/\bclassName=|\buse(State|Effect|Ref|Memo)\(/, 5],
    [/\bnew\s+(Promise|Map|Set|Date|Error)\b|\btypeof\s+\w/, 2],
  ],
  // On top of whatever it scores as JavaScript.
  typescript: [
    [/^\s*(export\s+)?(declare\s+)?interface\s+\w+[^{\n]*\{/m, 4],
    [/^\s*(export\s+)?type\s+\w+(<[^>]+>)?\s*=/m, 5],
    [/[\w)\]?]\s*:\s*(string|number|boolean|void|unknown|any|never)\b(\[\])?/, 5],
    [/\bas\s+(const|string|number|unknown|any)\b|\bimport\s+type\b/, 5],
    [
      /\b(const|let)\s+\w+\s*:\s*[A-Z]\w*|\buse(State|Ref)<|:\s*(Promise|Record|Array|React)[<.]/,
      5,
    ],
    [/^\s*(private|public|readonly)\s+\w+\s*[:(]/m, 2],
  ],
  python: [
    [/^\s*(async\s+)?def\s+\w+\s*\([^)]*\)?.*:\s*(#.*)?$/m, 6],
    [/^\s*class\s+\w+(\([^)]*\))?\s*:\s*$/m, 6],
    [/^\s*from\s+[\w.]+\s+import\s/m, 7],
    [/^\s*import\s+\w+(\.\w+)*(\s+as\s+\w+)?(\s*,\s*\w+)*\s*$/m, 4],
    [/^\s*(if|elif|else|for|while|try|except|finally|with)\b[^{};]*:\s*(#.*)?$/m, 4],
    [/\bself\.\w+|\b__\w+__\b|\bNone\b|\bTrue\b|\bFalse\b|\bf["']/, 3],
    [/(^|[\s(=])(print|len|range|input|str|int)\(/m, 2],
    [/^\s*print\(.*\)\s*$/m, 2],
    [/\[[^\]\n]+\sfor\s+\w+\s+in\s/, 5],
  ],
  ruby: [
    [/^\s*require(_relative)?\s+['"]/m, 6],
    [/^\s*def\s+[\w.?!]+(\s*\([^)]*\))?\s*$/m, 4],
    [/\bdo\s*\|[^|]+\|/, 6],
    [/^\s*puts\s/m, 5],
    [/^\s*end\s*$/m, 2],
    [/\battr_(accessor|reader|writer)\b|(^|\s)@\w+\s*=|\.(each|nil\?|empty\?)\b/m, 3],
  ],
  lua: [
    [/^\s*local\s+(function\s+)?\w+/m, 4],
    [/\bfunction\s*[\w.:]*\s*\([^)]*\)\s*$/m, 3],
    [/^\s*(else)?if\b.*\bthen\s*$|^\s*for\b.*\bdo\s*$/m, 2],
    [/^\s*end\)?\s*$/m, 2],
    [/\bi?pairs\(|~=|\w\s*\.\.\s*\S/, 3],
  ],
  elixir: [
    [/^\s*defmodule\s+[\w.]+\s+do\s*$/m, 10],
    [/^\s*defp?\s+\w+.*\bdo\s*$/m, 6],
    [/\|>/, 3],
    [/\bIO\.(puts|inspect)\b/, 5],
  ],
  haskell: [
    [/^\s*[\w']+\s*::\s*\S.*$/m, 5],
    [/^\s*(module\s+[\w.]+.*\bwhere|import\s+qualified|import\s+(Data|Control)\.)/m, 6],
    [/^\s*(data|newtype|instance)\s+[A-Z]\w*.*(=|where)/m, 4],
    [/\bputStrLn\b|\s<-\s/, 2],
  ],
  perl: [
    [/^\s*use\s+(strict|warnings)\s*;/m, 10],
    [/^\s*my\s+[$@%(]/m, 6],
    [/^\s*sub\s+\w+\s*\{/m, 5],
    [/=~\s*[ms]?\//, 4],
  ],
  r: [
    [/^\s*[\w.]+\s*<-\s*\S/m, 4],
    [/^\s*library\(\w+\)/m, 6],
    [/<-\s*function\s*\(|\bdata\.frame\(|%>%/, 6],
    [/(<-|=)\s*c\(|\bggplot\(/, 4],
  ],
  sql: [
    [/^\s*select\b[\s\S]+?\bfrom\s+[\w."`[]+/im, 6],
    [
      /^\s*(insert\s+into|create\s+(or\s+replace\s+)?(table|view|index|database)|alter\s+table|drop\s+table|delete\s+from|update\s+\w+\s+set)\b/im,
      7,
    ],
    [/^\s*(where|(inner|left|right|full)\s+join|group\s+by|order\s+by)\b/im, 2],
    [/\b(varchar|primary\s+key|not\s+null)\b/i, 4],
  ],
  html: [
    [/<!doctype\s+html/i, 20],
    [
      /^\s*<(html|head|body|div|section|main|nav|header|footer|form|table|ul|p|a|span|h[1-6]|button|img|script|style|link|meta|input)\b[^>]*>/im,
      3,
    ],
    [
      /<\/(html|head|body|div|section|main|nav|header|footer|form|table|ul|li|p|a|span|h[1-6]|button|script|style)>/i,
      3,
    ],
    [/\s(class|href|src)=/, 1],
  ],
  xml: [[/^\s*<\?xml\b/, 20]],
  css: [
    [/^\s*[.#&:*]?[a-zA-Z][^{};()=\n]*(\([^)\n]*\))?[^{};()=\n]*\{\s*[\w-]+\s*:\s*[^;{}]+;/m, 5],
    [/^\s*[.#][\w-]+[^{}\n=]*\{\s*$/m, 3],
    [/^\s*@(media|import|keyframes|font-face|tailwind|apply)\b/m, 6],
    [
      /^\s*(color|background|margin|padding|display|font-[\w]+|width|height|border)[\w-]*\s*:\s*[^;{}]+;/m,
      4,
    ],
    [/:\s*-?[\d.]+(px|rem|em|vh|vw|%)|:\s*#[0-9a-f]{3,8}\b|\bvar\(--/i, 2],
  ],
  powershell: [
    [
      /\b(Get|Set|New|Remove|Write|Import|Start|Stop|Invoke|ConvertTo|Select|Where|ForEach)-[A-Z]\w+/,
      7,
    ],
    [/^\s*param\s*\(|\s-(eq|ne|gt|lt|like|match)\s/im, 2],
    [/^\s*\$\w+\s*=/m, 2],
  ],
  dockerfile: [
    [/^FROM\s+\S+/m, 5],
    [/^(RUN|CMD|ENTRYPOINT|COPY|WORKDIR|EXPOSE|ENV)\s+\S/m, 3],
  ],
  diff: [[/^(diff --git\s|@@ -\d+(,\d+)? \+\d+(,\d+)? @@)/m, 20]],
  bash: [
    [new RegExp(`^\\s*(\\$\\s+)?(${COMMANDS})\\s+\\S`, "m"), 3],
    [/(^|\s)--?[a-zA-Z][\w-]*(\s|=|$)/m, 1],
    [/\s\|\s*[a-z]\w*(\s|$)|\s>>?\s*[\w./"$]|&&\s*[a-z]|(^|\s)\.\/\S/m, 1],
    [/"?\$\{?\w+\}?"?/, 1],
    [/^\s*[A-Za-z_]\w*=("|\$|[\w./]|$)/m, 2],
    [/^\s*(fi|done|esac)\s*$/m, 6],
    [/\b(if|while)\s+\[\[?\s|;\s*(then|do)\s*$/m, 6],
    [/^\s*\w+\s*\(\)\s*\{\s*$/m, 3],
  ],
};

/** Languages judged on the text as it is, because their signs live in strings. */
const READS_STRINGS = new Set([
  "php",
  "bash",
  "html",
  "xml",
  "dart",
  "perl",
  "powershell",
  "dockerfile",
  "diff",
  "css",
  "swift",
]);

/** Enough to name a language. */
const NAMED = 3;

/** Enough to say the text is code at all, with no other evidence. */
const CERTAIN = 6;

export interface LanguageGuess {
  language: string;
  /** True when the text can hardly be anything else. */
  certain: boolean;
}

/** The language a piece of code is in, or null when nothing says clearly. */
export function guessLanguage(text: string): LanguageGuess | null {
  const shebang = /^#!\s*(?:\S*\/)?(?:env\s+)?(\w+)/.exec(text);
  if (shebang) {
    const named = INTERPRETERS[shebang[1]!.toLowerCase()];
    if (named) return { language: named, certain: true };
  }

  // JSON before the rest: it is the one format that can be *proved* rather
  // than guessed at.
  const trimmed = text.trim();
  if (/^[[{]/.test(trimmed) && isJson(trimmed)) {
    return { language: "json", certain: /^[[{]\s*["{[]/.test(trimmed) };
  }

  // A query inside a Python string is still Python, so what is quoted and what
  // is commented out does not get a vote.
  const bare = withoutQuotes(text);
  const scores = new Map<string, number>();
  for (const [language, signals] of Object.entries(SIGNALS)) {
    const subject = READS_STRINGS.has(language) ? text : bare;
    let score = 0;
    for (const [pattern, weight] of signals) if (pattern.test(subject)) score += weight;
    scores.set(language, score);
  }

  // The two supersets: neither counts without a sign of its own, and with one
  // it is at least as likely as the language it extends.
  extend(scores, "cpp", "c");
  extend(scores, "typescript", "javascript");
  // A page with a script or a stylesheet in it is a page.
  if (/^\s*<[a-z!]/i.test(text)) scores.set("html", scores.get("html")! * 3);

  let best = "";
  let top = 0;
  for (const [language, score] of scores) {
    if (score > top) [best, top] = [language, score];
  }
  if (top >= NAMED) return { language: best, certain: top >= CERTAIN };

  // Last because a single colon is the weakest signal in this file.
  if (isYaml(text)) return { language: "yaml", certain: isNestedYaml(text) };

  return null;
}

/** The language's fence label, or `""` when nothing says clearly. */
export function detectLanguage(text: string): string {
  return guessLanguage(text)?.language ?? "";
}

function extend(scores: Map<string, number>, language: string, base: string): void {
  const own = scores.get(language)!;
  if (own > 0) scores.set(language, own + scores.get(base)!);
}

function withoutQuotes(text: string): string {
  return text
    .replace(/"""[\s\S]*?"""|'''[\s\S]*?'''/g, '""')
    .replace(/^\s*(\/\/|\*|--\s|#\s).*$/gm, "")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/"(?:[^"\\\n]|\\.)*"/g, '""')
    .replace(/'(?:[^'\\\n]|\\.)*'/g, "''");
}

function isJson(text: string): boolean {
  try {
    JSON.parse(text);
    return true;
  } catch {
    return false;
  }
}

const YAML_PAIR = /^\s*(-\s+)?[\w./-]+:(\s|$)/;

function isYaml(text: string): boolean {
  const lines = text.split("\n").filter((line) => line.trim() !== "");
  if (lines.length < 2) return false;
  return lines.filter((line) => YAML_PAIR.test(line)).length / lines.length >= 0.7;
}

/** A key with its value indented beneath it — which "Name: Priya" never has. */
function isNestedYaml(text: string): boolean {
  return /^\s*[a-z][\w./-]*:\s*\n\s+(-\s+)?[\w./-]+:(\s|$)/m.test(text);
}
