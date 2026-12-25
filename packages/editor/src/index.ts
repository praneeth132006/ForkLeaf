export { MarkdownEditor, type MarkdownEditorProps } from "./MarkdownEditor";
export { WysiwygEditor, markdownOf, type WysiwygEditorProps } from "./WysiwygEditor";
export {
  SourceEditor,
  type SourceEditorProps,
  type SourceEditorHandle,
  type CursorPosition,
} from "./SourceEditor";
export { Preview, type PreviewProps } from "./Preview";
export {
  EditorToolbar,
  type EditorToolbarProps,
  type InsertAction,
  type ToolbarSurface,
  type FormatMark,
  type BlockStyle,
  type TableCommands,
} from "./EditorToolbar";
export {
  INSERT_DEFINITIONS,
  insertActionsFor,
  insertDefinitionsFor,
  filterInsertActions,
  runRichAction,
  runSourceAction,
  type InsertDefinition,
  type InsertSurface,
  type ActionContext,
} from "./insert-actions";
export { Modal, type ModalProps } from "./ui/Modal";
export { ImageDialog, type ImageDialogProps } from "./ui/ImageDialog";
export { LinkDialog, type LinkDialogProps } from "./ui/LinkDialog";
export { type ImageBridge, imagesFrom, isEditableImage, IMAGE_ACCEPT } from "./images";
export {
  type LinkBridge,
  type LinkTarget,
  wikilinkResolver,
  handleLinkClick,
  handleWikilinkClick,
} from "./links";
export { Wikilink, type WikilinkOptions } from "./extensions/Wikilink";
export { EnterIsALineBreak } from "./extensions/EnterIsALineBreak";
export { ResolvedImage, type ResolvedImageOptions } from "./extensions/ResolvedImage";
export { YoutubeEmbed } from "./extensions/YoutubeEmbed";
export {
  FlashcardBlock,
  type FlashcardBridge,
  type FlashcardFace,
  type FlashcardGrade,
} from "./extensions/FlashcardBlock";
export { CanvasBlock, type CanvasBridge } from "./extensions/CanvasBlock";
export {
  ReadingBlock,
  type ReadingBridge,
  type ReadingChoice,
  type ReadingPassage,
} from "./extensions/ReadingBlock";
export {
  CourseBlock,
  type CourseBridge,
  type CourseData,
  type CourseLesson,
  type CourseQuestion,
} from "./extensions/CourseBlock";
export { DeckBlock, type DeckBridge } from "./extensions/DeckBlock";
export { HandsFreeBlock, browserSpeech, type SpeechKit } from "./extensions/HandsFreeBlock";
export {
  ClaimChecker,
  claimCheckerKey,
  type ClaimBridge,
  type ClaimVerdict,
} from "./extensions/ClaimChecker";
export { DecisionBlock } from "./extensions/DecisionBlock";
export { judgeAnswer, commandOf, type Verdict, type VoiceCommand } from "./hands-free";
export {
  CanvasBoard,
  readUrl,
  type CanvasBoardProps,
  type CanvasNoteChoice,
} from "./canvas/CanvasBoard";

export { DiagramStudio, type DiagramStudioProps, type StudioView } from "./mermaid/DiagramStudio";
export {
  diagramPopoutSupported,
  useDiagramPopoutHost,
  useDiagramPopoutSession,
  sweepSessions,
  DIAGRAM_POPOUT_PATH,
  type DiagramPopoutHost,
  type DiagramPopoutSession,
  type DiagramLinkStatus,
} from "./mermaid/popout";
export { VisualBuilder, type VisualBuilderProps } from "./mermaid/VisualBuilder";
export { SequenceCanvas, type SequenceCanvasProps } from "./mermaid/SequenceCanvas";
export { TemplateGallery, type TemplateGalleryProps } from "./mermaid/TemplateGallery";
export { DiagramTypePicker, type DiagramTypePickerProps } from "./mermaid/DiagramTypePicker";
export { TemplateThumbnail } from "./mermaid/TemplateThumbnail";
export { Cheatsheet, type CheatsheetProps } from "./mermaid/Cheatsheet";
export { useDiagramSvg } from "./mermaid/useDiagramSvg";
export { closedShapes } from "./closed-shapes";
export { useDocumentTheme, type DocumentTheme } from "./useDocumentTheme";

export {
  MermaidBlock,
  type MermaidBlockOptions,
  type SavePicture,
} from "./extensions/MermaidBlock";
export { markdownSlashCommands, markdownSlashSource } from "./codemirror/slash-markdown";
export { readSlashState, type SlashState } from "./extensions/SlashCommands";
export {
  findWords,
  matchCase,
  worthChecking,
  SuggestionBubble,
  type SpellBridge,
  type FoundWord,
} from "./spelling";
export { Spelling, spellingKey } from "./extensions/Spelling";
export { spellingExtension } from "./codemirror/spelling";
export {
  Glossary,
  glossaryKey,
  glossaryDecorations,
  type GlossaryBridge,
  type GlossaryDefinition,
} from "./extensions/Glossary";
export type { RunBridge } from "./extensions/CodeBlock";
export type { QueryBridge } from "./extensions/QueryResult";
export { LiveCodeBlock, type LiveCodeBridge } from "./extensions/LiveCodeBlock";
export {
  parseLiveCode,
  serializeLiveCode,
  extractCode,
  sameCode,
  diffLines,
  type LiveCodeSpec,
} from "./live-code";
