export {
  parseDocument,
  serializeDocument,
  updateFrontmatter,
  type ParsedDocument,
} from "./frontmatter";

export {
  parseToAst,
  extractOutline,
  extractMermaidBlocks,
  documentStats,
  countWords,
  deriveTitle,
  extractTags,
  type OutlineEntry,
  type DiagramBlock,
  type DocumentStats,
} from "./analyze";

export { markdownToHtml, astToMarkdown, formatMarkdown, type RenderOptions } from "./render";
export {
  rewriteRelativeLinks,
  repairRelativeLinks,
  type LinkRepair,
  relativeFromNote,
  resolveFromNote,
  isRelativeLink,
} from "./relocate";
export {
  youtubeVideoFrom,
  youtubeEmbedUrl,
  youtubeWatchUrl,
  isYoutubeUrl,
  YOUTUBE_EMBED_ORIGIN,
  type YoutubeVideo,
} from "./youtube";

export {
  extractWikilinks,
  maskCode,
  aliasesOf,
  wikilinkTargets,
  resolveWikilink,
  createLinkResolver,
  wikilinkToPath,
  buildLinkGraph,
  neighbourhood,
  remarkWikilink,
  type WikiLink,
  type LinkCandidate,
  type LinkSource,
  type LinkRef,
  type LinkGraph,
  type ResolvedWikilink,
  type WikilinkResolver,
} from "./wikilinks";

export {
  hideComments,
  linksAsWords,
  readCallout,
  type Callout,
  type CalloutTone,
} from "./callouts";
export { imageSize } from "./image-size";
export { retargetLinks } from "./retarget";
export { referencedPaths, removeReferencesTo } from "./references";

export {
  normalizePath,
  joinPath,
  dirname,
  basename,
  extname,
  stripExtension,
  isMarkdownPath,
  slugifyFilename,
  safeSegment,
  nameAsTyped,
  foldAccents,
  foldForSearch,
  uniquePath,
  isInsideFolder,
  relativeToDirectory,
} from "./paths";

export {
  diffLines,
  diffStats,
  diffWords,
  toHunks,
  type ChangeKind,
  type DiffHunk,
  type DiffLine,
  type DiffStats,
  type WordSpan,
} from "./diff";

export {
  buildTimeline,
  sparkline,
  type RevisionInput,
  type Timeline,
  type TimelineRevision,
  type SparklineGeometry,
} from "./timeline";

export {
  buildBlame,
  priorWording,
  replacedWithin,
  toBlocks,
  ageRatio,
  type Blame,
  type BlameBlock,
  type BlameLine,
  type BlameRevision,
  type PriorWording,
} from "./blame";

export {
  MAX_OUTPUT,
  OUTPUT_LANGUAGE,
  durationOf,
  formatOutput,
  isOutput,
  isRunnable,
  runnerFor,
  type RunResult,
  type Runner,
  MAX_INPUT,
  ranOutOfInput,
  readsInput,
} from "./runnable";

export {
  buildThreads,
  summariseReviews,
  type ReviewComment,
  type ReviewThread,
  type ReviewVerdict,
  type SubmittedReview,
  type ThreadOptions,
  type Verdict,
} from "./review";

export {
  formatSource,
  isCapturable,
  sourcesIn,
  type CapturedSource,
  type CitedSource,
} from "./provenance";

export {
  REPO_SCHEME,
  formatRepoTarget,
  freshnessOf,
  isRepoTarget,
  parseRepoTarget,
  pinRepoLink,
  repoTargetLabel,
  repoTargetUrl,
  repoTargetsIn,
  type LinkFreshness,
  type LinkedFile,
  type RepoTarget,
} from "./repolinks";

export {
  assessDecay,
  findPerishable,
  type DecayOptions,
  type DecayReport,
  type DecayVerdict,
  type PerishableKind,
  type PerishableMention,
} from "./decay";

export * from "./canvas";
export * from "./argument-board";
export { canvasSvg, wrapText } from "./canvas-svg";
export { checkArgument, type ArgumentCheck, type NoteLine } from "./argument-note";
export { writeOutCanvases } from "./canvas-text";

export { cardSeparator, parseCardLine, type CardLine } from "./flashcard-line";

export {
  DECK_FILE,
  cardLine,
  deckCardsOf,
  deckFile,
  deckRepoName,
  diffDecks,
  formatDeckBlock,
  parseDeckBlock,
  parseRepoAddress,
  planDeckUpdate,
  readDeckFile,
  type DeckBlockState,
  type DeckCard,
  type DeckChanges,
  type DeckPlan,
} from "./deck";

export {
  choose,
  emptyDecision,
  formatDecision,
  leading,
  parseDecision,
  scoreOf,
  type Decision,
  type DecisionOption,
  type Point,
} from "./decision";

export { textDirection } from "./direction";

export { sentenceSpans, splitSentences, type SentenceSpan } from "./sentences";
