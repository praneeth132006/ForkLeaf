"use client";

import { tabKeys, tabStop } from "@/lib/tab-keys";
import React, {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useRouter, useSearchParams } from "next/navigation";
import dynamic from "next/dynamic";
import type {
  CanvasBridge,
  CursorPosition,
  ClaimBridge,
  DeckBridge,
  ImageBridge,
  LinkBridge,
} from "@forkleaf/editor";
import {
  describeRepo,
  listChangesSince,
  lookUpReference,
  readRepoFile,
  readSharedDeck,
  shareDeck,
} from "@/lib/gateway";
import { useInlineFlashcards } from "@/lib/inline-flashcards";
import { useSpacedReading } from "@/lib/spaced-reading";
import type { GlossaryBridge, LiveCodeBridge } from "@forkleaf/editor";
import { setSpellingEnabled, spellingEnabled, useSpelling } from "@/lib/spelling";
import { useCourseBridge } from "@/lib/course-bridge";
import { GITHUB_SIGN_IN_URL } from "@/lib/constants";
import { trackSignInStarted } from "@/lib/funnel";
import { mapNote, noteMapMarkdown } from "@/lib/note-map";
import { mapArgument } from "@/lib/argument-map";
import { buildSupportIndex, checkClaim, type SupportIndex } from "@/lib/claims";
import { badgeMarkdown } from "@/lib/notebook-health";
import { formatMonthlyPage, monthlyPagePath, summariseMonth } from "@/lib/monthly-learning";
import { displayTitle, parseCitation, type PdfCitation } from "@forkleaf/pdf";
import type { EditorViewMode, Note, NoteFrontmatter, Workspace } from "@forkleaf/types";
import {
  deriveTitle,
  extractTags,
  parseDocument,
  dirname,
  countWords,
  extname,
  joinPath,
  nameAsTyped,
  neighbourhood,
  parseRepoTarget,
  referencedPaths,
  type RepoTarget,
  serializeDocument,
  slugifyFilename,
  stripExtension,
  uniquePath,
} from "@forkleaf/markdown-engine";
import { useNotebook } from "@/hooks/useNotebook";
import { usePublishedPages } from "@/hooks/usePublishedPages";
import { useLinks } from "@/hooks/useLinks";
import { useLocalFiles } from "@/hooks/useLocalFiles";
import type { PdfTextEntry, TreeNode } from "@forkleaf/types";
import type { LocalFile, LocalPdf } from "@/lib/local-files";
import { usePdfReader } from "@/hooks/usePdfReader";
import { PdfReader } from "@/components/PdfReader";
import {
  localSource,
  pdfLinkTarget,
  pdfPathFor,
  readerUrl,
  repoSource,
  toBase64,
  whyCannotSave,
  type PdfSource,
} from "@/lib/pdf-source";
import {
  commitToBranch,
  createBranch,
  deleteBranch,
  openPullRequest,
  acceptSuggestion,
} from "@/lib/gateway";
import { carriesOpenableFile } from "@/lib/local-files";
import { insertionFor, quoteMarkdown, referenceMarkdown } from "@/lib/pdf-quote";
import { mentionsOfPdf, type PdfMention } from "@/lib/pdf-mentions";
import { pagesOf, readDocumentText } from "@/lib/pdf-index";
import { withCorrectedPage, type CitationCheck } from "@/lib/citation-audit";
import { paperNote } from "@/lib/note-from-paper";
import { anchorsFor, lineForPage, pageForLine } from "@/lib/pdf-follow";
import { describeTry, parseTryBranch, tryBranchFor } from "@/lib/try-branch";
import { formatPageText, parsePageText, textPathFor } from "@/lib/pdf-text-file";
import {
  highlightsPathFor,
  parseHighlights,
  withHighlight,
  withoutHighlight,
} from "@/lib/pdf-highlights";
import { FreshnessDialog } from "@/components/FreshnessDialog";
import { TasksDialog } from "@/components/TasksDialog";
import { DeletedNotesDialog } from "@/components/DeletedNotesDialog";
import { RecentlyDeletedDialog } from "@/components/RecentlyDeletedDialog";
import { GraphDialog } from "@/components/GraphDialog";
import { FolderViewsDialog, type FolderView } from "@/components/FolderViewsDialog";
import { FlashcardsDialog } from "@/components/FlashcardsDialog";
import { PresentMode } from "@/components/PresentMode";
import { mapOfContents, withMapOfContents } from "@/lib/map-of-contents";
import { SCHEDULE_FIELDS, scheduledNote } from "@/lib/scheduled-notes";
import { recordVisit } from "@/lib/note-memory";
import {
  mapRemotePictures,
  mayLoad,
  onRemoteChoice,
  parseRemoteChoice,
  readRemoteChoice,
  remoteHost,
  remotePictures,
  waitingPicture,
  writeRemoteChoice,
} from "@/lib/remote-pictures";
import { RemotePicturesBar } from "@/components/RemotePicturesBar";
import { eraseLocalData } from "@/lib/erase-local";
import { reversals, withReason, type Reversal } from "@/lib/changes-of-mind";
import { ChangesOfMindDialog } from "@/components/ChangesOfMindDialog";
import { LineageDialog } from "@/components/LineageDialog";
import { SwitchDialog } from "@/components/SwitchDialog";
import { ShareEncryptDialog } from "@/components/ShareEncryptDialog";
import {
  ENCRYPTED_FOLDERS_PATH,
  KEYS_FOLDER,
  folderRuleFor,
  formatFolderRules,
  isShared,
  keyPath,
  openKey,
  parseFolderRules,
  parseKeyFile,
  pin,
  readersOf,
  sealShared,
  validName,
  type Identity,
  type KeyFile,
} from "@/lib/shared-encryption";
import { SCHEDULE_PATH, findCards, parseSchedule, wantsClozes } from "@/lib/flashcards";
import { useSettled } from "@/hooks/useSettled";
import { announce } from "@/lib/announce";
import { gently } from "@/lib/scroll-motion";
import { cardsInNotes, useDueCount } from "@/lib/flashcard-due";
import { cardsRequest, readCardReply } from "@/lib/ai-cards";
import { STUDY_LOG_PATH, parseLog, recordReview, streak, thisWeek } from "@/lib/study-log";
import { useAssistantKey, useAssistantSettings } from "@/hooks/useAssistant";
import { isReady, provider as assistantProvider, streamChat } from "@/lib/assistant";
import {
  formatWeeklyReview,
  isoWeek,
  summariseWeek,
  weeklyReviewPath,
  weeklyReviewTitle,
  staleEntries,
  type StaleEntry,
} from "@/lib/weekly-review";
import { daysBefore, deletedSince } from "@/lib/deleted-notes";
import { SaveDialog } from "@/components/SaveDialog";
import { NotebookLoading } from "@/components/NotebookLoading";
import { MindDialog } from "@/components/MindDialog";
import { EncryptDialog } from "@/components/EncryptDialog";
import { VoiceNoteDialog } from "@/components/VoiceNoteDialog";
import { ImportDialog } from "@/components/ImportDialog";
import { ToolsDialog } from "@/components/ToolsDialog";
import { resurface, type Resurfaced } from "@/lib/resurface";
import { formatCard, withCards } from "@/lib/flashcard-suggestions";
import { AskDialog } from "@/components/AskDialog";
import { ContradictionsDialog } from "@/components/ContradictionsDialog";
import { GlossaryDialog } from "@/components/GlossaryDialog";
import { ClaimsBar } from "@/components/ClaimsBar";
import { CalendarDialog } from "@/components/CalendarDialog";
import { ExamDialog } from "@/components/ExamDialog";
import { OcrDialog } from "@/components/OcrDialog";
import { BookQuoteDialog } from "@/components/BookQuoteDialog";
import { FollowingDialog } from "@/components/FollowingDialog";
import { StudyRoomDialog } from "@/components/StudyRoomDialog";
import { readStudyRoom, shareStudyProgress } from "@/lib/gateway";
import {
  FOLLOWING_PATH,
  followingNote,
  markSeen,
  parseFollowing,
  readSeen,
  seenSince,
  withFollowed,
  withoutFollowed,
  type Followed,
} from "@/lib/following";
import { BOOKS_FOLDER, bookNote, bookTitles, isBookNote, withQuote } from "@/lib/book-quotes";
import { EXAM_FOLDER } from "@/lib/exam";
import { definitionsIn, glossaryFrom, type GlossaryEntry } from "@/lib/glossary";
import { dismissContradiction, readDismissedContradictions } from "@/lib/contradictions";
import {
  MEETING_FOLDER,
  extractMeeting,
  meetingNote,
  nextMeeting,
  withMeetingSummary,
} from "@/lib/meeting";
import { plainText } from "@/lib/mind";
import { CanvasDialog, type CanvasNoteChoice } from "@/components/CanvasDialog";
import { ExplainBack } from "@/components/ExplainBack";
import {
  canvasTitle,
  emptyCanvas,
  isCanvasPath,
  newCanvasPath,
  serializeCanvas,
} from "@/lib/canvas";
import { surveyNotebook } from "@/lib/notebook-freshness";
import { ConnectAssistantDialog } from "@/components/ConnectAssistantDialog";
import type { InsertAction } from "@forkleaf/editor";
import { isSavedOnGitHub, mindItemsFromSaves, type SavesListing } from "@/lib/saved-items";
import { voiceNoteMarkdown } from "@/lib/voice";
import { UnlockPanel } from "@/components/UnlockPanel";
import { isEncrypted } from "@/lib/encryption";
import { AUTO_LOCK_MINUTES, useAutoLock } from "@/hooks/useAutoLock";
import { SealedNotesContext } from "@/components/SealedNotice";
import { useEncryptedNotes } from "@/hooks/useEncryptedNotes";
import {
  INBOX_FOLDER,
  bookmarklet,
  appendHighlight,
  findSaved,
  inboxNote,
  isSaveRequest,
  parseSaveRequest,
} from "@/lib/inbox";
import { setTaskDone, setTaskText } from "@/lib/tasks";
import { formatValue } from "@/lib/folder-views";
import {
  dailyTemplate,
  journalFolder,
  setNoteFolder,
  templateFolder,
  dailyNotePath,
  dateStamp,
  defaultDailyNote,
  isTemplatePath,
  noteFromTemplate,
  templateFromNote,
  templatesIn,
  type Template,
} from "@/lib/templates";
import { startersFor } from "@/lib/starter-templates";
import { writtenOn } from "@/lib/due-date";
import { TimeMachineDialog } from "@/components/TimeMachineDialog";
import { NotebookReplayDialog } from "@/components/NotebookReplayDialog";
import { SuggestionsDialog } from "@/components/SuggestionsDialog";
import { DocumentVersionsDialog } from "@/components/DocumentVersionsDialog";
import { ExperimentCompareDialog } from "@/components/ExperimentCompareDialog";
import { BorrowDialog } from "@/components/BorrowDialog";
import { CitationsDialog } from "@/components/CitationsDialog";
import { isPdfPath } from "@/lib/media";
import { useTheme } from "@/hooks/useTheme";
import { ColumnResizer } from "@/components/ColumnResizer";
import { useColumnWidth } from "@/hooks/useColumnWidth";
import { EditorSidebar } from "@/components/EditorSidebar";
import { EditorRightPanel } from "@/components/EditorRightPanel";
import { AssistantPanel } from "@/components/AssistantPanel";
import { Walkthrough } from "@/components/Walkthrough";
import { useWalkthrough } from "@/hooks/useWalkthrough";
import { SAMPLE_NOTE, SAMPLE_TITLE } from "@/lib/sample-note";
import { walkthroughSteps } from "@/lib/walkthrough";
import { ConversationPanel } from "@/components/ConversationPanel";
import { SidePanelTabs, type SideView } from "@/components/SidePanelTabs";
import { useNoteConversation, type ConversationTarget } from "@/hooks/useNoteConversation";
import { useLounge } from "@/hooks/useLounge";
import { useLiveActivity } from "@/hooks/useLiveActivity";
import { useConversationAlerts } from "@/hooks/useConversationAlerts";
import { readNotifyMode } from "@/lib/notify";
import { LoungeDialog } from "@/components/LoungeDialog";
import { SaveThreadDialog } from "@/components/SaveThreadDialog";
import { DiscussSelection } from "@/components/DiscussSelection";
import { findQuoteRange, passageStatus } from "@/lib/passages";
import { CONVERSATION_FOLDER, summaryRequest, threadToNote, transcriptOf } from "@/lib/thread-note";
import type { NoteDiscussionDto } from "@forkleaf/github-client";
import { EditorStatusBar } from "@/components/EditorStatusBar";
import { EditorTabs } from "@/components/EditorTabs";
import { ConflictDialog } from "@/components/ConflictDialog";
import { ExportDialog } from "@/components/ExportDialog";
import { ConnectRepoDialog } from "@/components/ConnectRepoDialog";
import { ProposeChangesDialog } from "@/components/ProposeChangesDialog";
import { PublishDialog } from "@/components/PublishDialog";
import { PublishBookDialog } from "@/components/PublishBookDialog";
import { HelpDialog } from "@/components/HelpDialog";
import { HistoryDialog } from "@/components/HistoryDialog";
import { ReviewPanel } from "@/components/ReviewPanel";
import { LinkFileDialog } from "@/components/LinkFileDialog";
import { RepoFileDialog } from "@/components/RepoFileDialog";
import { LinkHoverCard } from "@/components/LinkHoverCard";
import { CaptureDialog } from "@/components/CaptureDialog";
import { Dialog } from "@/components/Dialog";
import { PromptDialog, type PromptRequest } from "@/components/PromptDialog";
import { CommandPalette, type Command } from "@/components/CommandPalette";
import { SettingsDialog } from "@/components/SettingsDialog";
import { BibliographyDialog } from "@/components/BibliographyDialog";
import { HidePartsDialog } from "@/components/HidePartsDialog";
import { ReadLinkDialog } from "@/components/ReadLinkDialog";
import { ShortcutsDialog } from "@/components/ShortcutsDialog";
import { keysOf, readShortcuts, saveShortcuts, type Shortcut } from "@/lib/shortcuts";
import { withReferences } from "@/lib/bibliography";
import { StorageDialog } from "@/components/StorageDialog";
import { VersionsDialog } from "@/components/VersionsDialog";
import { useVersions } from "@/hooks/useVersions";
import { saveBackup } from "@/lib/backup";
import { keepVersion, versionsOf } from "@/lib/versions";
import { isEnglish, noteLanguage } from "@/lib/note-language";
import { dropTicked, untickAll } from "@/lib/lists";
import { splitNote } from "@/lib/split-note";
import {
  PRIVATE_LOCK_MINUTES,
  onPrivateMode,
  privateMode,
  setPrivateMode,
} from "@/lib/private-mode";
import type { QueryBridge } from "@forkleaf/editor";
import { runQuery } from "@/lib/note-query";
import { onSimpleMode, setSimpleMode, simpleMode, simpler } from "@/lib/simple-mode";
import { finishCommands } from "@/lib/command-list";
import { StorageBlocked } from "@/components/StorageBlocked";
import { BootScreen } from "@/components/BootScreen";
import { LocalOnlyBanner } from "@/components/LocalOnlyBanner";
import { ContextMenu, useContextMenu, type MenuItem } from "@/components/ContextMenu";
import {
  fetchSession,
  listNoteHistory,
  readNoteAtCommit,
  readNotebookAt,
  signOut,
} from "@/lib/gateway";
import { ThenAndNowDialog } from "@/components/ThenAndNowDialog";
import { ReceiptsDialog } from "@/components/ReceiptsDialog";
import { postHogReset } from "@/lib/posthog";
import {
  assetPathFor,
  localAssetSrc,
  portableAssetSrc,
  relativeSrc,
  resolveImageSrc,
} from "@/lib/assets";
import { revealAsset } from "@/lib/reveal-asset";
import { imageTypeFor } from "@/lib/media";
import { collectFilePaths, collectFolders, notePlacement } from "@/lib/tree";
import { hasRelativeImages, repairNoteLinks } from "@/lib/repair-links";
import { excerptOf, flattenTree, isMarkdown } from "@/lib/library";
import { track } from "@/lib/firebase/analytics";
import { upsertUserProfile } from "@/lib/firebase/users";
import { useInstalledAppZoomGuard } from "@/hooks/useInstalledAppZoomGuard";

/**
 * The editor is browser-only: it reaches for IndexedDB and builds a
 * ProseMirror/CodeMirror DOM on mount, neither of which the server can produce.
 */
const MarkdownEditor = dynamic(
  () => import("@forkleaf/editor").then((module) => module.MarkdownEditor),
  {
    ssr: false,
    loading: () => (
      <div className="p-8 text-sm text-[var(--fl-muted)]" aria-busy="true">
        Loading editor…
      </div>
    ),
  },
);

/**
 * Where this device prefers to open a PDF.
 *
 * Three answers, because there are three genuinely different things people do
 * with a document: read it (here, full width, in the window they are already
 * in), write from it (beside the note), or keep it open while working on
 * something else (a browser tab of its own).
 *
 * Read through `useSyncExternalStore` rather than copied into state by an
 * effect. `localStorage` is exactly what that hook is for — a value owned by
 * the browser rather than by React — and it gets two things for free: the
 * server render agrees with the first client render, and a change made in one
 * ForkLeaf tab reaches the others, so the setting does not drift between two
 * windows of the same notebook.
 */
type PdfPlacement = "document" | "beside" | "tab";

/**
 * Whether the window is wide enough for columns beside the note.
 *
 * The same width the side column's own classes use: any narrower, and two
 * columns left the note about forty characters across. Below it the column is a
 * drawer that is shut unless opened, so a conversation "showing" in it is not
 * one anybody is reading.
 */
const WIDE_QUERY = "(min-width: 1200px)";

function subscribeToWidth(onChange: () => void): () => void {
  const query = window.matchMedia(WIDE_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function readWide(): boolean {
  return window.matchMedia(WIDE_QUERY).matches;
}

/**
 * Whether there is room to put two editor panes side by side.
 *
 * Split view used to stay on at any width, because the mode is a property of
 * the note and nothing reconsidered it. On a phone that produced two columns
 * of about 160px each: the source pane broke `# Untitled note` after ten
 * characters, and the preview rendered that same heading at its full display
 * size in a column narrower than the heading. Neither pane was usable, and
 * the pane you actually wanted was one of them at full width.
 *
 * `md`, not `lg`: a tablet in landscape has room for two panes, and taking
 * them away there would be the opposite mistake.
 */
const SPLIT_QUERY = "(min-width: 768px)";

function subscribeToSplitRoom(onChange: () => void): () => void {
  const query = window.matchMedia(SPLIT_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function readSplitRoom(): boolean {
  return window.matchMedia(SPLIT_QUERY).matches;
}

const PDF_PLACEMENT_KEY = "forkleaf:pdf-placement";
/** The old two-way setting, still read so nobody's choice is thrown away. */
const PDF_BESIDE_KEY = "forkleaf:pdf-beside-note";

function readPdfPlacement(): PdfPlacement {
  try {
    const stored = window.localStorage.getItem(PDF_PLACEMENT_KEY);
    if (stored === "document" || stored === "beside" || stored === "tab") return stored;
    // Somebody who asked for "beside the note" back when this was a toggle
    // still means it.
    if (window.localStorage.getItem(PDF_BESIDE_KEY) === "1") return "beside";
  } catch {
    // Storage can be blocked outright; the default is a fine answer.
  }
  return "document";
}

function writePdfPlacement(value: PdfPlacement): void {
  try {
    window.localStorage.setItem(PDF_PLACEMENT_KEY, value);
    // The old key would otherwise keep overriding a "document" choice, since
    // it is consulted whenever the new one is missing.
    window.localStorage.removeItem(PDF_BESIDE_KEY);
  } catch {
    // Not worth surfacing; the reader still opens, just in the other place.
  }
  // `storage` only fires in *other* tabs, so this tab is told by hand.
  window.dispatchEvent(new StorageEvent("storage", { key: PDF_PLACEMENT_KEY }));
}

function subscribeToPdfPlacement(onChange: () => void): () => void {
  const handle = (event: StorageEvent) => {
    if (event.key === null || event.key === PDF_PLACEMENT_KEY) onChange();
  };
  window.addEventListener("storage", handle);
  return () => window.removeEventListener("storage", handle);
}

/**
 * Whether the document follows the note, and the note the document.
 *
 * On by default. The mapping is not a guess — every citation in the note
 * records the page it came from — so following is right far more often than it
 * is wrong, and the one case it is wrong in (you are reading ahead of what you
 * have written) is one keystroke from being switched off.
 */
const FOLLOW_KEY = "forkleaf:pdf-follow";

function readFollow(): boolean {
  try {
    return window.localStorage.getItem(FOLLOW_KEY) !== "0";
  } catch {
    return true;
  }
}

function writeFollow(value: boolean): void {
  try {
    window.localStorage.setItem(FOLLOW_KEY, value ? "1" : "0");
  } catch {
    // The setting still holds for this session.
  }
  window.dispatchEvent(new StorageEvent("storage", { key: FOLLOW_KEY }));
}

function subscribeToFollow(onChange: () => void): () => void {
  const handle = (event: StorageEvent) => {
    if (event.key === null || event.key === FOLLOW_KEY) onChange();
  };
  window.addEventListener("storage", handle);
  return () => window.removeEventListener("storage", handle);
}

const PLACEMENTS: { value: PdfPlacement; label: string; hint: string }[] = [
  {
    value: "document",
    label: "Open PDFs in this window",
    hint: "Full width, with the contents beside them",
  },
  {
    value: "beside",
    label: "Open PDFs beside the note",
    hint: "Half the window each, for writing straight from a source",
  },
  {
    value: "tab",
    label: "Open PDFs in their own browser tab",
    hint: "A real link: bookmark it, or read two documents side by side",
  },
];

/**
 * How wide each side column may be dragged, and where it starts.
 *
 * Bounds rather than free rein: a file tree narrower than about eleven
 * characters of filename is not a file tree, and one wide enough to leave the
 * note forty characters across is a way to make the app useless with one
 * accidental drag. The defaults are the widths the columns had when they were
 * fixed, so nobody who never touches a seam sees any change at all.
 */
const COLUMNS = {
  sidebar: { key: "forkleaf:width:sidebar", start: 256, min: 180, max: 520 },
  // Note, Chat and Assistant share one column, so its range covers all three.
  panel: { key: "forkleaf:width:panel", start: 320, min: 240, max: 640 },
  reader: { key: "forkleaf:width:reader", start: 640, min: 360, max: 1120 },
  index: { key: "forkleaf:width:pdf-index", start: 288, min: 200, max: 520 },
} as const;

const MODES: { value: EditorViewMode; label: string; hint: string }[] = [
  { value: "wysiwyg", label: "Rich", hint: "Format as you type" },
  { value: "split", label: "Split", hint: "Markdown beside a live preview" },
  { value: "source", label: "Source", hint: "Raw markdown" },
];

/**
 * The editor.
 *
 * `?ws=` and `?note=` are how the dashboard hands over a specific note. They
 * are read with `useSearchParams` rather than from `window.location`, because
 * on a client-side transition the component renders before the browser URL is
 * committed — which is exactly the case this has to work for. That is what the
 * Suspense boundary in the route above is for.
 */
export function EditorWorkspace() {
  const searchParams = useSearchParams();
  const notebook = useNotebook({
    workspaceId: searchParams.get("ws"),
    path: searchParams.get("note"),
  });
  const router = useRouter();
  useInstalledAppZoomGuard();

  /**
   * Something shared into ForkLeaf from outside — the share sheet, the
   * bookmarklet, the browser extension — waiting to be confirmed.
   *
   * Derived from the address rather than copied into state, and cleared by
   * replacing the address once it has been answered, so a reload after saving
   * cannot save the same thing twice.
   */
  const saveKey = searchParams.toString();
  // Saves from the web belong on the save page, and from there in their own
  // repository. Only one kept on this device on purpose (`local=1`) is asked
  // about here, into this notebook's inbox.
  const incomingSave = useMemo(() => {
    const params = new URLSearchParams(saveKey);
    return params.get("local") === "1" ? parseSaveRequest(params) : null;
  }, [saveKey]);
  useEffect(() => {
    const params = new URLSearchParams(saveKey);
    if (isSaveRequest(params) && params.get("local") !== "1") router.replace(`/save?${saveKey}`);
  }, [saveKey, router]);
  const [answeredSave, setAnsweredSave] = useState<string | null>(null);
  const [earlierSave, setEarlierSave] = useState<{
    key: string;
    path: string;
    title: string;
  } | null>(null);
  const loadNotesForSave = notebook.allNotes;

  useEffect(() => {
    if (!incomingSave || !notebook.ready) return;
    let live = true;
    // A highlight is added to its page's note, so an earlier one is where it
    // goes rather than something to warn about.
    if (incomingSave.kind === "highlight") return;
    void loadNotesForSave().then((all) => {
      const found = findSaved(all, incomingSave);
      if (live && found) {
        setEarlierSave({
          key: saveKey,
          path: found.path,
          title: deriveTitle(found.content, found.frontmatter.title, found.path),
        });
      }
    });
    return () => {
      live = false;
    };
  }, [incomingSave, notebook.ready, loadNotesForSave, saveKey]);

  const answerSave = useCallback(() => {
    setAnsweredSave(saveKey);
    const rest = new URLSearchParams(saveKey);
    for (const key of [
      "save",
      "kind",
      "url",
      "title",
      "text",
      "share_url",
      "share_text",
      "share_title",
    ]) {
      rest.delete(key);
    }
    const query = rest.toString();
    router.replace(query ? `/editor?${query}` : "/editor");
  }, [saveKey, router]);

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [panelCollapsed, setPanelCollapsed] = useState(false);
  /**
   * What the column beside the note shows: the note's details, the
   * conversation about it, or the assistant.
   *
   * Not remembered between sessions on purpose: the assistant and the chat
   * are where a question goes, not part of the furniture, and an editor that
   * reopens with a chat column every morning is one that has decided for you
   * what writing looks like.
   */
  const [sideView, setSideView] = useState<SideView>("note");
  /** Whether the assistant is what the column is showing. */
  const assistantOpen = !panelCollapsed && sideView === "assistant";
  /** Whether the conversation is what the column is showing. */
  const chatOpen = !panelCollapsed && sideView === "chat";
  /**
   * The assistant keeps its conversation while another tab is showing, so it
   * stays mounted once it has been opened. Set during render — React's way of
   * deriving state from state — rather than in an effect a frame late.
   */
  const [assistantMounted, setAssistantMounted] = useState(false);
  if (sideView === "assistant" && !assistantMounted) setAssistantMounted(true);
  /**
   * Where a shortcut that opened a view goes back to when pressed again.
   *
   * ⌥⌘A twice leaves the column as it was: hidden if it was hidden, on the
   * view it was showing otherwise. A tab clicked by hand is a choice, so after
   * one the shortcut goes back to the note's details and leaves the column
   * open.
   */
  const [sideReturn, setSideReturn] = useState<SideView | "hidden">("hidden");
  /**
   * Everything but the note, put away.
   *
   * Separate from the two collapse toggles rather than built from them, so
   * leaving focus puts back exactly the layout somebody had — not both panels
   * open because that is what "show" means.
   */
  const [focusMode, setFocusMode] = useState(false);
  /** The note alone, in type a lecture hall can read. */
  const [lecture, setLecture] = useState(false);
  // Leaving focus mode by any of its ways ends the lecture too.
  if (lecture && !focusMode) setLecture(false);
  const simple = useSyncExternalStore(onSimpleMode, simpleMode, () => false);
  /** Which half of the board-and-table dialog opens first. */
  const [folderView, setFolderView] = useState<FolderView>("board");

  // The widths of the three columns that are not the document, each dragged by
  // the seam beside it and remembered on this device.
  const [sidebarWidth, setSidebarWidth, resetSidebarWidth] = useColumnWidth(
    COLUMNS.sidebar.key,
    COLUMNS.sidebar.start,
    COLUMNS.sidebar.min,
    COLUMNS.sidebar.max,
  );
  const [panelWidth, setPanelWidth, resetPanelWidth] = useColumnWidth(
    COLUMNS.panel.key,
    COLUMNS.panel.start,
    COLUMNS.panel.min,
    COLUMNS.panel.max,
  );
  const [readerWidth, setReaderWidth, resetReaderWidth] = useColumnWidth(
    COLUMNS.reader.key,
    COLUMNS.reader.start,
    COLUMNS.reader.min,
    COLUMNS.reader.max,
  );
  /**
   * Which panel is open over the document on a narrow screen.
   *
   * On a phone both side panels used to be `hidden`, full stop. Not collapsed
   * to a rail, not behind a button — absent. That took the file tree, the
   * dashboard link, export, publish and the note's history off the device
   * entirely, so a phone could edit whichever note happened to be open and
   * nothing else. They are the same two panels; on a narrow screen they slide
   * over the document instead of sitting beside it.
   */
  const [drawer, setDrawer] = useState<"files" | "side" | null>(null);
  const headerMenu = useContextMenu<null>();
  useEffect(() => {
    if (!drawer) return;
    const close = (event: KeyboardEvent) => {
      // A dialog or a menu over the panel closes first.
      if (event.key !== "Escape" || document.querySelector('[role="dialog"], [role="menu"]'))
        return;
      setDrawer(null);
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [drawer]);

  /**
   * Shows a view in the column beside the note — or, asked again, puts the
   * column back the way it was. The column on a wide screen; the drawer on a
   * narrow one, where there is no room beside anything.
   */
  const toggleSide = useCallback(
    (view: SideView) => {
      if (!readWide()) {
        if (drawer === "side" && sideView === view) {
          setDrawer(null);
          return;
        }
        setSideView(view);
        setDrawer("side");
        return;
      }

      setDrawer(null);
      if (!panelCollapsed && sideView === view) {
        setSideReturn("hidden");
        if (sideReturn === "hidden" || sideReturn === view) setPanelCollapsed(true);
        else setSideView(sideReturn);
        return;
      }
      setSideReturn(panelCollapsed ? "hidden" : sideView);
      setSideView(view);
      setPanelCollapsed(false);
    },
    [drawer, sideView, panelCollapsed, sideReturn],
  );

  /** Shows a view beside the note, whatever was showing before. */
  const showSide = useCallback((view: SideView) => {
    setSideView(view);
    if (readWide()) {
      setDrawer(null);
      setPanelCollapsed(false);
    } else {
      setDrawer("side");
    }
  }, []);

  /** Puts the column away: the drawer on a narrow screen, the column on a wide one. */
  const hideSide = useCallback(() => {
    if (drawer === "side") setDrawer(null);
    else setPanelCollapsed(true);
  }, [drawer]);

  /**
   * The folder being published as a book, and the notes to build it from.
   *
   * Held apart from `dialog`, which is a bare name, because this one needs to
   * remember *which* folder was asked for. The notes are loaded when the menu
   * item is chosen rather than kept in state: a book is built from the notes'
   * full text, which the editor otherwise has no reason to hold all of.
   */
  const [book, setBook] = useState<{ folder: string; notes: Note[]; course: boolean } | null>(null);
  const [dialog, setDialog] = useState<
    | "export"
    | "connect"
    | "help"
    | "history"
    | "replay"
    | "blame"
    | "review"
    | "link-file"
    | "capture"
    | "propose"
    | "publish"
    | "citations"
    | "freshness"
    | "tasks"
    | "calendar"
    | "decisions"
    | "deleted"
    | "recently-deleted"
    | "versions"
    | "storage"
    | "bibliography"
    | "shortcuts"
    | "read-link"
    | "hide-parts"
    | "graph"
    | "folder-views"
    | "flashcards"
    | "ask"
    | "mind"
    | "encrypt"
    | "voice"
    | "import"
    | "tools"
    | "settings"
    | "connect-assistant"
    | "time-machine"
    | "notebook-replay"
    | "suggestions"
    | "document-versions"
    | "experiment-compare"
    | "borrow"
    | "then-and-now"
    | "receipts"
    | "changes-of-mind"
    | "lineage"
    | "switch"
    | "encrypt-for-people"
    | "change-passphrase"
    | "lounge"
    | "contradictions"
    | "glossary"
    | "exam"
    | "ocr"
    | "book-quote"
    | "following"
    | null
  >(null);
  /**
   * Something worth saying that is not a failure.
   *
   * The error banner is red and stays until dismissed, which is right for "that
   * did not save" and wrong for "your images are back". This is the quiet
   * channel: neutral, and it goes away on its own.
   */
  /**
   * The repository file a link was clicked on, being read.
   *
   * Its own state rather than a `dialog` value, because the dialog needs to
   * know *which* file — and a link can name one in a repository this workspace
   * is not even connected to.
   */
  const [viewingFile, setViewingFile] = useState<RepoTarget | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  /** The last deletion, while there is a button on screen to take it back. */
  const [undo, setUndo] = useState<{ text: string; ids: string[] } | null>(null);
  // Dismissing the repo chooser has to be remembered, because the condition
  // that raises it stays true until a repository is actually connected.
  const [repoChoiceDismissed, setRepoChoiceDismissed] = useState(false);
  const [prompt, setPrompt] = useState<PromptRequest | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  // Conflicts open their own dialog as soon as they appear. Dismissing it hides
  // it until they are resolved; the status bar stays as the way back in.
  const [conflictsDismissed, setConflictsDismissed] = useState(false);
  // Where the caret is, when there is a source surface to ask. Null in rich
  // text, where a line and column would be a fiction.
  const [cursor, setCursor] = useState<CursorPosition | null>(null);
  const [theme, , toggleTheme] = useTheme();

  /**
   * Whether the note on screen is locked against editing.
   *
   * Read here rather than passed down piecemeal because four things depend on
   * it: the editing surfaces, the formatting bar, the properties panel, and
   * the button that says so.
   */
  const noteLocked = notebook.isLocked(notebook.activePath);

  // Signed in with nothing connected: ask where the notes should live rather
  // than creating a repository on the user's account without being asked. The
  // dashboard asks the same question with more room; this is the answer for
  // anyone who came straight to the editor. Derived rather than pushed in from
  // an effect, which would render the editor once before the dialog appeared.
  const openDialog =
    dialog ??
    (notebook.ready && notebook.needsRepoChoice && !repoChoiceDismissed ? "connect" : null);

  const note = notebook.note;

  /** Encrypted notes opened in this tab. See `useEncryptedNotes`. */
  const encrypted = useEncryptedNotes(notebook.writeDocument);

  /**
   * Encryption for people: this person's key, open in memory for the tab
   * (never written anywhere open), and the folders whose notes are to be
   * encrypted for a list of readers.
   */
  const [identity, setIdentity] = useState<Identity | null>(null);
  const [encryptedFolders, setEncryptedFolders] = useState<Record<string, string[]>>({});
  const sealed = note ? isEncrypted(note.content) : false;
  const opened = encrypted.openedFor(note);

  /**
   * Counts texts put in place of an open note's own. The editor ignores a text
   * it wrote itself not long ago, taking it for a late echo, so an earlier
   * version put back needs an editor that starts from it.
   */
  const [replacements, setReplacements] = useState(0);
  const { replaceNoteContent } = notebook;
  const replaceText = useCallback(
    (path: string, content: string) => {
      setReplacements((count) => count + 1);
      return replaceNoteContent(path, content);
    },
    [replaceNoteContent],
  );
  useVersions(
    notebook.activeWorkspace?.id ?? null,
    note?.path ?? null,
    note?.content ?? null,
    sealed,
  );

  // Left alone, open notes lock themselves, and so does this person's key.
  const { lockAll } = encrypted;
  const hushed = useSyncExternalStore(onPrivateMode, privateMode, () => false);
  const lockMinutes = hushed ? PRIVATE_LOCK_MINUTES : AUTO_LOCK_MINUTES;
  const lockUnattended = useCallback(() => {
    setIdentity(null);
    void lockAll();
    setNotice(
      `Locked your encrypted notes after ${lockMinutes} minutes with nobody at the keyboard.`,
    );
  }, [lockAll, lockMinutes]);
  useAutoLock(encrypted.anyOpen || identity !== null, lockUnattended, lockMinutes);

  const countSealed = useCallback(
    async () =>
      (await notebook.allNotes()).filter(
        (entry) => isMarkdown(entry.path) && isEncrypted(entry.content),
      ).length,
    [notebook],
  );

  /**
   * The note's stored mode, and the mode actually rendered.
   *
   * They differ only on a screen with no room for two panes, where `split`
   * falls back to `source` — the half of a split that a narrow screen can
   * still do something with. The stored preference is left alone, so the
   * split comes back by itself on a wide window rather than having to be
   * chosen again.
   */
  const roomForSplit = useSyncExternalStore(subscribeToSplitRoom, readSplitRoom, () => true);
  const storedMode: EditorViewMode = note?.viewMode ?? "wysiwyg";
  const mode: EditorViewMode = storedMode === "split" && !roomForSplit ? "source" : storedMode;
  const title = note ? deriveTitle(note.content, note.frontmatter.title, note.path) : "";
  const workspace = notebook.activeWorkspace;
  /**
   * Still finding out what is in the notebook: starting up, or waiting for the
   * repository's file list. Not the same as an empty notebook, and shown as
   * loading rather than "Your notebook is empty".
   */
  const notebookLoading =
    !notebook.ready || (workspace !== null && notebook.treeFor !== workspace.id);
  const user = notebook.session?.user ?? null;

  // Counted once the page has caught up: never at the cost of a keystroke.
  const countable = useDeferredValue(note?.content ?? "");
  const words = useMemo(() => countWords(countable), [countable]);
  /** Long enough that checks reading all of it at each pause would be felt. */
  const longNote = (note?.content.length ?? 0) > LONG_NOTE;

  const notePath = note?.path ?? null;
  // Read when a `/` tool runs, not on every render: the tool list is rebuilt
  // only when the note changes identity, not on each keystroke.
  const noteContentRef = useRef("");
  const noteTitleRef = useRef("");
  useEffect(() => {
    noteContentRef.current = note?.content ?? "";
    noteTitleRef.current = title;
  }, [note, title]);

  /**
   * The folder the reader is currently working in.
   *
   * The note that is open, which is the only thing on screen that says where
   * "here" is. Everything that creates something — the button, the shortcut,
   * the command palette — starts from this rather than from the repository
   * root, because a note made while you are three folders deep belongs three
   * folders deep.
   */
  const currentFolder = notePath ? dirname(notePath) : "";
  const takenPaths = useMemo(() => flattenTree(notebook.tree), [notebook.tree]);

  /** Whose key this is: the GitHub login, or "me" in a notebook on this device. */
  const keyName = (user?.login ?? "me").toLowerCase();
  /** Everyone with a key in the repository. */
  const knownKeys = useMemo(
    () =>
      takenPaths
        .filter((path) => path.startsWith(`${KEYS_FOLDER}/`) && path.endsWith(".json"))
        .map((path) => path.slice(KEYS_FOLDER.length + 1, -".json".length))
        .filter(validName),
    [takenPaths],
  );
  const loadKey = useCallback((name: string) => notebook.readNote(keyPath(name)), [notebook]);
  const saveMyKey = useCallback(
    (name: string, file: KeyFile) =>
      notebook.writeFile(keyPath(name), `${JSON.stringify(file, null, 2)}\n`),
    [notebook],
  );
  // Which folders are encrypted for whom, read once the notebook is there.
  useEffect(() => {
    if (!notebook.ready || !takenPaths.includes(ENCRYPTED_FOLDERS_PATH)) return;
    let live = true;
    notebook.readNote(ENCRYPTED_FOLDERS_PATH).then(
      (text) => live && setEncryptedFolders(parseFolderRules(text)),
      () => undefined,
    );
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notebook.ready, takenPaths.includes(ENCRYPTED_FOLDERS_PATH)]);

  // Which folders the sidebar should offer to put back under the sort mode.
  const manualFolders = useMemo(
    () =>
      Object.entries(notebook.treeOrder.manual)
        .filter(([, paths]) => paths.length > 0)
        .map(([folder]) => folder),
    [notebook.treeOrder],
  );

  /**
   * Where images in this note come from and go.
   *
   * The note always gets the same thing: a relative path to a file next to the
   * notes, `../assets/chart.png`, exactly as a hand-written markdown file would
   * — so it still renders on github.com, in an IDE, or anywhere else the
   * repository is opened.
   *
   * Only where the bytes go differs. A connected repository gets a real commit;
   * a workspace with no repository keeps them on this device under the path the
   * note names. Inlining the image into the note as a `data:` URI, which is
   * what used to happen without a repository, made a two-line note into a
   * screenful of base64 — unreadable in the source view, and useless to every
   * other tool that opens the file.
   */
  const remoteRaw = useSyncExternalStore(onRemoteChoice, readRemoteChoice, () => "");
  const remoteChoice = useMemo(
    () => (hushed ? { always: false, hosts: [] } : parseRemoteChoice(remoteRaw)),
    [remoteRaw, hushed],
  );

  const images = useMemo<ImageBridge>(
    () => ({
      canUpload: true,
      storesLocally: Boolean(workspace?.isLocal),
      resolve: (src: string) =>
        mayLoad(src, remoteChoice)
          ? resolveImageSrc(workspace, notePath, src, notebook.assetUrls)
          : waitingPicture(src),
      // So an image copied out of one note still shows when pasted into a note
      // in another folder, rather than keeping a path relative to the first.
      portable: (src: string) => portableAssetSrc(workspace, notePath, src),
      localize: (portable: string) => localAssetSrc(workspace, notePath, portable),
      upload: async (file: File) => {
        if (!workspace || !notePath) {
          throw new Error("Open a note before adding an image to it.");
        }

        const repoPath = assetPathFor(workspace, file, takenPaths, notePath);

        /**
         * On this device first, and queued for GitHub second.
         *
         * Pasting a screenshot used to wait on a full commit before anything
         * appeared, so on a phone or a slow connection the editor sat there
         * doing nothing and the paste read as broken. The bytes are already in
         * hand: storing them locally is instant and gives the image something
         * to render from, which is the whole point of a local-first app.
         *
         * The commit is then the *same* commit as the note's own text, made by
         * the sync queue a moment later. That matters more than it sounds:
         * pushing the image separately meant a failed upload was lost in
         * silence while the note that referenced it synced happily, leaving a
         * note on GitHub pointing at a file which had never been committed —
         * and no way for either side to notice.
         */
        await notebook.putAsset(repoPath, file, false);

        return relativeSrc(notePath, repoPath);
      },
    }),
    [workspace, notePath, takenPaths, notebook, remoteChoice],
  );

  /** Pictures in the open note that another site would be asked for. */
  const shownText = sealed ? (opened?.body ?? "") : (note?.content ?? "");
  const waitingPictures = useMemo(
    () => remotePictures(shownText).filter((src) => !mayLoad(src, remoteChoice)),
    [shownText, remoteChoice],
  );
  const waitingHosts = [...new Set(waitingPictures.map((src) => remoteHost(src)!))];

  const saveRemotePictures = useCallback(async () => {
    const copies = new Map<string, string>();
    for (const src of waitingPictures) {
      try {
        const address = src.startsWith("//") ? `https:${src}` : src;
        const response = await fetch(`/api/link-image?url=${encodeURIComponent(address)}`);
        if (!response.ok) continue;
        const blob = await response.blob();
        const name = new URL(address).pathname.split("/").pop() || "picture";
        const file = new File([blob], name, { type: blob.type });
        copies.set(src, await images.upload!(file));
      } catch {
        // Left as it was, and counted below.
      }
    }
    if (copies.size > 0 && notePath) {
      await notebook.rewriteNote(notePath, (text) =>
        mapRemotePictures(text, (src) => copies.get(src) ?? src),
      );
    }
    const missed = waitingPictures.length - copies.size;
    setNotice(
      [
        copies.size > 0 && `Saved ${copies.size} ${copies.size === 1 ? "picture" : "pictures"}.`,
        missed > 0 && `${missed} could not be fetched and still point at the other site.`,
      ]
        .filter(Boolean)
        .join(" "),
    );
  }, [waitingPictures, images, notebook, notePath]);

  /**
   * The `[[wikilink]]` graph for this workspace.
   *
   * Fed the tree's paths rather than only the open notes, so a link to a note
   * that has never been opened on this device still resolves — otherwise the
   * graph would depend on browsing history rather than on the repository.
   */
  const markdownPaths = useMemo(() => takenPaths.filter(isMarkdown), [takenPaths]);
  const workspaceIdForLinks = workspace?.id ?? null;

  const hrefForPath = useCallback(
    (path: string) =>
      workspaceIdForLinks
        ? `/editor?ws=${encodeURIComponent(workspaceIdForLinks)}&note=${encodeURIComponent(path)}`
        : `/editor?note=${encodeURIComponent(path)}`,
    [workspaceIdForLinks],
  );

  // ── The reader ────────────────────────────────────────────────────────
  //
  // A PDF is not a note and never becomes one: it has no markdown body, cannot
  // be edited, and would need its own branch at every place a note is written,
  // saved, synced or exported. It gets a pane of its own beside the note
  // instead — which is also the arrangement the feature exists for, since the
  // point of opening a paper in a notes app is to write about it.
  const reader = usePdfReader(workspace);

  /**
   * The column beside the note, and whether it is on screen.
   *
   * The PDF reader takes the same space, so while one is open only the
   * assistant — which is often what the reader is being asked about — stays.
   */
  const sideShown =
    (!panelCollapsed || drawer === "side") &&
    !focusMode &&
    (sideView === "assistant" || reader.status === "idle");
  const wide = useSyncExternalStore(subscribeToWidth, readWide, () => true);

  /**
   * Whether the column beside the note is on screen as a column.
   *
   * The header used to carry its own chat and assistant buttons at all times,
   * and `SidePanelTabs` carries labelled tabs for the same three views —
   * literally the same two glyph paths, drawn twice, a few hundred pixels
   * apart on the same line. Two controls for one thing is not twice the
   * affordance; it is a reader working out whether they do different things.
   *
   * So the icons stand down when the labelled tabs are visible. Below `lg`
   * the panel is a drawer rather than a column, the tabs are not on screen,
   * and the icons are the only way in — which is why this is a `lg:hidden`
   * on the buttons rather than dropping them outright.
   */
  const sidePanelShowing = !panelCollapsed && !focusMode;

  /**
   * The conversation about the open note, in the repository's Discussions.
   *
   * None for an encrypted note, ever: a discussion's title and messages are
   * readable by anyone who can read the repository, which is exactly who an
   * encrypted note is being kept from.
   */
  const conversationTarget = useMemo<ConversationTarget | null>(
    () =>
      user && workspace && !workspace.isLocal && notePath && !sealed
        ? {
            owner: workspace.repo.owner,
            repo: workspace.repo.repo,
            branch: workspace.repo.branch,
            path: notePath,
            title,
          }
        : null,
    [user, workspace, notePath, sealed, title],
  );
  /** The notebook's repository, for everything that is about all its conversations. */
  const loungeTarget = useMemo(
    () =>
      user && workspace && !workspace.isLocal
        ? { owner: workspace.repo.owner, repo: workspace.repo.repo }
        : null,
    [user, workspace],
  );
  /**
   * Conversations as they happen, when this server has webhooks. Kept
   * connected while the tab is hidden only if notifications are on — read
   * from the setting directly, since changing it re-renders this component.
   */
  const live = useLiveActivity(loungeTarget, {
    whileHidden: loungeTarget
      ? readNotifyMode(loungeTarget.owner, loungeTarget.repo) !== "off"
      : false,
  });
  const conversation = useNoteConversation({
    target: conversationTarget,
    active: sideShown && sideView === "chat" && (wide || drawer === "side"),
    live,
  });
  /** Every conversation in the notebook, read only while the Lounge is open. */
  const lounge = useLounge({ target: loungeTarget, open: openDialog === "lounge", live });
  const alerts = useConversationAlerts({
    target: loungeTarget,
    viewer: user?.login ?? null,
    entries: live.entries,
    onOpen: (number) => {
      lounge.select(number);
      setDialog("lounge");
    },
  });
  const notify = {
    live: live.status,
    mode: alerts.mode,
    permission: alerts.permission,
    onChange: alerts.setMode,
  };
  /**
   * A passage the reader chose to talk about, waiting for its first message.
   * Kept with the note it came from, so switching notes drops it rather than
   * asking about one note's words in another's conversation.
   */
  const [pendingPassage, setPendingPassage] = useState<{ path: string; quote: string } | null>(
    null,
  );
  const passageToAsk =
    pendingPassage && pendingPassage.path === notePath ? pendingPassage.quote : null;
  /** A conversation on its way to becoming a note. */
  const [savingThread, setSavingThread] = useState<NoteDiscussionDto | null>(null);

  const conversationUnavailable = !note
    ? "Open a note to see the conversation about it."
    : sealed
      ? "This note is encrypted, so it has no conversation. A GitHub Discussion can be read by anyone with access to the repository."
      : !user
        ? "Sign in with GitHub to talk about this note with your collaborators."
        : !workspace || workspace.isLocal
          ? "Connect a GitHub repository to talk about notes. Conversations are kept in its GitHub Discussions."
          : undefined;
  const [readerCitation, setReaderCitation] = useState<PdfCitation | null>(null);
  /** The repo path of the document open in the reader, for writing links to. */
  const [readerPath, setReaderPath] = useState<string | null>(null);
  /** A PDF that could not even be read off the disk, before the reader saw it. */
  const [readerError, setReaderError] = useState<string | null>(null);
  /**
   * Where a PDF opens by default on this device.
   *
   * A reading preference, like which side the sidebar is on — not something
   * worth writing into a repository and committing.
   */
  const pdfPlacement = useSyncExternalStore(
    subscribeToPdfPlacement,
    readPdfPlacement,
    () => "document" as PdfPlacement,
  );
  /**
   * How the document open *right now* is laid out.
   *
   * Kept apart from the preference so that changing the preference mid-read
   * does not rearrange the window around the page somebody is looking at, and
   * so "Open beside this note" can mean it for one document without meaning it
   * for every document after.
   */
  const [readerLayout, setReaderLayout] = useState<"document" | "beside">("document");
  const [savingPdf, setSavingPdf] = useState(false);
  /**
   * Every note in the notebook, read once when a document is opened.
   *
   * Only then: this is the whole notebook off IndexedDB, which is not
   * something to be doing on every keystroke for a panel nobody has opened.
   * The notes open in tabs are folded back in at render, so a passage quoted a
   * moment ago and not yet flushed to storage still appears in the list.
   */
  const [storedNotes, setStoredNotes] = useState<{ path: string; content: string }[]>([]);

  const openInReader = useCallback(
    (
      next: PdfSource,
      citation: PdfCitation | null,
      path: string | null,
      layout: "document" | "beside" = "document",
    ) => {
      setReaderCitation(citation);
      setReaderPath(path);
      setReaderLayout(layout);
      reader.open(next);
      // The reader shares the width with the note, so on a narrow screen the
      // panels beside them have to give way or there is nothing left for
      // either.
      setDrawer(null);
    },
    [reader],
  );

  /**
   * Opens a document from the repository in a tab of its own.
   *
   * The default, and the reason it is: a typeset page beside a note on a
   * laptop is around four hundred pixels wide, which is too narrow to read a
   * book at however carefully the panel is laid out. Reading full-width is the
   * common case; reading *beside the note you are writing* is the deliberate
   * one, and is a click away rather than the other way round.
   *
   * `noopener` because the opened tab has no business reaching back into this
   * one, and because without it the new tab's `window.opener` is a handle to
   * an editor holding somebody's notes.
   */
  const openPdfTab = useCallback(
    (path: string, citation: PdfCitation | null) => {
      if (!workspace || workspace.isLocal) return;
      window.open(readerUrl(workspace, path, citation), "_blank", "noopener,noreferrer");
    },
    [workspace],
  );

  /**
   * A PDF from this machine. It has no repository path, so a browser tab is
   * not one of the places it can go — "beside the note" or here.
   */
  const openLocalPdf = useCallback(
    // Only the name and the bytes: a PDF dropped on the window has no file
    // handle, and nothing here needs one.
    (pdf: Omit<LocalPdf, "handle">) =>
      openInReader(
        localSource(pdf.name, pdf.bytes),
        null,
        null,
        pdfPlacement === "beside" ? "beside" : "document",
      ),
    [openInReader, pdfPlacement],
  );

  /**
   * Opens a PDF that lives in the repository, at a passage if one was asked for.
   */
  /**
   * Opens a repository PDF, wherever the reader prefers to see one.
   *
   * `where` overrides the preference for the one call — used by the sidebar's
   * "Open beside this note", which is an explicit request rather than a
   * default.
   */
  const openRepoPdf = useCallback(
    (path: string, fragment: string, where?: PdfPlacement) => {
      if (!workspace) return;
      const citation = fragment ? parseCitation(fragment) : null;

      const placement = where ?? pdfPlacement;
      if (placement === "tab") {
        openPdfTab(path, citation);
        return;
      }
      openInReader(repoSource(workspace, path), citation, path, placement);
    },
    [workspace, openInReader, openPdfTab, pdfPlacement],
  );

  /**
   * A document filling the middle column gives way to a note.
   *
   * It covers the note completely, so opening one from the file tree, a tab, a
   * link or the palette changed the highlighted row and nothing else: whatever
   * was clicked, the same PDF stayed on screen. One rule here rather than a
   * call at each of the forty places that can open a note.
   *
   * Beside the note it stays. That is the arrangement for reading both.
   */
  const { showRequests } = notebook;
  const answeredRequests = useRef(showRequests);
  const closeDocument = reader.close;
  useEffect(() => {
    if (answeredRequests.current === showRequests) return;
    answeredRequests.current = showRequests;
    if (readerLayout !== "document") return;
    closeDocument();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- answers one request, once.
    setReaderCitation(null);
    setReaderPath(null);
  }, [showRequests, readerLayout, closeDocument]);

  const loadAllNotes = notebook.allNotes;

  useEffect(() => {
    // Nothing to look up for a document with no path in the repository, and
    // nothing to look up when no document is open.
    if (reader.status === "idle" || !readerPath) return;

    let live = true;
    void loadAllNotes()
      .then((all) => {
        if (live) setStoredNotes(all.map(({ path, content }) => ({ path, content })));
      })
      .catch(() => {
        // A notebook that cannot be read is a notebook with nothing to say
        // about this document. The reader still reads.
        if (live) setStoredNotes([]);
      });

    return () => {
      live = false;
    };
  }, [reader.status, readerPath, loadAllNotes]);

  /**
   * The documents whose text this notebook has kept, for ⌘K to search.
   *
   * Loaded when the palette opens rather than held all the time: this is every
   * word of every paper that has been read, which belongs in memory for as
   * long as somebody is searching it and no longer.
   */
  const [documentTexts, setDocumentTexts] = useState<PdfTextEntry[]>([]);

  const loadDocumentText = notebook.allDocumentText;

  useEffect(() => {
    if (!paletteOpen) return;

    let live = true;
    void loadDocumentText()
      .then((entries) => {
        if (live) setDocumentTexts(entries);
      })
      .catch(() => {
        // Nothing kept is the same as nothing to search: ⌘K still finds notes.
        if (live) setDocumentTexts([]);
      });

    return () => {
      live = false;
    };
  }, [paletteOpen, loadDocumentText]);

  /**
   * Keeps the text of a document the reader has just finished reading.
   *
   * The extraction has already happened — it is what makes find-in-document
   * work — so this only writes down what was going to be thrown away. Once per
   * document per open, tracked by a ref, since `pages` changes identity on
   * every render of a document that is still being read.
   */
  const savedText = useRef<string | null>(null);
  const saveDocumentText = notebook.saveDocumentText;

  useEffect(() => {
    if (reader.status !== "ready" || reader.indexing || !readerPath) return;
    if (reader.pages.length === 0) return;

    const key = `${workspaceIdForLinks ?? ""}::${readerPath}`;
    if (savedText.current === key) return;
    savedText.current = key;

    void saveDocumentText(
      readerPath,
      reader.pages.map((page) => ({ page: page.page, text: page.text })),
    ).catch(() => {
      // Not worth telling anybody about: the document is open and readable,
      // and the only thing lost is that ⌘K will not reach inside it yet.
      savedText.current = null;
    });
  }, [
    reader.status,
    reader.indexing,
    reader.pages,
    readerPath,
    workspaceIdForLinks,
    saveDocumentText,
  ]);

  /**
   * A document's text for the citation check: from the cache, or read now.
   *
   * Reading it here also fills the cache, so checking your citations is also
   * what makes those papers searchable from ⌘K.
   */
  const pagesForDocument = useCallback(
    async (pdfPath: string) => {
      if (!workspace || workspace.isLocal) {
        throw new Error("This notebook has no repository, so its documents cannot be read.");
      }

      const cached = await notebook.documentText(pdfPath);
      if (cached && cached.pages.length > 0) return pagesOf(cached);

      const pages = await readDocumentText(workspace, pdfPath);
      await notebook.saveDocumentText(pdfPath, pages);
      return pagesOf({ id: "", workspaceId: workspace.id, path: pdfPath, pages, indexedAt: "" });
    },
    [workspace, notebook],
  );

  /** Writes a corrected page number into the note holding the citation. */
  const correctCitationPage = useCallback(
    async (check: CitationCheck) => {
      await notebook.rewriteNote(check.mention.notePath, (content) =>
        withCorrectedPage(content, check),
      );
    },
    [notebook],
  );

  /**
   * Every path that exists, so a note pointing at nothing can be spotted.
   *
   * The repository's whole file list — pictures and PDFs included, since those
   * are what notes point at — plus everything written here that has not been
   * pushed yet, so a picture pasted five minutes ago is not reported as
   * missing. A notebook with no repository has only the second half, which is
   * all of it.
   */
  const knownFiles = useCallback(async (): Promise<string[]> => {
    const local = [
      ...collectFilePaths(notebook.tree),
      ...notebook.openNotes.map((note) => note.path),
      ...Object.keys(notebook.assetUrls),
    ];

    if (!workspace || workspace.isLocal) return local;

    const params = new URLSearchParams({
      owner: workspace.repo.owner,
      repo: workspace.repo.repo,
      branch: workspace.repo.branch,
      all: "1",
    });
    if (workspace.repo.directory) params.set("dir", workspace.repo.directory);

    const response = await fetch(`/api/gh/tree?${params.toString()}`);
    if (!response.ok) {
      throw new Error(
        "The repository's file list could not be read, so nothing was checked. Without it every picture would look deleted.",
      );
    }

    const { tree } = (await response.json()) as { tree: TreeNode[] };
    return [...local, ...collectFilePaths(tree)];
  }, [workspace, notebook.tree, notebook.openNotes, notebook.assetUrls]);

  // ── Trying a rewrite ────────────────────────────────────────────────────
  //
  // Work on a copy, keep it or throw it away, and the original is never in any
  // danger. That is a branch, which this app has for free; all that was
  // missing was a name that says what it is and two buttons that do not say
  // "git".

  /** The experiment this workspace is on, if it is on one. */
  const experiment = useMemo(
    () => (workspace && !workspace.isLocal ? parseTryBranch(workspace.repo.branch) : null),
    [workspace],
  );
  const [experimentBusy, setExperimentBusy] = useState<"keeping" | "discarding" | null>(null);

  const startExperiment = useCallback(async () => {
    if (!workspace || workspace.isLocal || !note) return;

    const name = tryBranchFor(workspace.repo.branch, title);
    setExperimentBusy("keeping");

    try {
      await createBranch({
        owner: workspace.repo.owner,
        repo: workspace.repo.repo,
        name,
        from: workspace.repo.branch,
      });
      await notebook.switchBranch(name);
      setNotice(
        `Trying a rewrite of ${title}. Nothing you do here touches ${workspace.repo.branch}.`,
      );
    } catch (problem: unknown) {
      notebook.reportError(
        problem instanceof Error ? problem.message : "That experiment could not be started.",
      );
    } finally {
      setExperimentBusy(null);
    }
  }, [workspace, note, title, notebook]);

  /**
   * Keeps the rewrite: onto the branch it came from, as one change.
   *
   * A pull request opened and immediately merged, rather than a direct commit,
   * because that is what leaves a record of the experiment having happened —
   * and because merging is the one operation that knows what to do when the
   * base branch has moved on underneath.
   */
  const keepExperiment = useCallback(async () => {
    if (!workspace || workspace.isLocal || !experiment) return;

    setExperimentBusy("keeping");
    const branch = workspace.repo.branch;

    try {
      const { pull } = await openPullRequest({
        owner: workspace.repo.owner,
        repo: workspace.repo.repo,
        base: experiment.base,
        head: branch,
        title: `Rewrite of ${describeTry(experiment.slug)}`,
      });

      await acceptSuggestion({
        owner: workspace.repo.owner,
        repo: workspace.repo.repo,
        number: pull.number,
        title: `Rewrite of ${describeTry(experiment.slug)}`,
      });

      await notebook.switchBranch(experiment.base);
      await deleteBranch({
        owner: workspace.repo.owner,
        repo: workspace.repo.repo,
        name: branch,
      }).catch(() => {
        // The work is already on the base branch. A leftover branch is untidy
        // and is not worth reporting as a failure of the thing that worked.
      });

      setNotice(`Kept. The rewrite is on ${experiment.base}.`);
    } catch (problem: unknown) {
      notebook.reportError(
        problem instanceof Error ? problem.message : "That rewrite could not be kept.",
      );
    } finally {
      setExperimentBusy(null);
    }
  }, [workspace, experiment, notebook]);

  /** Throws the rewrite away, and the branch with it. */
  const discardExperiment = useCallback(async () => {
    if (!workspace || workspace.isLocal || !experiment) return;

    setExperimentBusy("discarding");
    const branch = workspace.repo.branch;

    try {
      // Back to the original *first*: deleting the branch a workspace is
      // sitting on would leave the editor pointed at something that no longer
      // exists.
      await notebook.switchBranch(experiment.base);
      await deleteBranch({
        owner: workspace.repo.owner,
        repo: workspace.repo.repo,
        name: branch,
      });
      setNotice(`Thrown away. ${experiment.base} is exactly as you left it.`);
    } catch (problem: unknown) {
      notebook.reportError(
        problem instanceof Error ? problem.message : "That experiment could not be thrown away.",
      );
    } finally {
      setExperimentBusy(null);
    }
  }, [workspace, experiment, notebook]);

  /**
   * Starts a note about the paper on screen, with its headings already in it.
   *
   * Two writes rather than one, deliberately: the note's links are written
   * relative to *its own* path, and that path is only decided — slugified from
   * the title, made unique against everything else — once the note exists. So
   * it is created, and then filled in now that there is somewhere to write
   * from. The two land in one commit, since the queue coalesces them.
   */
  const startNoteFromPaper = useCallback(async () => {
    if (!reader.info) return;

    const draft = paperNote({
      metadata: reader.info.metadata,
      filename: reader.source?.name ?? "Paper",
      outline: reader.outline,
      pageCount: reader.info.pageCount,
      pdfPath: readerPath,
      // A placeholder: the real path replaces it below, and the links are
      // rewritten against it.
      notePath: "",
    });

    // The note it is about to make is what the reader wants to look at, so the
    // document steps aside from the middle column and reads beside it. Before
    // the note exists rather than after: a note that opens under a document
    // filling the column closes it, and this one is to be read alongside.
    // Moved rather than reopened: the document is already parsed and rendered,
    // and reopening it would fetch and lay out the whole file again to end up
    // exactly where it is.
    setReaderLayout("beside");

    // Beside the note you were last in, not beside the PDF: `papers/` is where
    // the files live, and a note about a paper is writing, not a file.
    const created = await notebook.createNote(
      draft.title,
      currentFolder,
      draft.content,
      draft.frontmatter,
    );
    if (!created) {
      setReaderLayout(readerLayout);
      return;
    }
    track("note_created", { source: "pdf" });

    const filled = paperNote({
      metadata: reader.info.metadata,
      filename: reader.source?.name ?? "Paper",
      outline: reader.outline,
      pageCount: reader.info.pageCount,
      pdfPath: readerPath,
      notePath: created.path,
    });
    await notebook.rewriteNote(created.path, () => filled.content);

    setNotice(`Started ${created.path} from this paper`);
  }, [reader, readerPath, readerLayout, notebook, currentFolder]);

  /**
   * What this notebook has already said about the document being read.
   *
   * Null rather than empty for a document with no repository path: a note
   * cannot link to a file that is not in the notebook, so "nothing points at
   * this yet" would be advice nobody can act on.
   */
  const pdfMentions = useMemo<PdfMention[] | null>(() => {
    if (!readerPath) return null;

    const open = new Map(notebook.openNotes.map((item) => [item.path, item.content]));
    const merged = storedNotes.map((item) => ({
      path: item.path,
      content: open.get(item.path) ?? item.content,
    }));
    for (const [path, content] of open) {
      if (!merged.some((item) => item.path === path)) merged.push({ path, content });
    }

    return mentionsOfPdf(merged, readerPath);
  }, [readerPath, storedNotes, notebook.openNotes]);

  // ── Highlights ──────────────────────────────────────────────────────────
  //
  // Kept in a markdown file beside the document rather than written into the
  // PDF. The file in the repository stays exactly as it was committed, and the
  // marks — the part that is actually yours — stay readable without this app.

  /**
   * The highlights file, tagged with the document it belongs to.
   *
   * Tagged rather than cleared when the document changes: clearing means
   * writing state from inside an effect, which is a render spent undoing the
   * last one — and leaves a window in which one paper's marks are drawn over
   * another's pages. Reading it back through the current path gives the same
   * "nothing yet" with neither problem.
   */
  /**
   * A page something outside the reader has asked it to turn to.
   *
   * Carries an id rather than being a bare number, so asking for the same page
   * twice is two requests — pressing "p. 12" again plainly means "take me back
   * there".
   */
  const [pageRequest, setPageRequest] = useState<{ page: number; id: number } | null>(null);
  const requestPage = useCallback(
    (page: number) => setPageRequest((last) => ({ page, id: (last?.id ?? 0) + 1 })),
    [],
  );

  const [highlightFile, setHighlightFile] = useState<{ path: string; content: string } | null>(
    null,
  );
  const localPdf = reader.source?.kind === "local" ? reader.source.name : null;
  const highlightPath = useMemo(
    // A document from this machine has no place in the notebook, so its
    // highlights go by its name, at the top.
    () =>
      readerPath ? highlightsPathFor(readerPath) : localPdf ? highlightsPathFor(localPdf) : null,
    [readerPath, localPdf],
  );

  const readNote = notebook.readNote;

  useEffect(() => {
    if (!highlightPath) return;

    let live = true;
    void readNote(highlightPath)
      .then((content) => {
        if (live) setHighlightFile({ path: highlightPath, content: content ?? "" });
      })
      .catch(() => {
        // No highlights file yet, or it could not be read. Either way there is
        // nothing to draw, and the next highlight makes one.
        if (live) setHighlightFile({ path: highlightPath, content: "" });
      });

    return () => {
      live = false;
    };
  }, [highlightPath, readNote]);

  const highlights = useMemo(() => {
    const content = highlightFile?.path === highlightPath ? highlightFile.content : "";
    return parseHighlights(content).map((held) => held.citation);
  }, [highlightFile, highlightPath]);

  const toggleHighlight = useCallback(
    async (citation: PdfCitation, marked: boolean) => {
      const pdfPath = readerPath ?? localPdf;
      if (!highlightPath || !pdfPath) return;

      const title = reader.info
        ? displayTitle(reader.info.metadata, reader.source?.name ?? "")
        : (reader.source?.name ?? "document");

      const next = await notebook.upsertNote(highlightPath, (content) =>
        marked
          ? withHighlight(content, { pdfPath, title, citation })
          : withoutHighlight(content, { pdfPath, title, quote: citation.quote }),
      );

      if (next === null) {
        setNotice("That highlight could not be kept: there is no notebook open.");
        return;
      }
      setHighlightFile({ path: highlightPath, content: next });
      if (marked) setNotice(`Highlight kept in ${highlightPath}`);
    },
    [highlightPath, readerPath, localPdf, reader, notebook],
  );

  // ── A document's text, kept beside it ───────────────────────────────────
  //
  // A scan has no text at all, so nothing in it can be searched, quoted or
  // checked. A paper that does have text has it extracted again on every
  // device, every time, and thrown away at the end. One file beside the
  // document answers both: read once, committed, and read from there after.

  const textPath = useMemo(() => (readerPath ? textPathFor(readerPath) : null), [readerPath]);
  const supplyText = reader.supplyText;

  useEffect(() => {
    if (!textPath) return;

    let live = true;
    void readNote(textPath)
      .then((content) => {
        if (live && content) supplyText(parsePageText(content));
      })
      .catch(() => {
        // No such file, which is the ordinary case. A document with its own
        // text does not need one, and a scan without one says so.
      });

    return () => {
      live = false;
    };
  }, [textPath, readNote, supplyText]);

  /**
   * Writes what has been read out of this document into a file beside it.
   *
   * Offered for a document that has its own text — the work is done, and this
   * is what stops every other device redoing it. A scan has nothing to write,
   * and the reader says what to do about that instead.
   */
  const keepDocumentText = useCallback(async () => {
    if (!textPath || !readerPath || reader.pages.length === 0) return;

    const title = reader.info
      ? displayTitle(reader.info.metadata, reader.source?.name ?? "")
      : (reader.source?.name ?? "document");

    await notebook.upsertNote(textPath, () =>
      formatPageText(
        title,
        reader.pages.map((page) => ({ page: page.page, text: page.text })),
      ),
    );

    setNotice(`Kept the text of this document in ${textPath}`);
  }, [textPath, readerPath, reader, notebook]);

  // ── Following along ─────────────────────────────────────────────────────
  //
  // The document and the note kept on the same page: write about page twelve
  // and the paper turns to page twelve, read page twelve and the note scrolls
  // to what you said about it. This is what people open two windows to fake.

  const following = useSyncExternalStore(subscribeToFollow, readFollow, () => true);
  /** The page the reader is showing, so the note can follow it back. */
  const [readerPage, setReaderPage] = useState(1);

  /** This note's citations of the document being read, in note order. */
  const followAnchors = useMemo(
    () => (note && pdfMentions ? anchorsFor(pdfMentions, note.path) : []),
    [note, pdfMentions],
  );

  /**
   * Only beside the note, and only when the mapping exists.
   *
   * A document filling the middle column has no note next to it to follow, and
   * a note with no citations of it has nothing to say about where it is.
   */
  const canFollow = following && readerLayout === "beside" && followAnchors.length > 0;

  const followPage = useMemo(
    () => (canFollow && cursor ? pageForLine(followAnchors, cursor.line) : null),
    [canFollow, cursor, followAnchors],
  );

  /**
   * The line to scroll the note to, for the page now on screen.
   *
   * Suppressed while the caret is what moved: the two directions would
   * otherwise take turns nudging each other, and a reader who put their cursor
   * somewhere would watch it scroll away from them.
   */
  const followLine = useMemo(
    () => (canFollow && followPage === null ? lineForPage(followAnchors, readerPage) : null),
    [canFollow, followPage, followAnchors, readerPage],
  );

  /**
   * Writes a cited passage into the note being read alongside.
   *
   * The link is written *relative to the note*, exactly as an image is, so the
   * markdown that lands in the file is the markdown a person would have
   * written by hand — and still resolves when the repository is opened in
   * anything else.
   */
  const citeIntoNote = useCallback(
    (citation: PdfCitation, withQuote: boolean) => {
      if (!note) return;

      const markdown = quoteMarkdown({
        // A document from the user's own disk has no path this repository can
        // resolve, so the quotation is attributed rather than linked.
        target: readerPath ? relativeSrc(note.path, readerPath) : null,
        title: reader.info
          ? displayTitle(reader.info.metadata, reader.source?.name ?? "")
          : (reader.source?.name ?? "PDF"),
        citation,
        includeQuote: withQuote,
      });

      // Appended at the end rather than at the caret: the caret is in the
      // editor, which has not been focused since the reader was opened, so its
      // recorded position is wherever it was several minutes and one document
      // ago. The end of the note is where a passage being read into it goes.
      const { text } = insertionFor(note.content, note.content.length, markdown);
      notebook.saveNote(text);
      setNotice(
        `Added to the end of “${deriveTitle(note.content, note.frontmatter.title, note.path)}”.`,
      );
    },
    [note, readerPath, reader.info, reader.source, notebook],
  );

  /**
   * A flashcard whose answer is a passage from the PDF, with the page it came
   * from under it. The question is asked for, since only the reader knows what
   * the passage is the answer to.
   */
  const cardFromPdf = useCallback(
    (citation: PdfCitation) => {
      if (!note) return;
      const passage = citation.quote.replace(/\s+/g, " ").trim();
      if (!passage) return;
      const source = referenceMarkdown({
        target: readerPath ? relativeSrc(note.path, readerPath) : null,
        title: reader.info
          ? displayTitle(reader.info.metadata, reader.source?.name ?? "")
          : (reader.source?.name ?? "PDF"),
        citation,
      });
      setPrompt({
        title: "Make a flashcard",
        label: "What question does this passage answer?",
        body: passage.length > 280 ? `${passage.slice(0, 280)}…` : passage,
        confirmLabel: "Add card",
        onConfirm: (question) => {
          const asked = question.trim();
          if (!asked) return;
          const latest = notebook.note;
          if (!latest || latest.path !== note.path) return;
          const card = formatCard(asked, `${passage}\n— ${source}`);
          const { text } = insertionFor(latest.content, latest.content.length, card);
          notebook.saveNote(text);
          setNotice("Card added at the end of the note.");
        },
      });
    },
    [note, readerPath, reader.info, reader.source, notebook],
  );

  const links = useLinks({
    workspaceId: workspaceIdForLinks,
    paths: markdownPaths,
    openNotes: notebook.openNotes,
    loadNotes: notebook.allNotes,
    storedVersion: notebook.kept.version,
    hrefFor: hrefForPath,
    repo: workspace && !workspace.isLocal ? workspace.repo : null,
  });

  /**
   * `[[links]]` in a conversation, resolved against this notebook and opened
   * in the editor — closing the Lounge on the way, since the note is what the
   * reader asked to see.
   */
  const threadLinks = useMemo(
    () => ({
      resolve: links.resolve,
      open: (target: string) => {
        const path = links.pathFor(target);
        if (!path) {
          setNotice(`There is no note called “${target}” in this notebook yet.`);
          return;
        }
        setDialog(null);
        void notebook.openNote(path);
      },
    }),
    [links, notebook],
  );

  /**
   * The notes around the one being written, for ⌘K to weigh.
   *
   * The link graph is built for backlinks and answers this for free: a note
   * you linked to and a note that linked to you are equally near, because in
   * both cases somebody decided they belonged together.
   */
  const nearbyNotes = useMemo(
    () => (note && links.ready ? neighbourhood(links.graph, note.path) : null),
    [note, links.ready, links.graph],
  );

  /**
   * Creates the note a link points at but that nobody has written yet.
   *
   * The title is the target as typed, which is what makes the link resolve the
   * moment the note exists: the filename is slugified, but the frontmatter
   * title is not, and either is enough for the resolver to match on.
   */
  const createLinked = useCallback(
    (target: string) => {
      const folder = dirname(links.createPathFor(target, notePath ?? ""));
      void notebook.createNote(target, folder).then((created) => {
        if (created) track("note_created", { source: "link" });
      });
    },
    [links, notePath, notebook],
  );

  /** Flashcards in the open note are graded where they are written. */

  /**
   * A blank made from the selection toolbar only counts once the note is
   * tagged `flashcards`, so the first one tags it. Read through a ref and a
   * moment later: the highlight's own edit has to reach the note first, or
   * saving the tag would write the note as it was before the highlight.
   */
  const latestForBlanks = useRef({ note, update: notebook.updateFrontmatter });
  useEffect(() => {
    latestForBlanks.current = { note, update: notebook.updateFrontmatter };
  });
  const allowBlanks = useCallback(() => {
    window.setTimeout(() => {
      const { note: current, update } = latestForBlanks.current;
      if (!current || wantsClozes(current.frontmatter, current.content)) return;
      const tags: unknown = current.frontmatter.tags;
      const list = Array.isArray(tags)
        ? tags.map(String)
        : typeof tags === "string" && tags.trim()
          ? tags.split(/[,\s]+/)
          : [];
      void update({ ...current.frontmatter, tags: [...list, "flashcards"] });
      setNotice("Highlighted words in this note are now blanks to fill in, in Flashcards.");
    }, 400);
  }, []);
  /** A whole note pasted in brings its properties; they go where properties are. */
  const takeProperties = useCallback((found: NoteFrontmatter) => {
    const path = latestForBlanks.current.note?.path;
    window.setTimeout(() => {
      const { note: current, update } = latestForBlanks.current;
      if (!current || current.path !== path) return;
      void update({ ...current.frontmatter, ...found });
      setNotice(`Took ${Object.keys(found).join(", ")} from what you pasted as properties.`);
    }, 400);
  }, []);
  const flashcardBridge = useInlineFlashcards(
    workspace && note && !sealed ? note.path : null,
    notebook,
    setNotice,
    allowBlanks,
  );

  /**
   * Where the Flashcards dialog opens: the overview, or straight onto a card.
   * Every quick way in — the status bar count, the header button, ⌘⇧Y — skips
   * the overview, because the person pressing it already knows what they want.
   */
  const [flashcardsStart, setFlashcardsStart] = useState<"all" | string | null>(null);
  /** The open note as slides, full screen. */
  const [presenting, setPresenting] = useState(false);
  const openFlashcards = useCallback((start: "all" | string | null = null) => {
    setFlashcardsStart(start);
    setDialog("flashcards");
  }, []);
  /**
   * The assistant's model, lent to the Flashcards dialog to write cards from
   * the open note. Asking for cards is asking to send the note, so it goes
   * even when the assistant panel is set not to send notes with questions.
   */
  const [assistantSettings] = useAssistantSettings();
  const [assistantKey] = useAssistantKey(assistantSettings.provider);
  const cardWriter = useMemo(() => {
    if (!isReady(assistantSettings, assistantKey)) return null;
    return {
      name: assistantProvider(assistantSettings.provider).label,
      make: async (source: { title: string; content: string }, signal: AbortSignal) => {
        let reply = "";
        await streamChat({
          settings: { ...assistantSettings, sendNote: true },
          key: assistantKey,
          note: source,
          messages: [{ role: "user", text: cardsRequest(source.title) }],
          receipt: { purpose: "Flashcards", path: notebook.note?.path ?? null },
          signal,
          onDelta: (delta) => {
            reply += delta;
          },
        });
        const have = findCards("", "", source.content).map((card) => card.question);
        return readCardReply(reply, have);
      },
    };
  }, [assistantSettings, assistantKey, notebook]);

  /**
   * Writes a conversation into conversations/, with a summary by the reader's
   * own model when they ticked the box for one. Resolves to a reason it could
   * not, for the dialog to show.
   */
  const saveThreadAsNote = useCallback(
    async (discussion: NoteDiscussionDto, withSummary: boolean): Promise<string | null> => {
      let summary: string | undefined;
      if (withSummary) {
        if (!isReady(assistantSettings, assistantKey)) return "The assistant is not set up.";
        try {
          let reply = "";
          await streamChat({
            settings: { ...assistantSettings, sendNote: true },
            key: assistantKey,
            note: { title: discussion.title, content: transcriptOf(discussion) },
            messages: [{ role: "user", text: summaryRequest(discussion.title) }],
            receipt: { purpose: "Conversation summary", path: discussion.notePath },
            signal: AbortSignal.timeout(120_000),
            onDelta: (delta) => {
              reply += delta;
            },
          });
          summary = reply;
        } catch (error) {
          return `The summary could not be written: ${
            error instanceof Error ? error.message : String(error)
          }`;
        }
      }

      const made = threadToNote(discussion, {
        now: new Date(),
        ...(summary ? { summary } : {}),
      });
      const created = await notebook.createNote(
        made.title,
        CONVERSATION_FOLDER,
        made.content,
        made.frontmatter,
      );
      if (!created) return "The note could not be created. Is a notebook open?";
      track("note_created", { source: "conversation" });
      setSavingThread(null);
      setNotice(`Saved the conversation to ${created.path}.`);
      return null;
    },
    [assistantSettings, assistantKey, notebook],
  );

  /** Cards in the open note, for its "Study" button. */
  const settledNote = useSettled(note);
  const noteCardCount = useMemo(
    () =>
      settledNote && !sealed
        ? findCards(settledNote.path, "", settledNote.content, { pictures: true }).length
        : 0,
    [settledNote, sealed],
  );
  /**
   * Cards waiting today, across the notebook. Re-counted when a dialog closes,
   * the tree changes, or a card is written or removed in the open note.
   */
  const dueCount = useDueCount(
    workspace ? notebook : null,
    [notebook.tree, dialog === null, notebook.activePath, noteCardCount],
    isTemplatePath,
  );

  /** A canvas drawn in a note can place the notebook's notes, and open them. */
  const allNotesForCanvas = notebook.allNotes;
  const openNoteForCanvas = notebook.openNote;
  const canvasBridge = useMemo<CanvasBridge>(
    () => ({
      loadNotes: async () =>
        (await allNotesForCanvas())
          .filter((entry) => isMarkdown(entry.path))
          .map((entry) => ({
            path: entry.path,
            title: deriveTitle(entry.content, entry.frontmatter.title, entry.path),
            excerpt: excerptOf(entry.content),
          }))
          .sort((a, b) => a.title.localeCompare(b.title)),
      openNote: (path) => openNoteForCanvas(path),
    }),
    [allNotesForCanvas, openNoteForCanvas],
  );

  /** A spaced-reading block brings back highlights and saved quotes to reread. */
  const readNoteForReading = notebook.readNote;
  const upsertNoteForReading = notebook.upsertNote;
  const readingStore = useMemo(
    () =>
      workspace
        ? {
            allNotes: async () =>
              (await allNotesForCanvas()).map((entry) => ({
                path: entry.path,
                title: deriveTitle(entry.content, entry.frontmatter.title, entry.path),
                content: entry.content,
                frontmatter: entry.frontmatter,
              })),
            readNote: readNoteForReading,
            upsertNote: upsertNoteForReading,
            openNote: openNoteForCanvas,
          }
        : null,
    [workspace, allNotesForCanvas, readNoteForReading, upsertNoteForReading, openNoteForCanvas],
  );
  const readingBridge = useSpacedReading(readingStore);

  /**
   * Spelling suggestions, in every view. On by default; the switch is ⌘K and
   * is remembered by this browser.
   */
  const [spellingOn, setSpellingOn] = useState(spellingEnabled);
  // The dictionary is English; in a note marked as another language it would
  // underline every word. The browser's own checker takes over there.
  const language = noteLanguage(note?.frontmatter);
  const spellingBridge = useSpelling(
    spellingOn && !longNote && isEnglish(language),
    settledNote?.content,
  );
  const toggleSpelling = useCallback(() => {
    setSpellingOn((on) => {
      setSpellingEnabled(!on);
      return !on;
    });
  }, []);

  /** A course block turns a folder's notes into ordered lessons with a quiz. */
  const treeForCourse = notebook.tree;
  const { createFolder: makeCourseFolder, createNote: makeLesson } = notebook;
  const courseStore = useMemo(
    () =>
      workspace
        ? {
            folders: () =>
              collectFolders(treeForCourse).filter((path) => !isTemplatePath(`${path}/`)),
            allNotes: async () =>
              (await allNotesForCanvas())
                .filter((entry) => isMarkdown(entry.path))
                .map((entry) => ({
                  path: entry.path,
                  title: deriveTitle(entry.content, entry.frontmatter.title, entry.path),
                  content: entry.content,
                })),
            openNote: openNoteForCanvas,
            createFolder: async (name: string) => (await makeCourseFolder(name)) ?? null,
            addLesson: (folder: string) => void makeLesson("Lesson 1", folder),
            currentFolder: () => currentFolder || null,
          }
        : null,
    [
      workspace,
      treeForCourse,
      allNotesForCanvas,
      openNoteForCanvas,
      currentFolder,
      makeCourseFolder,
      makeLesson,
    ],
  );
  const courseBridge = useCourseBridge(courseStore);

  /**
   * The claim checker, on per note and remembered on this device. While it is
   * on, the notebook is indexed once and every sentence written is checked
   * against the other notes, saved pages and highlights.
   */
  const [claimsOn, setClaimsOn] = useState<ReadonlySet<string>>(() => {
    try {
      const stored = JSON.parse(window.localStorage.getItem(CLAIMS_KEY) ?? "[]") as unknown;
      return new Set(
        Array.isArray(stored) ? stored.filter((each) => typeof each === "string") : [],
      );
    } catch {
      return new Set();
    }
  });
  const toggleClaims = useCallback((path: string) => {
    setClaimsOn((current) => {
      const next = new Set(current);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      try {
        window.localStorage.setItem(CLAIMS_KEY, JSON.stringify([...next]));
      } catch {
        // Storage can be blocked; the choice lasts for this visit.
      }
      return next;
    });
  }, []);
  const checkingClaims = Boolean(notePath && claimsOn.has(notePath));
  const [supportIndex, setSupportIndex] = useState<SupportIndex | null>(null);
  const treeForClaims = notebook.tree;
  useEffect(() => {
    if (!checkingClaims) return;
    let live = true;
    void allNotesForCanvas().then((entries) => {
      if (!live) return;
      setSupportIndex(
        buildSupportIndex(
          entries
            .filter((entry) => isMarkdown(entry.path) && !isTemplatePath(entry.path))
            .map((entry) => ({
              path: entry.path,
              title: deriveTitle(entry.content, entry.frontmatter.title, entry.path),
              content: entry.content,
            })),
        ),
      );
    });
    return () => {
      live = false;
    };
  }, [checkingClaims, allNotesForCanvas, treeForClaims]);
  const claimBridge = useMemo<ClaimBridge>(() => {
    const seen = new Map<string, ReturnType<ClaimBridge["check"]>>();
    return {
      enabled: checkingClaims && supportIndex !== null,
      check: (sentence) => {
        if (!supportIndex) return null;
        if (!seen.has(sentence)) {
          const result = checkClaim(supportIndex, sentence, notePath);
          seen.set(
            sentence,
            result.status === "unsupported"
              ? { status: "unsupported" }
              : result.status === "supported"
                ? {
                    status: "supported",
                    title: `${result.source.title}, line ${result.source.line}`,
                  }
                : null,
          );
        }
        return seen.get(sentence) ?? null;
      },
    };
  }, [checkingClaims, supportIndex, notePath]);

  /**
   * The auto-glossary: every term the notebook defines, underlined wherever it
   * appears with its definition on hover. The notebook is read once (again
   * when files are added or renamed); the note being typed in is re-read as it
   * changes, so a definition written a moment ago works straight away.
   */
  const [glossaryOn, setGlossaryOn] = useState(() => {
    try {
      return window.localStorage.getItem(GLOSSARY_KEY) !== "off";
    } catch {
      return true;
    }
  });
  const toggleGlossary = useCallback(() => {
    setGlossaryOn((on) => {
      try {
        window.localStorage.setItem(GLOSSARY_KEY, on ? "off" : "on");
      } catch {
        // Blocked storage: the choice lasts for this visit.
      }
      return !on;
    });
  }, []);
  const [glossaryDefinitions, setGlossaryDefinitions] = useState<Map<
    string,
    GlossaryEntry[]
  > | null>(null);
  const wantGlossary = glossaryOn || dialog === "glossary";
  useEffect(() => {
    if (!wantGlossary) return;
    let live = true;
    void allNotesForCanvas().then((entries) => {
      if (!live) return;
      const perNote = new Map<string, GlossaryEntry[]>();
      for (const entry of entries) {
        if (!isMarkdown(entry.path) || isTemplatePath(entry.path) || isEncrypted(entry.content)) {
          continue;
        }
        perNote.set(
          entry.path,
          definitionsIn({
            path: entry.path,
            title: deriveTitle(entry.content, entry.frontmatter.title, entry.path),
            content: entry.content,
          }),
        );
      }
      setGlossaryDefinitions(perNote);
    });
    return () => {
      live = false;
    };
  }, [wantGlossary, allNotesForCanvas, treeForClaims]);
  const noteDefinitions = useMemo(
    () =>
      note && isMarkdown(note.path) && !isEncrypted(note.content)
        ? definitionsIn({ path: note.path, title, content: note.content })
        : [],
    [note, title],
  );
  // Only a change to the definitions themselves rebuilds the glossary, not
  // every keystroke in the note.
  const noteDefinitionsKey = JSON.stringify(noteDefinitions);
  const glossary = useMemo(() => {
    if (!glossaryDefinitions) return null;
    const merged = new Map(glossaryDefinitions);
    if (notePath) merged.set(notePath, JSON.parse(noteDefinitionsKey) as GlossaryEntry[]);
    return glossaryFrom(merged.values());
  }, [glossaryDefinitions, notePath, noteDefinitionsKey]);
  const glossaryBridge = useMemo<GlossaryBridge | undefined>(() => {
    if (!glossaryOn || !glossary || glossary.entries.size === 0) return undefined;
    return {
      enabled: true,
      version: versionOf(glossary),
      match: glossary.match,
      lookup: (key) => {
        const list = glossary.entries.get(key);
        const first = list?.[0];
        return first
          ? {
              term: first.term,
              definition: first.definition,
              source: first.title,
              path: first.path,
              line: first.line,
              others: new Set(list.map((entry) => entry.path)).size - 1,
            }
          : undefined;
      },
      open: (path, line) => {
        setReveal({ path, line });
        notebook.openNote(path);
      },
    };
  }, [glossaryOn, glossary, notebook]);

  /**
   * Live code blocks read files from GitHub through the same proxy every other
   * repository read uses. A block that names no branch reads the repository's
   * default — which for this notebook is the branch being written on.
   */
  const defaultBranches = useRef(new Map<string, Promise<string>>());
  /** A repository's default branch, asked of GitHub once per visit. */
  const defaultBranchOf = useCallback((repo: string): Promise<string> => {
    let known = defaultBranches.current.get(repo.toLowerCase());
    if (!known) {
      const [owner, name] = repo.split("/") as [string, string];
      known = describeRepo(owner, name).then((summary) => summary.defaultBranch);
      known.catch(() => defaultBranches.current.delete(repo.toLowerCase()));
      defaultBranches.current.set(repo.toLowerCase(), known);
    }
    return known;
  }, []);
  const { allNotes: notesForQueries, openNote: openFromQuery } = notebook;
  const queryBridge = useMemo<QueryBridge>(
    () => ({
      run: async (query) =>
        runQuery(
          query,
          (await notesForQueries())
            .filter(
              (entry) =>
                isMarkdown(entry.path) &&
                !isTemplatePath(entry.path) &&
                !isEncrypted(entry.content),
            )
            .map((entry) => ({
              path: entry.path,
              title: deriveTitle(entry.content, entry.frontmatter.title, entry.path),
              content: entry.content,
              frontmatter: entry.frontmatter,
            })),
        ),
      open: (path) => void openFromQuery(path),
    }),
    [notesForQueries, openFromQuery],
  );
  const liveCodeBridge = useMemo<LiveCodeBridge>(() => {
    const own =
      workspace && !workspace.isLocal ? `${workspace.repo.owner}/${workspace.repo.repo}` : null;
    const branchOf = (repo: string): Promise<string> =>
      repo === own && workspace ? Promise.resolve(workspace.repo.branch) : defaultBranchOf(repo);
    return {
      defaultRepo: own,
      read: async (repo, path, ref) => {
        if (!user)
          throw new Error("Sign in with GitHub to check this code against its repository.");
        const [owner, name] = repo.split("/") as [string, string];
        const file = await readRepoFile({
          owner,
          repo: name,
          ref: ref ?? (await branchOf(repo)),
          path,
        });
        return file ? file.content : null;
      },
      webUrl: (repo, path, ref, from, to) =>
        `https://github.com/${repo}/blob/${encodeURIComponent(ref ?? "HEAD")}/${path
          .split("/")
          .map(encodeURIComponent)
          .join("/")}#L${from}-L${to}`,
    };
  }, [workspace, user, defaultBranchOf]);

  /** The notebooks this person follows, read from following.md when the dialog opens. */
  const [followedNotebooks, setFollowedNotebooks] = useState<{
    path: string | null;
    list: Followed[];
  }>({
    path: null,
    list: [],
  });
  const loadFollowing = useCallback(async () => {
    const entry = (await allNotesForCanvas()).find(
      (each) => each.path === FOLLOWING_PATH || each.frontmatter.type === "following",
    );
    return { path: entry?.path ?? null, list: entry ? parseFollowing(entry.content) : [] };
  }, [allNotesForCanvas]);
  const readFollowing = useCallback(
    async () => setFollowedNotebooks(await loadFollowing()),
    [loadFollowing],
  );
  useEffect(() => {
    if (dialog !== "following") return;
    let live = true;
    void loadFollowing().then((result) => {
      if (live) setFollowedNotebooks(result);
    });
    return () => {
      live = false;
    };
  }, [dialog, loadFollowing]);

  /** The books quotes have been kept from, offered again in "Quote from a book". */
  const [bookList, setBookList] = useState<ReturnType<typeof bookTitles>>([]);
  useEffect(() => {
    if (dialog !== "book-quote") return;
    let live = true;
    void allNotesForCanvas().then((entries) => {
      if (!live) return;
      setBookList(
        bookTitles(
          entries.map((entry) => ({
            path: entry.path,
            title: deriveTitle(entry.content, entry.frontmatter.title, entry.path),
            frontmatter: entry.frontmatter,
          })),
        ),
      );
    });
    return () => {
      live = false;
    };
  }, [dialog, allNotesForCanvas]);

  /** A deck block shares this note's cards publicly, or copies a shared deck in. */
  /** The shared deck whose study room is open, by `owner/name`. */
  const [studyRoom, setStudyRoom] = useState<string | null>(null);
  const deckBridge = useMemo<DeckBridge>(
    () => ({
      openRoom: (repo) => setStudyRoom(repo),
      signedIn: () => user !== null,
      noteTitle: () => title || "Flashcards",
      read: async (repo, ref) => {
        const [owner = "", name = ""] = repo.split("/");
        const deck = await readSharedDeck(owner, name, ref);
        return { sha: deck.sha, content: deck.content };
      },
      share: async (input) => {
        const shared = await shareDeck(input);
        return { repo: `${shared.owner}/${shared.repo}`, sha: shared.sha };
      },
    }),
    [user, title, setStudyRoom],
  );

  const linkBridge = useMemo<LinkBridge>(
    () => ({
      resolve: links.resolve,
      open: (target) => {
        /**
         * A link naming a file in the repository opens the file.
         *
         * Checked first, and it has to be: `repo:scripts/scan.sh` resolves to
         * no note, so this fell through to the branch below and offered to
         * create a note *called* `repo:scripts/scan.sh`. Every link the file
         * picker wrote was therefore unopenable, and clicking one left a junk
         * note behind.
         */
        const repoTarget = parseRepoTarget(target);
        if (repoTarget && workspace && !workspace.isLocal) {
          setViewingFile(repoTarget);
          return;
        }

        const path = links.pathFor(target);
        // Clicking a link to a note that has not been written yet writes it.
        // Refusing to navigate would be technically correct and useless.
        if (path) notebook.openNote(path);
        else createLinked(target);
      },
      /**
       * An ordinary markdown link to a PDF in this repository opens the reader.
       *
       * Claimed here rather than left to the browser because following it would
       * navigate the tab to a path that resolves against this app's origin and
       * 404s — the link is correct, and correct for github.com, and simply not
       * something a browser sitting on `/editor` can follow.
       */
      openHref: (href) => {
        if (!workspace || workspace.isLocal || !notePath) return false;

        const target = pdfLinkTarget(notePath, href);
        if (!target) return false;

        openRepoPdf(target.path, target.fragment);
        return true;
      },
      notes: links.notes,
      tags: links.tags,
      headings: (target) => {
        const path = target ? links.pathFor(target) : notePath;
        return path ? links.headingsOf(path) : [];
      },
    }),
    [links, notebook, createLinked, workspace, notePath, openRepoPdf],
  );

  /**
   * Whether the open document is one that could be kept, and why not.
   *
   * Only a document opened from this machine is offered — one already in the
   * repository is already kept, and offering to save it again would be a
   * button that commits an identical file.
   */
  const pdfSaveHint = useMemo(() => {
    const open = reader.source;
    if (!open || open.kind !== "local" || readerPath) return null;
    return whyCannotSave(workspace, open.bytes.length);
  }, [reader.source, readerPath, workspace]);

  const canSavePdf =
    reader.source?.kind === "local" && !readerPath && pdfSaveHint === null && !savingPdf;

  /**
   * Keeps a PDF opened from this machine in the repository.
   *
   * Until this exists, a document dragged in from the desktop can be read and
   * quoted but not *linked* — there is no path in the repository for a link to
   * point at, so the quotation gets a plain attribution instead. Committing
   * the file turns every citation of it into a real link, and turns a paper
   * somebody happened to have in Downloads into part of the notebook, with
   * history, on every device.
   *
   * It goes in beside the note being read from it, in a `papers/` folder, for
   * the same reason images go beside the note that uses them.
   */
  const savePdfToNotebook = useCallback(async () => {
    const open = reader.source;
    if (!workspace || !open || open.kind !== "local") return;

    setSavingPdf(true);
    try {
      const path = pdfPathFor(workspace, open.name, takenPaths, note?.path);

      await commitToBranch({
        owner: workspace.repo.owner,
        repo: workspace.repo.repo,
        branch: workspace.repo.branch,
        directory: workspace.repo.directory,
        message: `add ${path.split("/").pop()}`,
        changes: [{ op: "upsert", path, content: toBase64(open.bytes), encoding: "base64" }],
      });

      // The reader keeps showing the same bytes — re-fetching them through the
      // proxy to display what it is already displaying would be a round trip
      // for nothing. What changes is that the document now has an address, so
      // citing it can write a link.
      const kept = localPdf ? await notebook.readNote(highlightsPathFor(localPdf)) : null;
      setReaderPath(path);
      await notebook.refreshTree();
      // Its highlights follow it to its new address.
      const held = parseHighlights(kept ?? "");
      if (held.length > 0) {
        const title = reader.info ? displayTitle(reader.info.metadata, open.name) : open.name;
        await notebook.upsertNote(highlightsPathFor(path), (content) =>
          held.reduce(
            (text, { citation }) => withHighlight(text, { pdfPath: path, title, citation }),
            content,
          ),
        );
      }
    } catch (problem) {
      setReaderError(problem instanceof Error ? problem.message : "That PDF could not be saved.");
    } finally {
      setSavingPdf(false);
    }
  }, [reader.source, reader.info, localPdf, workspace, takenPaths, note, notebook]);

  /**
   * Takes a file from this machine into the notebook.
   *
   * A file opened from the operating system becomes a real note — saved to
   * IndexedDB, synced to the repository like any other — that also happens to
   * have a file behind it. Anything less would mean a second kind of document
   * with its own tabs, its own storage and its own bugs, for no gain.
   *
   * Opening a file that is already open re-reads it into the tab it is already
   * in, rather than making a second copy. That is what every desktop editor
   * does, and the file on disk is the authority for a note that came from one.
   */
  /**
   * Puts a file opened from this machine into the notebook, where the person
   * says.
   *
   * It used to land at the top of the repository every time, and on a
   * connected one that is a commit in the wrong place before anybody could
   * say otherwise. So it asks first, starting from the folder of the note
   * being edited, and resolves null if the dialog is closed — the file is
   * then simply not opened.
   */
  const adoptFile = useCallback(
    async (file: LocalFile, existingNotePath: string | null): Promise<string | null> => {
      if (existingNotePath) {
        await replaceText(existingNotePath, file.text);
        notebook.openNote(existingNotePath);
        return existingNotePath;
      }

      const folders = collectFolders(notebook.tree);
      return new Promise<string | null>((resolve) => {
        setPrompt({
          title: `Open ${file.name}`,
          label: "Title",
          initialValue: stripExtension(file.name) || "Untitled",
          confirmLabel: "Open",
          body: file.handle
            ? "Saving writes back to the file on your computer, and to the folder chosen here."
            : "It becomes a note in the folder chosen here.",
          parent: {
            label: "Save in",
            options: ["", ...folders],
            initial: folders.includes(currentFolder) ? currentFolder : "",
            rootLabel: notebook.activeWorkspace?.name ?? "Repository root",
          },
          onConfirm: async (value, chosenParent) => {
            const { folder, title } = notePlacement(chosenParent, value);
            const created = await notebook.createNote(title || "Untitled", folder, file.text);
            if (created) track("note_created", { source: "file" });
            resolve(created?.path ?? null);
          },
          onCancel: () => resolve(null),
        });
      });
    },
    [notebook, currentFolder, replaceText],
  );

  const localFiles = useLocalFiles(adoptFile, openLocalPdf);

  /**
   * A file dropped onto the window opens: a PDF in the reader, a markdown or
   * text file as a note.
   *
   * Not a convenience. Firefox and Safari have no File System Access API, so
   * dropping is the way in there that skips a dialog — and for anything else
   * the browser's default for a drop is to navigate to the file, which throws
   * away everything unsaved in the tab. A markdown file used to get exactly
   * that, because only PDFs were caught here.
   *
   * Bound at the window rather than on a drop zone, because a drop zone that
   * only accepts a file over one particular rectangle is a target people miss.
   * Drops inside the editor are left to it: dragging a file into a note embeds
   * it, which is a different act from opening it.
   */
  const openDropped = localFiles.openDropped;
  useEffect(() => {
    const onDragOver = (event: DragEvent) => {
      // Preventing the dragover is what makes the drop reach us at all.
      if (event.dataTransfer?.types.includes("Files")) event.preventDefault();
    };

    const onDrop = (event: DragEvent) => {
      if (event.defaultPrevented || !event.dataTransfer) return;
      // Even a file ForkLeaf cannot open must not replace the app.
      event.preventDefault();
      if (!carriesOpenableFile(event.dataTransfer)) return;
      void openDropped(event.dataTransfer);
    };

    window.addEventListener("dragover", onDragOver);
    window.addEventListener("drop", onDrop);
    return () => {
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("drop", onDrop);
    };
  }, [openDropped]);

  /**
   * Saves the note, and the file behind it when there is one.
   *
   * Local storage already has every keystroke; this is the deliberate save.
   * For an ordinary note that means pushing to GitHub now rather than waiting
   * out the debounce, and for a note opened from this machine it also means
   * writing the file — which is not done on every keystroke, because
   * continuously rewriting a file in someone's home directory is not something
   * an editor should do without being asked.
   */
  const saveEverything = useCallback(async () => {
    if (note) {
      const written = await localFiles.saveToFile(
        note.path,
        serializeDocument(note.content, note.frontmatter),
      );
      if (written) {
        announce("Saved to the file");
        return;
      }
    }

    await notebook.syncNow();
    // Asked for by hand, so it is answered. Trouble is told by the status bar.
    if (notebook.unsaved.length === 0) announce("Saved");
  }, [note, localFiles, notebook]);

  const conflicts = notebook.sync.conflicts;
  // Derived rather than pushed into state by an effect, which would cause a
  // second render pass on every sync update.
  const showConflicts = conflicts.length > 0 && !conflictsDismissed;

  // The account record. Only for somebody who signed in: a visitor has no
  // account, and must not be given one by opening the page.
  useEffect(() => {
    if (!notebook.ready || !user) return;
    void upsertUserProfile(user);
  }, [notebook.ready, user]);

  const signedIn = Boolean(user);
  const signIn = useCallback(() => {
    trackSignInStarted("editor");
    /**
     * Straight to GitHub, and back to this note afterwards.
     *
     * This used to stop at a page choosing between two permission levels,
     * which put two cards of fine print between a person and the button they
     * had just pressed. The narrower, public-only grant is still offered on
     * `/sign-in` for anyone who goes looking; the button does the common thing.
     * A full navigation rather than `router.push`: the OAuth route is a
     * redirect, not a page.
     */
    const here = `${window.location.pathname}${window.location.search}`;
    const target = new URL(GITHUB_SIGN_IN_URL, window.location.origin);
    target.searchParams.set("next", here);
    window.location.assign(target.toString());
  }, []);
  const runBridge = useMemo(() => ({ signedIn, signIn }), [signedIn, signIn]);

  /**
   * Signing in again after a token expired, which is a different errand.
   *
   * It interrupted something: there is a note open and a queue waiting behind
   * a 401. So it says so on the sign-in page, and it comes back here rather
   * than to the dashboard — being bounced to a repository picker after fixing
   * a sign-in reads as having lost the note you were writing.
   *
   * Counted by the button on that page, not here, or it would count twice.
   */
  const signInAgain = useCallback(() => {
    const here = `${window.location.pathname}${window.location.search}`;
    router.push(`/sign-in?expired=1&next=${encodeURIComponent(here)}`);
  }, [router]);

  /**
   * The click on a failed push, doing whichever of the two things is needed.
   *
   * "Click to retry" is only the right offer while the sign-in still works.
   * When it does not, retrying pushes into the same refusal and the bar
   * reprints the same red sentence with nothing having moved — and the app
   * does not always know which case it is in. A push can fail for a reason
   * that never names the sign-in: a 500 from our own route, a proxy in the
   * way, a request that died before GitHub answered. All of those print the
   * general "could not push" sentence, whose retry is a dead end whenever the
   * real reason underneath was the session.
   *
   * So a failing push asks the server where it stands before offering
   * anything. If the sign-in has gone, the click is the sign-in — one press,
   * from the control the reader already went for, instead of a retry that
   * fails and a button that appears afterwards. Only on a failure, so an
   * ordinary "sync now" still goes straight to pushing.
   */
  const retrySync = useCallback(async () => {
    const failing = notebook.sync.status === "error" || notebook.sync.status === "blocked";

    if (failing && workspace && !workspace.isLocal) {
      // A server we cannot reach tells us nothing about the sign-in, so it
      // falls through to the retry rather than throwing somebody who is merely
      // offline at a sign-in page.
      const session = await fetchSession().catch(() => null);
      if (session && session.mode !== "github" && session.githubAvailable) {
        signInAgain();
        return;
      }
    }

    // Straight to the push, not through `saveEverything`. That helper writes
    // the open note back to its linked file on this computer and stops there
    // when it does — which is right for ⌘S and wrong here, because it meant a
    // press of "retry" on a failed *GitHub* push wrote a local file and never
    // went near the queue. From this control the push is the whole point.
    await notebook.syncNow();
  }, [notebook, workspace, signInAgain]);

  /**
   * The element the note is drawn into, so a picture in it can be found.
   *
   * A ref rather than an id lookup: two editors are never on screen at once
   * today, but a `document.querySelector` that assumes so is a bug waiting for
   * the day one is.
   */
  const canvasRef = useRef<HTMLDivElement | null>(null);
  /** The same element, as state: the "Discuss" button is handed it during render. */
  const [canvasElement, setCanvasElement] = useState<HTMLDivElement | null>(null);

  /**
   * Rings an image once the note it is in has actually drawn it.
   *
   * Opening a note is not the same as the note being on screen: its text is
   * fetched, the editor mounts, and an image resolves through an asset store
   * that may still be reading the bytes off this device. Marking the image in
   * the same tick as the open would reliably mark nothing.
   *
   * So it is retried across frames until the image appears or the window
   * closes. The window exists because "never" is a real answer — raw markdown
   * view draws no images at all — and something has to say so rather than
   * polling for the rest of the session.
   */
  const revealWhenDrawn = useCallback(
    (notePath: string, assetPath: string) =>
      new Promise<"revealed" | "not-rendered">((resolve) => {
        const deadline = Date.now() + 2500;

        const attempt = () => {
          const outcome = revealAsset({
            root: canvasRef.current,
            notePath,
            assetPath,
            // Recomputed each time: the resolver reads an asset store that
            // fills up while this is running, so its answer for a picture
            // being read off disk changes between one frame and the next.
            resolvedSrc: images.resolve?.(relativeSrc(notePath, assetPath)) ?? null,
          });

          if (outcome === "revealed" || Date.now() > deadline) {
            resolve(outcome);
            return;
          }

          requestAnimationFrame(attempt);
        };

        requestAnimationFrame(attempt);
      }),
    [images],
  );

  /**
   * Opens whatever a stuck file needs somebody to look at, and points at it.
   *
   * A note is its own answer — open it. A picture is not: it has no note of
   * its own, it lives inside one, and the one thing the reader needs is to be
   * standing in front of that note with the image in view.
   *
   * Which note that is used to be decided by `content.includes(filename)`,
   * which is a substring search for a bare name. It matched a note that merely
   * wrote the words `sunset.png` in a sentence, matched `archive/sunset.png`
   * in a different folder as readily as the picture actually queued, and, when
   * several notes were candidates, opened whichever came first. Every
   * reference form is resolved against the note holding it now, so the match
   * is the file and not its name.
   *
   * Opening the note was also only half the errand: in a note of any length,
   * "it is in here somewhere" is the same complaint the button was added to
   * answer, moved one step later. The image is scrolled to and ringed.
   */
  const locateUnsynced = useCallback(
    async (path: string) => {
      if (!imageTypeFor(path)) {
        await notebook.openNote(path);
        return;
      }

      const name = path.split("/").pop() ?? path;
      const notes = await notebook.allNotes();
      const holders = notes.filter((note) =>
        referencedPaths(note.path, note.content).includes(path),
      );
      const holder = holders[0];

      if (!holder) {
        setNotice(
          `${name} is not referenced by any note any more. Removing it will unblock everything else.`,
        );
        return;
      }

      await notebook.openNote(holder.path);

      // Also used in more than one note, which changes what removing it means.
      const alsoIn = holders.length > 1 ? ` It is used in ${holders.length} notes.` : "";

      const outcome = await revealWhenDrawn(holder.path, path);

      setNotice(
        outcome === "revealed"
          ? `${name} is here, in ${holder.path}.${alsoIn}`
          : // Raw markdown draws no images, so there is nothing on screen to
            // ring. Saying which note it is in beats a silent no-op.
            `${name} is in ${holder.path}. Switch to Rich or Split view to see it.${alsoIn}`,
      );
    },
    [notebook, revealWhenDrawn],
  );

  // ── Actions ─────────────────────────────────────────────────────────────

  /**
   * What "the top" is, in words. A notebook kept only on this device has no
   * repository yet, and telling someone their note went into one is how they
   * come to believe it is backed up.
   */
  const topLevelName = workspace?.isLocal ? "this notebook" : "your repository";

  const handleCreate = useCallback(
    (folder: string) => {
      const folders = collectFolders(notebook.tree);

      setPrompt({
        title: "New note",
        label: "Title",
        initialValue: "Untitled note",
        confirmLabel: "Create",
        // Where it lands, chosen before it lands there. A note created into
        // the wrong folder on a connected repository is already a commit by
        // the time anybody notices — and the folder used to be fixed to the
        // one of the note being edited, with no way to pick another here.
        body: "Type a slash in the title to make a new folder on the way.",
        parent: {
          label: "Save in",
          options: ["", ...folders],
          initial: folders.includes(folder) ? folder : "",
          rootLabel: notebook.activeWorkspace?.name ?? "Repository root",
        },
        onConfirm: async (value, chosenParent) => {
          const placement = notePlacement(chosenParent, value);
          const created = await notebook.createNote(
            placement.title || "Untitled note",
            placement.folder,
          );
          if (!created) return;
          track("note_created", { source: "new" });

          /**
           * Where it went, said out loud and pointed at.
           *
           * The sidebar now opens the folders above a new note and scrolls to
           * it, which answers "where is it" for anybody looking at the sidebar
           * — but not for anybody who has it collapsed, or who is on a phone
           * where the tree is a drawer over the note. So the path is stated
           * too, and the sidebar is put back if it was folded away.
           */
          setSidebarCollapsed(false);
          setNotice(
            dirname(created.path)
              ? `Created ${created.path}`
              : `Created ${created.path}, at the top of ${topLevelName}`,
          );
        },
      });
    },
    [notebook, topLevelName],
  );

  /**
   * "New note" from outside the page: the desktop app's menu sends an event,
   * and the installed app's icon shortcut opens `?new=1`.
   */
  /** Copies the bookmarklet, or shows it to be copied by hand. */
  const copyBookmarklet = useCallback(async () => {
    const address = bookmarklet(window.location.origin);
    try {
      await navigator.clipboard.writeText(address);
      setNotice(
        "Copied. Make a new bookmark and paste this as its address, then press it on any page.",
      );
    } catch {
      setPrompt({
        title: "Save to ForkLeaf bookmarklet",
        body: "This page may not write to the clipboard. Copy the text below, make a new bookmark, and paste it as the address.",
        label: "Address",
        initialValue: address,
        confirmLabel: "Done",
        onConfirm: () => undefined,
      });
    }
  }, []);

  const createHere = useRef(() => {});
  useEffect(() => {
    createHere.current = () => handleCreate(currentFolder);
  });
  useEffect(() => {
    const onNew = () => createHere.current();
    window.addEventListener("forkleaf:new-note", onNew);
    return () => window.removeEventListener("forkleaf:new-note", onNew);
  }, []);
  const askedForNew = searchParams.get("new") === "1";
  useEffect(() => {
    if (!askedForNew || notebookLoading) return;
    createHere.current();
    // Answered, so a reload does not ask again.
    router.replace("/editor");
  }, [askedForNew, notebookLoading, router]);

  /** A note to look around in. Only ever added to a notebook with none. */
  const openSample = async () => {
    await notebook.createNote(SAMPLE_TITLE, "", SAMPLE_NOTE);
  };
  const { touring, startTour, closeTour } = useWalkthrough({
    prepare: async () => {
      // Never into a repository without being asked: there it is a commit.
      if (!note && workspace?.isLocal && notebook.tree.length === 0) await openSample();
    },
    quiet: notebookLoading || saveKey !== "",
    workspaces: notebook.workspaces,
    loadNotes: loadNotesForSave,
  });

  const sayRelinked = useCallback((count: number) => {
    if (count > 0) setNotice(`Updated the links in ${count} ${count === 1 ? "note" : "notes"}.`);
  }, []);

  const handleRename = useCallback(
    (path: string) => {
      const currentName = (path.split("/").pop() ?? path).replace(/\.mdx?$/i, "");

      setPrompt({
        title: "Rename note",
        nameOnly: true,
        label: "Name",
        initialValue: currentName,
        confirmLabel: "Rename",
        onConfirm: async (value) => {
          // Renaming rewrites the file, so its content has to be loaded first.
          const target =
            notebook.note?.path === path ? notebook.note : await notebook.openNoteAndReturn(path);
          if (!target) return;

          sayRelinked(
            await notebook.renameNote(
              target,
              // As typed: capitals and spaces are how other apps name notes too.
              joinPath(dirname(path), `${nameAsTyped(value)}${extname(path) || ".md"}`),
            ),
          );
        },
      });
    },
    [notebook, sayRelinked],
  );

  /**
   * Moves a note into another folder.
   *
   * A move and a rename are the same operation in a repository — the folder is
   * part of the path — so this is `renameNote` with the filename kept and the
   * directory replaced. Dragging is the only way to reorganise notes without
   * retyping their names, which on a tree of a few hundred is the difference
   * between reorganising and not bothering.
   */
  const handleMoveNote = useCallback(
    async (path: string, toFolder: string) => {
      const name = path.split("/").pop();
      if (!name) return;

      const wanted = joinPath(toFolder, name);
      if (wanted === path) return;

      // A drag has no field to correct, so a name that is taken gets a number
      // rather than a refusal — and the reader is told, because the note is
      // not called what it was a moment ago.
      const target = uniquePath(
        wanted,
        collectFilePaths(notebook.tree).filter((candidate) => candidate !== path),
      );

      const note =
        notebook.note?.path === path ? notebook.note : await notebook.openNoteAndReturn(path);
      if (!note) return;

      try {
        sayRelinked(await notebook.renameNote(note, target));
        if (target !== wanted) {
          setNotice(`There was already a ${name} there, so this one is now ${target}.`);
        }
      } catch (error: unknown) {
        notebook.reportError(error instanceof Error ? error.message : "The note was not moved.");
      }
    },
    [notebook, sayRelinked],
  );

  /**
   * Makes a folder, somewhere you choose.
   *
   * `parent` is where the dialog was opened from — the right-click target, or
   * the folder of the note being edited — and it is a starting point rather
   * than a verdict. The picker lists every folder in the tree, so making a
   * subfolder under one you are not currently in no longer means closing this,
   * navigating there, and opening it again.
   */
  const handleCreateFolder = useCallback(
    (parent: string) => {
      const folders = collectFolders(notebook.tree);

      setPrompt({
        title: "New folder",
        label: "Folder name",
        initialValue: "",
        confirmLabel: "Create",
        body: "Folders are made of the notes inside them, so this one appears in your repository as soon as it holds its first note.",
        parent: {
          label: "Inside",
          // The root first, then every existing folder, so "somewhere else"
          // is a choice from a list rather than a path you have to spell.
          options: ["", ...folders],
          initial: folders.includes(parent) ? parent : "",
          rootLabel: notebook.activeWorkspace?.name ?? "Repository root",
        },
        onConfirm: async (value, chosenParent) => {
          const name = value.trim().replace(/^\/+|\/+$/g, "");
          if (!name) return;
          await notebook.createFolder(chosenParent ? `${chosenParent}/${name}` : name);
        },
      });
    },
    [notebook],
  );

  /**
   * Moves a folder under another one, from a drag in the tree.
   *
   * A folder move is a rename in a repository — git tracks files, so every note
   * beneath it moves and the old directory stops existing. `renameFolder`
   * already does exactly that, so this only has to work out the new path and
   * refuse the moves that would destroy the tree.
   */
  const handleMoveFolder = useCallback(
    async (path: string, toFolder: string) => {
      const name = path.split("/").pop();
      if (!name) return;

      // Into itself, into its own descendant, or back where it already is.
      // The first two would rename a folder to a path inside itself and lose
      // every note under it; the third is a no-op worth skipping before it
      // becomes a commit.
      if (toFolder === path || toFolder.startsWith(`${path}/`)) return;
      const target = toFolder ? `${toFolder}/${name}` : name;
      if (target === path) return;

      try {
        sayRelinked(await notebook.renameFolder(path, target));
      } catch (error: unknown) {
        notebook.reportError(error instanceof Error ? error.message : "The folder was not moved.");
      }
    },
    [notebook, sayRelinked],
  );

  /** The same move, for a keyboard or a finger: pick the folder from a list. */
  const handleMoveTo = useCallback(
    (path: string, kind: "file" | "folder") => {
      const from = dirname(path);
      const options = ["", ...collectFolders(notebook.tree)].filter(
        (folder) =>
          folder !== from &&
          (kind === "file" || (folder !== path && !folder.startsWith(`${path}/`))),
      );
      if (options.length === 0) {
        setNotice("There is no other folder to move it to yet. Make one first.");
        return;
      }
      setPrompt({
        title: `Move “${(path.split("/").pop() ?? path).replace(/\.mdx?$/i, "")}”`,
        label: "Folder",
        confirmLabel: "Move",
        parentOnly: true,
        parent: {
          label: "Move to",
          options,
          initial: options[0]!,
          rootLabel: notebook.activeWorkspace?.name ?? "Top of the notebook",
        },
        onConfirm: async (_value, folder) => {
          await (kind === "file" ? handleMoveNote : handleMoveFolder)(path, folder);
        },
      });
    },
    [notebook, handleMoveNote, handleMoveFolder],
  );

  const handleRenameFolder = useCallback(
    (path: string) => {
      const currentName = path.split("/").pop() ?? path;

      setPrompt({
        title: "Rename folder",
        label: "Folder name",
        initialValue: currentName,
        confirmLabel: "Rename",
        body: "Every note in the folder moves with it, which on a connected repository is committed as a set of renames.",
        onConfirm: async (value) => {
          const name = value.trim();
          if (!name || name === currentName) return;

          const parent = path.split("/").slice(0, -1).join("/");
          sayRelinked(await notebook.renameFolder(path, parent ? `${parent}/${name}` : name));
        },
      });
    },
    [notebook, sayRelinked],
  );

  /**
   * Opens the book dialog for a folder, with its notes already in hand.
   *
   * The notes are fetched here rather than inside the dialog because they come
   * from the store rather than from the network: reading them is fast, and a
   * dialog that opens empty and fills in a moment later is a dialog whose
   * chapter list moves under the reader while they are counting it.
   */
  const handlePublishFolder = useCallback(
    async (path: string, asCourse = false) => {
      try {
        setBook({ folder: path, notes: await loadAllNotes(), course: asCourse });
      } catch {
        notebook.reportError("Those notes could not be read, so the book was not opened.");
      }
    },
    [loadAllNotes, notebook],
  );

  /** What a deletion means here, which depends on where the notebook lives. */
  const afterDeleting = workspace?.isLocal
    ? "It waits in Recently deleted on this device for 30 days, and after that it is gone for good."
    : "It is deleted from the repository too, where git history keeps it. A copy also waits in Recently deleted on this device for 30 days.";

  const offerUndo = useCallback((path: string, ids: string[]) => {
    setNotice(null);
    setUndo({
      ids,
      text: ids.length > 0 ? `Deleted “${path}”.` : `Deleted “${path}”. No copy could be kept.`,
    });
  }, []);

  const undoDelete = useCallback(async () => {
    if (!undo) return;
    setUndo(null);
    const [first] = await notebook.restoreDeleted(undo.ids);
    if (!first) {
      notebook.reportError("That could not be brought back. Look in Recently deleted.");
      return;
    }
    setNotice(
      undo.ids.length > 1 ? `Brought back ${undo.ids.length} files.` : `Brought back ${first}.`,
    );
    if (undo.ids.length === 1 && isMarkdown(first)) await notebook.openNote(first);
  }, [undo, notebook]);

  const handleDeleteFolder = useCallback(
    (path: string) => {
      setPrompt({
        title: "Delete folder",
        label: "",
        destructive: true,
        confirmLabel: "Delete",
        body: `“${path}” and everything inside it will be deleted. ${afterDeleting}`,
        onConfirm: async () => {
          const kept = await notebook.deleteFolder(path);
          offerUndo(path, kept);
        },
      });
    },
    [notebook, afterDeleting, offerUndo],
  );

  /**
   * Disconnects a repository from this device.
   *
   * Worth spelling out in the dialog what this is not: no commit is made, and
   * nothing on GitHub is touched. What goes is this device's copy — the notes
   * cached here, the cached tree, and any queued change that never made it
   * out, which is the one part that is not recoverable and so is counted in
   * the warning rather than left as a surprise.
   */
  /**
   * What this repository has published, and whether the open note is one.
   *
   * Read once per workspace and shared by the panel and the dialog, so both
   * agree — and so publishing leaves a mark somewhere other than the dialog
   * that did it.
   */
  const publishedPages = usePublishedPages(workspace);

  const publishedNote = useMemo(() => {
    if (!note) return undefined;

    const slug = slugifyFilename(stripExtension(note.path.split("/").pop() ?? "note"));
    const page = publishedPages.pages.get(slug);

    return page ? { url: page.url } : undefined;
  }, [note, publishedPages.pages]);

  const handleDisconnectRepo = useCallback(
    (workspace: Workspace) => {
      const unpushed = notebook.sync.pendingCount;
      const isOpen = workspace.id === notebook.activeWorkspace?.id;

      setPrompt({
        title: "Disconnect repository",
        label: "",
        destructive: true,
        confirmLabel: "Disconnect",
        body:
          `“${workspace.name}” will be removed from this device. The repository on GitHub is not touched — ` +
          `everything pushed to it stays there, and connecting it again brings it all back.` +
          (isOpen && unpushed > 0
            ? ` ${unpushed} change${unpushed === 1 ? "" : "s"} here ${
                unpushed === 1 ? "has" : "have"
              } not been pushed yet, and will be lost.`
            : ""),
        onConfirm: async () => {
          await notebook.removeWorkspace(workspace.id);
        },
      });
    },
    [notebook],
  );

  const handleDelete = useCallback(
    (path: string) => {
      setPrompt({
        title: "Delete note",
        label: "",
        destructive: true,
        confirmLabel: "Delete",
        body: `“${path}” will be deleted. ${afterDeleting}`,
        onConfirm: async () => {
          // By path, not by opening it first: reading the note reaches for
          // GitHub, and a note GitHub will not hand over — expired sign-in, no
          // connection — used to make Delete do nothing at all.
          const kept = await notebook.deleteNoteAt(path);
          offerUndo(path, kept);
        },
      });
    },
    [notebook, afterDeleting, offerUndo],
  );

  /**
   * Points a note's broken images back at the files they meant.
   *
   * Notes written before images were filed beside the note that uses them — or
   * moved by a version of this app that did not carry their links along — refer
   * to paths that hold nothing, and every picture in them is a broken box here
   * and on github.com. The files are still there; only the link is wrong, and
   * that is repairable without asking anybody anything.
   *
   * So it repairs itself, on open, rather than waiting for someone to discover
   * a menu item. A person who opens a note full of broken images wants the
   * images, not a diagnosis — and this is the only kind of edit an editor may
   * reasonably make unbidden: one that restores what the note already said,
   * changing where a link points and never what the note means.
   *
   * It is deliberately timid. Only links that resolve to nothing are touched,
   * only where the file is identifiable beyond doubt, and if the note has moved
   * on since — because somebody kept typing — the repair is dropped rather than
   * written over their work.
   */
  const repairImages = useCallback(
    async (options: { announce: boolean }) => {
      const note = notebook.note;
      if (!note || !hasRelativeImages(note.content)) return;

      const opened = note.content;
      const path = note.path;

      try {
        const result = await repairNoteLinks(
          workspace,
          path,
          opened,
          Object.keys(notebook.assetUrls),
        );

        if (result.fixed.length === 0) {
          if (!options.announce) return;
          setNotice(
            result.unresolved.length > 0
              ? `Nothing in this repository matches ${result.unresolved.length === 1 ? "that link" : "those links"}: ${result.unresolved.slice(0, 3).join(", ")}`
              : "Every image in this note points at a file that exists.",
          );
          return;
        }

        // Typed since it was read: their version is the one that counts.
        if (notebook.note?.path !== path || notebook.note.content !== opened) return;
        // Repairing image links rewrites the note, which is exactly the kind
        // of well-meaning automatic change a locked note is locked against.
        if (notebook.isLocked(path)) return;

        await notebook.saveNote(result.content);
        setNotice(
          `${result.fixed.length} ${result.fixed.length === 1 ? "image was" : "images were"} pointing at the wrong place. Fixed.` +
            (result.unresolved.length > 0
              ? ` ${result.unresolved.length} could not be found.`
              : ""),
        );
      } catch (error) {
        // Silent when nobody asked: a repository that cannot be read right now
        // is not a thing to interrupt somebody's writing about, and the note is
        // no worse off than it was.
        if (!options.announce) return;
        notebook.reportError(
          error instanceof Error ? error.message : "Those images could not be looked up.",
        );
      }
    },
    [notebook, workspace],
  );

  /**
   * Runs the repair once per note, as it is opened.
   *
   * Keyed by the note's path and checked against a set, so switching tabs back
   * and forth does not re-ask, and a note being typed in is never interrupted
   * by a second pass.
   */
  const healed = useRef<Set<string>>(new Set());

  useEffect(() => {
    const path = notebook.note?.path;
    if (!path || healed.current.has(path)) return;

    healed.current.add(path);
    void repairImages({ announce: false });
    // `repairImages` reads the open note through `notebook`, which changes on
    // every keystroke; depending on it here would re-run this on each one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notebook.note?.path]);

  useEffect(() => {
    if (!undo) return;
    const timer = setTimeout(() => setUndo(null), 15_000);
    return () => clearTimeout(timer);
  }, [undo]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 8000);
    return () => clearTimeout(timer);
  }, [notice]);

  /**
   * Says so when a note is updated from GitHub behind your back.
   *
   * Notes now refresh themselves when somebody else commits — but text that
   * rewrites itself while you are reading it is unnerving unless something
   * says why, and "which of my open notes just changed" is exactly what you
   * need to know afterwards.
   */
  const remoteChange = notebook.remoteChange;
  const [announcedPull, setAnnouncedPull] = useState<number | null>(null);

  if (remoteChange && remoteChange.at !== announcedPull) {
    setAnnouncedPull(remoteChange.at);
    const names = remoteChange.paths.map((path) => path.split("/").pop() ?? path);
    setNotice(
      names.length === 1
        ? `Updated ${names[0]} with a change from GitHub`
        : `Updated ${names.length} notes with changes from GitHub: ${names.join(", ")}`,
    );
  }

  const handleSignOut = useCallback(async () => {
    // Forgotten before the session goes, so the next person on this
    // browser is not attributed to the one who just left.
    postHogReset();
    await signOut();
    router.push("/");
    // The session cookie is gone, so anything the server rendered from it is
    // now stale.
    router.refresh();
  }, [router]);

  /**
   * What ⌘K can do, beyond opening a note.
   *
   * Everything here is reachable by mouse somewhere else too — the palette is a
   * faster route to existing actions, not a second place where features live.
   */
  /**
   * The two actions that belong in the "/" menu and the toolbar but cannot
   * live in the editor package: one has to list the repository, the other has
   * to fetch a web page. Gated exactly as their panel buttons are.
   */
  const editorExtras = useMemo(() => {
    const list: { id: string; label: string; hint: string; icon: React.ReactNode }[] = [];

    if (workspace && !workspace.isLocal) {
      list.push({
        id: "link-file",
        label: "Link a file",
        hint: "A file in this repository, pinned to the revision you read",
        // Drawn to the same recipe as the editor's own block icons — 16px
        // grid, 1.4 stroke, round caps — because it sits between them in the
        // "/" menu, where a thinner, squarer icon read as a rendering fault.
        icon: (
          <ExtraGlyph d="M9 1.75H4.5A1.75 1.75 0 0 0 2.75 3.5v9c0 .97.78 1.75 1.75 1.75h7a1.75 1.75 0 0 0 1.75-1.75V6zM9 1.75V6h4.25M7.1 11.4a1.2 1.2 0 0 0 1.7.1l.9-.9a1.2 1.2 0 0 0-1.7-1.7l-.4.4M8.4 10.1a1.2 1.2 0 0 0-1.7-.1l-.9.9a1.2 1.2 0 0 0 1.7 1.7l.4-.4" />
        ),
      });
    }

    if (user) {
      list.push({
        id: "capture",
        label: "Web source",
        hint: "A page with its address, the time you read it, and an archived copy",
        icon: (
          <ExtraGlyph d="M3.75 2.75h6.5a1 1 0 0 1 1 1V7M3.75 2.75v10.5L6.5 11.2M14 11a3 3 0 1 1-6 0 3 3 0 0 1 6 0M11 9.6v1.5l1 .7" />
        ),
      });
    }

    return list;
  }, [workspace, user]);

  const templates = useMemo(() => templatesIn(takenPaths), [takenPaths]);

  /**
   * Scheduled templates: once a day, per notebook, make the note each template
   * with a `schedule` is due to make, if it is not there already. Made in the
   * background — the note being read stays the note being read — and said in
   * one line.
   */
  const scheduledRun = useRef<string | null>(null);
  const scheduledInputs = useRef({ templates, takenPaths, notebook });
  useEffect(() => {
    scheduledInputs.current = { templates, takenPaths, notebook };
  });
  useEffect(() => {
    if (!notebook.ready || !workspace) return;
    const now = new Date();
    const key = `${workspace.id}:${dateStamp(now)}`;
    // Wait for the tree: a notebook still loading has no templates yet, and
    // would look as if every scheduled note were missing.
    if (scheduledRun.current === key || takenPaths.length === 0) return;
    scheduledRun.current = key;

    void (async () => {
      const { templates: all, takenPaths: taken, notebook: book } = scheduledInputs.current;
      const made: string[] = [];
      for (const template of all) {
        const raw = await book.readDocument(template.path);
        if (raw === null) continue;
        const due = scheduledNote(
          { name: template.name, frontmatter: parseDocument(raw).frontmatter },
          now,
        );
        if (!due || taken.includes(due.path)) continue;
        const { content, frontmatter } = noteFromTemplate(raw, { title: due.title, now });
        const own = Object.fromEntries(
          Object.entries(frontmatter).filter(([field]) => !SCHEDULE_FIELDS.includes(field)),
        );
        const written = await book.upsertNote(due.path, () => content);
        if (written === null) continue;
        if (Object.keys(own).length > 0) await book.setNoteProperties(due.path, own);
        made.push(due.path);
      }
      if (made.length === 1) setNotice(`Made today's scheduled note, ${made[0]}`);
      else if (made.length > 1)
        setNotice(`Made ${made.length} scheduled notes: ${made.join(", ")}`);
    })();
  }, [notebook.ready, workspace, takenPaths.length]);

  /** Opens today's journal note, making it first when there is not one yet. */
  const openToday = useCallback(async () => {
    const now = new Date();
    const path = dailyNotePath(now);
    if (takenPaths.includes(path)) {
      notebook.openNote(path);
      return;
    }

    const title = dateStamp(now);
    const raw = takenPaths.includes(dailyTemplate())
      ? await notebook.readDocument(dailyTemplate())
      : null;
    const made =
      raw !== null
        ? noteFromTemplate(raw, { title, now })
        : { content: defaultDailyNote(now), frontmatter: {} };

    const created = await notebook.createNote(
      title,
      journalFolder(),
      made.content,
      made.frontmatter,
    );
    if (!created) return;
    track("note_created", { source: "daily" });
    setNotice(`Started today's note, ${created.path}`);
  }, [notebook, takenPaths]);

  /** Writes this week's review into the journal, or opens it when it exists. */
  /** Paths as the lineage dialog lists them: once each, with their titles. */
  const uniqueLinks = (paths: readonly string[]) =>
    [...new Set(paths)].map((path) => ({
      path,
      title: stripExtension(path.split("/").pop() ?? path),
    }));

  /** Writes (or refreshes) the open note's map of contents from the link graph and its tags. */
  const writeMapOfContents = useCallback(async () => {
    if (!note || !links.ready) return;
    const describe = (entry: {
      path: string;
      content: string;
      frontmatter: Record<string, unknown>;
    }) => ({
      path: entry.path,
      title: deriveTitle(entry.content, entry.frontmatter.title, entry.path),
      tags: extractTags(entry.content, entry.frontmatter.tags),
    });
    const all = (await notebook.allNotes())
      .filter((entry) => isMarkdown(entry.path) && !isTemplatePath(entry.path))
      .map(describe);
    const self = describe(note);
    const section = mapOfContents({
      note: self,
      linksTo: (links.graph.outgoing.get(note.path) ?? []).flatMap((ref) =>
        ref.to ? [ref.to] : [],
      ),
      linkedFrom: (links.graph.backlinks.get(note.path) ?? []).map((ref) => ref.from),
      notes: all,
    });
    const latest = notebook.note;
    if (!latest || latest.path !== note.path) return;
    notebook.saveNote(withMapOfContents(latest.content, section));
    setNotice("Map of contents written at the end of the note. Run it again to refresh it.");
  }, [note, links.ready, links.graph, notebook]);

  const writeWeeklyReview = useCallback(async () => {
    const now = new Date();
    const path = weeklyReviewPath(now);
    if (takenPaths.includes(path)) {
      notebook.openNote(path);
      return;
    }

    const notes = (await notebook.allNotes())
      .filter((entry) => isMarkdown(entry.path))
      .map((entry) => {
        const created = entry.frontmatter.created as unknown;
        return {
          path: entry.path,
          title: deriveTitle(entry.content, entry.frontmatter.title, entry.path),
          content: entry.content,
          created:
            created instanceof Date
              ? created.toISOString()
              : typeof created === "string"
                ? created
                : null,
          updatedAt: entry.updatedAt,
          status: formatValue(entry.frontmatter.status),
        };
      });

    // Notes deleted this week are the ones in the notebook as it stood at the
    // end of last Sunday and not in it now. Only a repository remembers that.
    let deleted: string[] = [];
    if (workspace && !workspace.isLocal) {
      try {
        const { commit, tree } = await readNotebookAt(
          workspace.repo,
          daysBefore(isoWeek(now).monday, 1),
        );
        if (commit) {
          deleted = deletedSince(collectFilePaths(tree), takenPaths)
            .filter((entry) => !entry.movedTo)
            .map((entry) => entry.path);
        }
      } catch {
        // Offline, or GitHub is slow: the rest of the week is still worth
        // writing down, and the review simply leaves the deletions out.
      }
    }

    // The notebook check over the same notes: what points at nothing, and what
    // has probably gone out of date. Best effort — a review without it is still
    // a review.
    let stale: StaleEntry[] = [];
    try {
      const survey = surveyNotebook(
        notes.map((entry) => ({
          path: entry.path,
          content: entry.content,
          updatedAt: entry.updatedAt,
          frontmatterTitle: entry.title,
        })),
        { files: new Set(await knownFiles()) },
      );
      stale = staleEntries(survey.notes);
    } catch {
      // Leave the section out.
    }

    const created = await notebook.createNote(
      weeklyReviewTitle(now),
      journalFolder(),
      formatWeeklyReview(summariseWeek(notes, now, deleted, stale)),
    );
    if (!created) return;
    track("note_created", { source: "weekly" });
    setNotice(`Wrote this week's review, ${created.path}`);
  }, [notebook, takenPaths, workspace, knownFiles]);

  /** What I learned this month: written once a month, opened after that. */
  const writeMonthlyPage = useCallback(async () => {
    const now = new Date();
    const path = monthlyPagePath(now);
    if (takenPaths.includes(path)) {
      notebook.openNote(path);
      return;
    }
    const [entries, schedule] = await Promise.all([
      notebook.allNotes(),
      notebook.readNote(SCHEDULE_PATH),
    ]);
    const notes = entries
      .filter((entry) => isMarkdown(entry.path))
      .map((entry) => {
        const created = entry.frontmatter.created as unknown;
        return {
          path: entry.path,
          title: deriveTitle(entry.content, entry.frontmatter.title, entry.path),
          content: entry.content,
          created:
            created instanceof Date
              ? created.toISOString()
              : typeof created === "string"
                ? created
                : null,
          updatedAt: entry.updatedAt,
        };
      });
    const created = await notebook.createNote(
      path.replace(/^.*\//, "").replace(/\.md$/, ""),
      journalFolder(),
      formatMonthlyPage(summariseMonth(notes, schedule, now)),
    );
    if (!created) return;
    track("note_created", { source: "monthly" });
    setNotice(`Wrote what you learned this month, ${created.path}`);
  }, [notebook, takenPaths]);

  const encryptCurrent = useCallback(
    async (passphrase: string, neutralName: boolean) => {
      if (!note) return;
      let path = note.path;
      if (neutralName) {
        path = uniquePath(joinPath(dirname(path), "private-note.md"), takenPaths);
        await notebook.renameNote(note, path);
      }
      const written = await encrypted.encrypt(path, note.content, note.frontmatter, passphrase);
      if (!written) {
        throw new Error("The note could not be written. It may be locked on this device.");
      }
      setDialog(null);
      setNotice(`Encrypted ${path}. Its passphrase is the only way back in.`);
    },
    [note, notebook, takenPaths, encrypted],
  );

  const removeEncryption = useCallback(() => {
    if (!note || !opened) return;
    const path = note.path;
    setPrompt({
      title: "Remove encryption?",
      label: "",
      destructive: true,
      confirmLabel: "Remove encryption",
      body: "The note is written back as plain text, readable by anyone who can read this repository. Its earlier encrypted versions stay in the history.",
      onConfirm: async () => {
        if (!(await encrypted.decrypt(path))) {
          notebook.reportError(`${path} could not be written. It may be locked on this device.`);
          return;
        }
        setNotice(`${path} is plain text again.`);
      },
    });
  }, [note, opened, encrypted, notebook]);

  const newFromTemplate = useCallback(
    (template: Template, starter?: string) => {
      // Beside the note that is open — unless that note is itself a template,
      // where a new meeting note would quietly become another template.
      const folder = isTemplatePath(`${currentFolder}/`) ? "" : currentFolder;

      setPrompt({
        title: `New note from “${template.name}”`,
        label: "Title",
        initialValue: "Untitled note",
        confirmLabel: "Create",
        body: folder
          ? `Made from ${starter ? template.name : template.path}, saved inside “${folder}”.`
          : `Made from ${starter ? template.name : template.path}, saved at the top of ${topLevelName}.`,
        onConfirm: async (value) => {
          const title = value || "Untitled note";
          const raw = starter ?? (await notebook.readDocument(template.path));
          if (raw === null) {
            notebook.reportError(`${template.path} could not be read, so no note was made.`);
            return;
          }

          const made = noteFromTemplate(raw, { title, now: new Date() });
          const created = await notebook.createNote(title, folder, made.content, made.frontmatter);
          if (!created) return;
          track("note_created", { source: "template" });
          setNotice(`Created ${created.path} from ${template.name}`);
        },
      });
    },
    [notebook, currentFolder, topLevelName],
  );

  /** Copies the open note into `templates/`, leaving the note itself alone. */
  const saveAsTemplate = useCallback(async () => {
    if (!note) return;
    const path = uniquePath(
      joinPath(templateFolder(), `${slugifyFilename(title || "template")}.md`),
      takenPaths,
    );
    // An empty body would write nothing at all, which is not a template.
    const written = await notebook.upsertNote(path, () =>
      note.content ? templateFromNote(note.content, title, new Date()) : "# {{title}}\n\n",
    );
    if (written === null) return;
    setNotice(`Saved ${path} — it is now under “New note from template” in ⌘K`);
  }, [note, title, takenPaths, notebook]);

  // ── Opening a note at a line ────────────────────────────────────────────

  /**
   * A place to open a note at, from an answer to a question.
   *
   * Split and Source view take a line to scroll to. Rich text has no lines —
   * the same note is a tree of blocks there — so the block holding that line's
   * words is found and scrolled to instead, once, when the note appears.
   */
  const [reveal, setReveal] = useState<{ path: string; line: number } | null>(null);
  const revealedRef = useRef<{ path: string; line: number } | null>(null);
  const revealContent = note && reveal && note.path === reveal.path ? note.content : null;
  useEffect(() => {
    if (!reveal || revealContent === null || mode !== "wysiwyg") return;
    if (revealedRef.current === reveal) return;
    const wanted = plainText(revealContent.split("\n")[reveal.line - 1] ?? "")
      .slice(0, 40)
      .trim();
    if (!wanted) return;
    const timer = window.setTimeout(() => {
      revealedRef.current = reveal;
      const blocks = document.querySelectorAll<HTMLElement>(
        ".ProseMirror p, .ProseMirror li, .ProseMirror blockquote, .ProseMirror h1, .ProseMirror h2, .ProseMirror h3",
      );
      [...blocks]
        .find((block) => block.textContent?.includes(wanted))
        ?.scrollIntoView({ block: "center", behavior: gently() });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [reveal, revealContent, mode]);

  // ── Worth revisiting ────────────────────────────────────────────────────

  /**
   * A few older notes worth reading again, for the document panel and the
   * "note worth revisiting" command. Worked out when the open note changes,
   * and again when the day does, so the list holds still while you work.
   */
  const [resurfaced, setResurfaced] = useState<Resurfaced[]>([]);
  const listAllNotes = notebook.allNotes;
  const openPath = note?.path ?? null;
  const resurfaceDay = dateStamp(new Date());
  useEffect(() => {
    if (!workspace) return;
    let live = true;
    void listAllNotes().then((entries) => {
      if (!live) return;
      setResurfaced(
        resurface(
          entries.map((entry) => {
            const created = entry.frontmatter.created as unknown;
            return {
              path: entry.path,
              title: deriveTitle(entry.content, entry.frontmatter.title, entry.path),
              content: entry.content,
              updatedAt: entry.updatedAt,
              created:
                created instanceof Date
                  ? created.toISOString()
                  : typeof created === "string"
                    ? created
                    : null,
            };
          }),
          { current: openPath, now: new Date() },
        ),
      );
    });
    return () => {
      live = false;
    };
  }, [listAllNotes, openPath, workspace, resurfaceDay]);

  // ── Canvases ────────────────────────────────────────────────────────────

  /** The `.canvas` board open over the editor, and the notes it can place. */
  const [canvasPath, setCanvasPath] = useState<string | null>(null);

  /**
   * Explain it back: the note's place taken by a page for writing what you
   * remember of it, then the comparison. Leaves with the note it was for.
   */
  const [explainingPath, setExplainingPath] = useState<string | null>(null);
  const explaining = note !== null && explainingPath === note.path;

  /**
   * Changes of mind: each note's text as it was when first opened this
   * session, compared with its text now. A reversal found between the two is
   * offered for a reason; recorded or dismissed, it is not offered again.
   */
  const [openedAs, setOpenedAs] = useState<ReadonlyMap<string, string>>(new Map());
  const [settledReversals, setSettledReversals] = useState<ReadonlySet<string>>(new Set());
  // Set while rendering, the way React stores what an earlier render saw:
  // the first text of each note, taken once.
  const [lastSeen, setLastSeen] = useState<{ path: string; content: string } | null>(null);
  if (note && (lastSeen?.path !== note.path || lastSeen.content !== note.content)) {
    setLastSeen({ path: note.path, content: note.content });
    // Typing marks a note dirty. Text that changed without that came from
    // GitHub, and somebody else's edit is not this reader's change of mind.
    const fromGitHub = lastSeen?.path === note.path && !note.dirty;
    if (fromGitHub || !openedAs.has(note.path)) {
      setOpenedAs(new Map(openedAs).set(note.path, note.content));
    }
  }
  // The note rather than its text, so the comparison below can tell whose text
  // it has. A deferred value is one render behind, and on the render after a
  // switch it is still the note being left: comparing that with the new one was
  // a diff of two unrelated files, over a second of it when either was long.
  const deferredNote = useDeferredValue(note);
  const openReversals = useMemo(() => {
    if (!note || sealed || deferredNote?.path !== note.path) return [];
    const baseline = openedAs.get(note.path);
    if (baseline === undefined || baseline === deferredNote.content) return [];
    return reversals(baseline, deferredNote.content).filter(
      (each) => !settledReversals.has(`${note.path}\n${each.before}\n${each.after}`),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [note?.path, deferredNote, sealed, settledReversals, openedAs]);
  const settleReversal = useCallback(
    (reversal: Reversal) => {
      if (!note) return;
      setSettledReversals(
        (current) => new Set([...current, `${note.path}\n${reversal.before}\n${reversal.after}`]),
      );
    },
    [note],
  );

  /**
   * A note shared with you opens by itself once your key is open in this tab —
   * the passphrase is for the key, not for each note.
   */
  const [sharedProblem, setSharedProblem] = useState<string | null>(null);
  useEffect(() => {
    if (!identity || !note || !sealed || opened || !isShared(note.content)) return;
    let live = true;
    encrypted.openFor(note.path, note.content, identity).then(
      () => live && setSharedProblem(null),
      (error: unknown) =>
        live &&
        setSharedProblem(error instanceof Error ? error.message : "It could not be opened."),
    );
    return () => {
      live = false;
    };
  }, [identity, note, sealed, opened, encrypted]);

  /** A plain note in a folder encrypted for people: offered encryption, not forced. */
  const folderRule = note && !sealed ? folderRuleFor(note.path, encryptedFolders) : null;

  /** Each note opened here is a visit, for the dashboard's "fading from memory". */
  const visitedPath = note?.path ?? null;
  useEffect(() => {
    if (!workspace || !visitedPath) return;
    recordVisit(`${workspace.id}::${visitedPath}`, dateStamp(new Date()));
  }, [workspace, visitedPath]);

  /**
   * `?then=explain` from the dashboard: open the note straight into Explain it
   * back, once, for the note the address named.
   */
  const explainOnOpen = useRef(
    searchParams.get("then") === "explain" ? searchParams.get("note") : null,
  );
  useEffect(() => {
    if (!note || explainOnOpen.current !== note.path) return;
    explainOnOpen.current = null;
    setExplainingPath(note.path);
  }, [note]);
  const [canvasNotes, setCanvasNotes] = useState<CanvasNoteChoice[]>([]);
  useEffect(() => {
    if (!canvasPath) return;
    let live = true;
    void listAllNotes().then((entries) => {
      if (!live) return;
      setCanvasNotes(
        entries
          .filter((entry) => isMarkdown(entry.path))
          .map((entry) => ({
            path: entry.path,
            title: deriveTitle(entry.content, entry.frontmatter.title, entry.path),
            excerpt: excerptOf(entry.content),
          }))
          .sort((a, b) => a.title.localeCompare(b.title)),
      );
    });
    return () => {
      live = false;
    };
  }, [canvasPath, listAllNotes]);

  // A box rather than a ref: the commands below are built while rendering, and
  // only open it when one is chosen.
  const [blockRunner] = useState<{ current: ((id: string) => void) | null }>(() => ({
    current: null,
  }));
  const [blocks, setBlocks] = useState<InsertAction[]>([]);
  const commands = useMemo<Command[]>(() => {
    const list: Command[] = [
      {
        id: "new-note",
        label: "New note",
        group: "Notes",
        hint: "⌘⌥N",
        keywords: "create add write",
        run: () => handleCreate(currentFolder),
      },
      {
        id: "today",
        label: "Open today's note",
        group: "Notes",
        hint: dailyNotePath(new Date()),
        keywords: "daily journal diary today log day date",
        run: () => void openToday(),
      },
      {
        id: "learned-this-month",
        label: "What I learned this month",
        group: "Notes",
        hint: monthlyPagePath(new Date()),
        keywords:
          "month monthly learned learning summary digest review progress flashcards decisions publish",
        run: () => void writeMonthlyPage(),
      },
      {
        id: "weekly-review",
        label: "Write this week's review",
        group: "Notes",
        hint: weeklyReviewPath(new Date()),
        keywords: "weekly review week summary retro retrospective reflection journal digest",
        run: () => void writeWeeklyReview(),
      },
      {
        id: "graph",
        label: "Show the graph of my notes",
        group: "View",
        hint: "Every note as a dot, every [[link]] as a line",
        keywords: "graph map network links connections web visualise mind",
        run: () => setDialog("graph"),
      },
      {
        id: "focus",
        label: focusMode ? "Leave focus mode" : "Enter focus mode",
        group: "View",
        hint: "⌘⇧F — just the note",
        keywords: "zen distraction free fullscreen hide writing",
        run: () => {
          setFocusMode((value) => !value);
          setLecture(false);
        },
      },
      {
        id: "lecture",
        label: lecture ? "Leave lecture view" : "Lecture view, in very large type",
        group: "View",
        hint: "Just the note, readable from the back of a room",
        keywords: "present projector big large type font teach class screen share zoom",
        run: () => {
          setLecture((value) => !value);
          setFocusMode(!lecture);
        },
      },
      {
        id: "simple-mode",
        label: simple ? "Show every tool again" : "Simple mode: only the everyday tools",
        group: "View",
        hint: "Leaves GitHub, code and study tools out of the menus. Searching still finds them",
        keywords: "simple easy basic beginner fewer less hide advanced clutter",
        run: () => setSimpleMode(!simple),
      },
      {
        id: "dashboard",
        label: "Go to dashboard",
        group: "Go to",
        hint: "⌘⇧D — every note, indexed and searchable",
        keywords: "home library overview repositories",
        run: () => router.push("/dashboard"),
      },
      {
        id: "profile",
        label: "Go to your profile",
        group: "Go to",
        run: () => router.push("/profile"),
      },
      { id: "docs", label: "Go to documentation", group: "Go to", run: () => router.push("/docs") },
      {
        id: "sync",
        label: "Push to GitHub now",
        group: "Sync",
        hint: "⌘S",
        keywords: "commit save upload",
        run: () => void notebook.syncNow(),
      },
      {
        id: "pull",
        label: "Check GitHub for changes now",
        group: "Sync",
        keywords: "pull refresh fetch update remote",
        run: () => void notebook.pullRemote(),
      },
      {
        id: "repair-images",
        label: "Find this note's missing images",
        group: "Notes",
        keywords: "broken image link repair fix missing picture",
        run: () => void repairImages({ announce: true }),
      },
      {
        id: "connect",
        label: "Connect a repository",
        group: "Sync",
        keywords: "github repo add workspace",
        run: () => setDialog("connect"),
      },
      {
        id: "theme",
        label: `Switch to ${theme === "dark" ? "light" : "dark"} theme`,
        group: "View",
        keywords: "dark light appearance",
        run: toggleTheme,
      },
      {
        id: "sidebar",
        label: sidebarCollapsed ? "Show the sidebar" : "Hide the sidebar",
        group: "View",
        hint: "⌘\\",
        run: () => setSidebarCollapsed((value) => !value),
      },
      {
        id: "panel",
        label: panelCollapsed ? "Show the document panel" : "Hide the document panel",
        group: "View",
        run: () => setPanelCollapsed((value) => !value),
      },
      {
        id: "assistant",
        label: assistantOpen ? "Hide the assistant" : "Ask the assistant",
        group: "View",
        hint: "⌥⌘A",
        keywords: "ai chat claude gpt gemini llm model ask copilot ollama",
        run: () => toggleSide("assistant"),
      },
      {
        id: "conversation",
        label: chatOpen ? "Hide the conversation" : "Talk about this note",
        group: "View",
        keywords:
          "chat conversation discussion discussions comment comments message reply collaborators team github",
        run: () => toggleSide("chat"),
      },
      {
        id: "help",
        label: "Help and shortcuts",
        group: "View",
        hint: "⌘⇧?",
        run: () => setDialog("help"),
      },
      {
        id: "shortcuts",
        label: "Choose your own shortcuts…",
        group: "View",
        keywords: "keyboard keys hotkeys rebind custom binding key combination",
        run: () => setDialog("shortcuts"),
      },
      {
        id: "walkthrough",
        label: "Take the tour",
        group: "View",
        keywords: "walkthrough guide intro onboarding getting started new",
        run: startTour,
      },
    ];

    // Actions that need a note to act on are absent rather than disabled: a
    // palette row you can select but that does nothing is worse than no row.
    if (note) {
      list.splice(
        1,
        0,
        ...MODES.map((option) => ({
          id: `mode-${option.value}`,
          label: `View as ${option.label.toLowerCase()}`,
          group: "View",
          hint: option.hint,
          keywords: "mode editor markdown preview",
          run: () => notebook.setViewMode(option.value),
        })),
        {
          id: "export",
          label: "Export this note",
          group: "Notes",
          hint: "⌘⇧E",
          keywords: "pdf html word markdown download",
          run: () => setDialog("export"),
        },
        {
          id: "lock",
          label: noteLocked ? "Unlock this note" : "Lock this note against editing",
          group: "Notes",
          hint: "⌘⇧L",
          keywords: "lock unlock read only readonly protect freeze",
          run: () => notebook.toggleLocked(note.path),
        },
        {
          id: "rename",
          label: "Rename this note",
          group: "Notes",
          run: () => handleRename(note.path),
        },
        {
          id: "move",
          label: "Move this note to a folder…",
          group: "Notes",
          keywords: "folder organise organize relocate",
          run: () => handleMoveTo(note.path, "file"),
        },
        {
          id: "delete",
          label: "Delete this note",
          group: "Notes",
          run: () => handleDelete(note.path),
        },
      );

      // Capturing needs a signed-in session for the server to fetch with, not
      // a connected repository: the citation is written into the note, and a
      // local notebook is as entitled to a source that outlives its page.
      if (user) {
        list.push({
          id: "capture",
          label: "Capture a web page as a source…",
          group: "Notes",
          hint: "Records the address, when you read it, and an archived copy",
          keywords:
            "capture clip source citation cite provenance archive wayback snapshot reference url link web page bookmark",
          run: () => setDialog("capture"),
        });

        list.push({
          id: "save-file-as",
          label: "Save this note to a file…",
          group: "Notes",
          hint: "⇧⌘S",
          keywords: "export disk download local filesystem save as",
          run: () =>
            void localFiles.saveFileAs(
              note.path,
              `${slugifyFilename(title || "note")}.md`,
              serializeDocument(note.content, note.frontmatter),
            ),
        });
      }

      if (workspace && !workspace.isLocal && user) {
        list.push({
          id: "lounge",
          label: "Open the Lounge",
          group: "View",
          hint: "Every conversation in this notebook",
          keywords:
            "chat channels discussions discussion team threads questions answers collaborators github conversation",
          run: () => setDialog("lounge"),
        });
      }

      if (workspace && !workspace.isLocal) {
        list.push({
          id: "publish",
          label: "Publish this note as a page…",
          group: "Notes",
          hint: "A public link, served from your repo",
          keywords: "share public url link github pages website publish",
          run: () => setDialog("publish"),
        });

        list.push({
          id: "history",
          label: "Show this note's history",
          group: "Notes",
          hint: "Every save is a commit",
          keywords: "git commits versions diff revisions",
          run: () => setDialog("history"),
        });

        list.push({
          id: "replay",
          label: "Replay how this note was written",
          group: "Notes",
          hint: "Scrub through every revision and watch it grow",
          keywords:
            "replay time travel timeline scrubber watch animate playback evolution growth shape history revisions",
          run: () => setDialog("replay"),
        });

        list.push({
          id: "blame",
          label: "See when each paragraph was written",
          group: "Notes",
          hint: "Dates in the margin, and what else you changed that day",
          keywords:
            "blame who wrote when written provenance attribution authorship age stale old paragraph line origin annotate",
          run: () => setDialog("blame"),
        });

        list.push({
          id: "link-file",
          label: "Link a file from this repository…",
          group: "Notes",
          hint: "Pick a file; the revision you read it at is pinned for you",
          keywords:
            "link file repo repository script code pin revision reference document describes attach",
          run: () => setDialog("link-file"),
        });

        list.push({
          id: "review",
          label: "Review this note as a pull request",
          group: "Notes",
          hint: "Read the comments on this branch, reply, and merge",
          keywords:
            "review pull request pr comments feedback merge approve changes requested critique reviewer discussion conversation",
          run: () => setDialog("review"),
        });
      }
    }

    // Offered in every browser. Where a file cannot be written back to, it
    // still opens — it saves to the notebook instead of to disk.
    list.push({
      id: "open-file",
      label: "Open a Markdown file from this computer…",
      group: "Notes",
      hint: localFiles.supported ? "Edits the file itself" : "Opens it as a note",
      keywords: "import disk local filesystem md markdown txt text open with",
      run: () => void localFiles.openFile(),
    });

    list.push({
      id: "open-pdf",
      label: "Open a PDF…",
      group: "Notes",
      hint: "Reads it beside your note, and quotes from it",
      keywords:
        "pdf paper document read reader cite citation quote source reference article book scan acrobat",
      run: () => void localFiles.openPdf(),
    });

    if (note && workspace && !workspace.isLocal) {
      list.push({
        id: "borrow",
        label: "Borrow a note from another notebook",
        group: "Notes",
        hint: "Link into somebody else's, pinned to the version you read",
        keywords:
          "borrow link somebody else other notebook repository shared reuse reference pin theirs copy",
        run: () => setDialog("borrow"),
      });
    }

    if (note && workspace && !workspace.isLocal && !experiment) {
      list.push({
        id: "try-rewrite",
        label: "Try a rewrite of this note",
        group: "Notes",
        hint: "Work on a copy. Keep it or throw it away; the original is never at risk",
        keywords:
          "try rewrite experiment branch draft copy alternative version safe discard revert what if",
        run: () => void startExperiment(),
      });
    }

    if (workspace && !workspace.isLocal && experiment) {
      list.push({
        id: "compare-experiment",
        label: "Compare this rewrite with the original",
        group: "Notes",
        hint: "Both versions side by side, before you keep it or throw it away",
        keywords:
          "compare rewrite experiment original side by side diff difference before after against changed what changed",
        run: () => setDialog("experiment-compare"),
      });
    }

    if (workspace && !workspace.isLocal) {
      list.push({
        id: "suggestions",
        label: "See what other people have suggested",
        group: "Notes",
        hint: "Corrections readers have sent back from your published pages",
        keywords:
          "suggestion suggestions pull request pr incoming reader correction fix accept merge contribute proposed change",
        run: () => setDialog("suggestions"),
      });
    }

    if (workspace && !workspace.isLocal) {
      list.push({
        id: "time-machine",
        label: "Show me my notebook as it was on…",
        group: "View",
        hint: "Every note as it stood on a day you choose, read-only",
        keywords:
          "time travel machine history date day past was previous version snapshot notebook whole rewind back then",
        run: () => setDialog("time-machine"),
      });
      list.push({
        id: "notebook-replay",
        label: "Replay how my notebook grew",
        group: "View",
        hint: "Notes appearing and growing, step by step through the history",
        keywords:
          "replay timeline whole notebook history grow growth animation watch evolve past months year",
        run: () => setDialog("notebook-replay"),
      });
      list.push({
        id: "deleted",
        label: "Bring back a deleted note",
        group: "Notes",
        hint: "Notes that are gone now, read from the history and restored where they were",
        keywords: "restore undelete recover deleted removed trash bin lost undo",
        run: () => setDialog("deleted"),
      });
    }

    if (workspace) {
      list.push({
        id: "recently-deleted",
        label: "Recently deleted",
        group: "Notes",
        hint: "Notes deleted on this device in the last 30 days, and a way to bring them back",
        keywords: "restore undelete recover deleted removed trash bin lost undo",
        run: () => setDialog("recently-deleted"),
      });
      list.push({
        id: "storage",
        label: "Storage and backup",
        group: "Notes",
        hint: "Save a copy of every note, see the space used and the largest notes",
        keywords: "backup back up zip copy space quota size largest biggest full disk safe keep",
        run: () => setDialog("storage"),
      });
      list.push({
        id: "private-mode",
        label: hushed ? "Turn private mode off" : "Turn private mode on",
        group: "Notes",
        hint: "No AI, no counting, no pictures from other sites, and unlocked notes lock sooner",
        keywords: "privacy sensitive source protection confidential secret offline ai analytics",
        run: () => {
          setPrivateMode(!hushed);
          setNotice(
            hushed
              ? "Private mode is off."
              : "Private mode is on: nothing goes to an AI service, to analytics or to other sites’ pictures. Notes kept on GitHub are still saved there.",
          );
        },
      });
      if (note && !sealed && !noteLocked) {
        list.push(
          {
            id: "split-note",
            label: "Split this note by its headings",
            group: "Notes",
            hint: "Each section becomes a note of its own, linked from here",
            keywords: "split break long note sections chapters divide parts",
            run: async () => {
              const split = splitNote(note.content, note.path, takenPaths);
              if (!split) {
                setNotice("This note needs at least two sections with headings to be split.");
                return;
              }
              const made = await notebook.importDocuments(
                split.parts.map((part) => ({ path: part.path, raw: part.content })),
                [],
              );
              // The words leave this note only once every section is safe elsewhere.
              if (made.failed.length > 0) {
                setNotice("Some sections could not be saved, so this note was left as it was.");
                return;
              }
              await keepVersion(note.workspaceId, note.path, note.content);
              await replaceText(note.path, split.content);
              setNotice(
                `Split into ${split.parts.length} notes. The whole note is under Earlier versions.`,
              );
            },
          },
          {
            id: "read-link",
            label: "Copy a link anyone can read…",
            group: "Notes",
            hint: "No account needed; the note is inside the link",
            keywords: "share send read only review link without github guest view",
            run: () => setDialog("read-link"),
          },
          {
            id: "hide-parts",
            label: "Hide parts of a picture as flashcards…",
            group: "Notes",
            keywords: "image occlusion labels cover diagram anatomy map cards study",
            run: () => setDialog("hide-parts"),
          },
          {
            id: "bibliography",
            label: "Add references from BibTeX or a DOI…",
            group: "Notes",
            hint: "Turns [@key] into numbered notes, with the references at the end",
            keywords:
              "bibliography bibtex citation cite zotero mendeley endnote references sources",
            run: () => setDialog("bibliography"),
          },
          {
            id: "untick-all",
            label: "Start this list again",
            group: "Notes",
            hint: "Untick every box in this note",
            keywords: "shopping list packing reset untick uncheck all boxes reuse again",
            run: () => {
              const made = untickAll(note.content);
              if (made.count > 0) void replaceText(note.path, made.content);
              setNotice(made.count > 0 ? `Unticked ${made.count}.` : "Nothing is ticked here.");
            },
          },
          {
            id: "drop-ticked",
            label: "Remove what is ticked",
            group: "Notes",
            hint: "Takes every ticked box out of this note",
            keywords: "shopping list clear done completed finished ticked checked remove delete",
            run: () => {
              const made = dropTicked(note.content);
              if (made.count > 0) {
                void keepVersion(note.workspaceId, note.path, note.content);
                void replaceText(note.path, made.content);
              }
              setNotice(
                made.count > 0
                  ? `Removed ${made.count}. The list as it was is under Earlier versions.`
                  : "Nothing is ticked here.",
              );
            },
          },
        );
      }
      if (note && !sealed) {
        list.push({
          id: "versions",
          label: "Earlier versions of this note",
          group: "Notes",
          hint: "How it read before, kept in this browser, and a way back",
          keywords: "history undo restore previous version revert changes diff recover",
          run: () => setDialog("versions"),
        });
      }
      list.push({
        id: "freshness",
        label: "Check which of my notes have gone stale",
        group: "Notes",
        hint: "Links pointing at nothing, and claims nobody has looked at in years",
        keywords:
          "stale fresh freshness rot decay old outdated broken link missing file check audit sweep review",
        run: () => setDialog("freshness"),
      });
      list.push({
        id: "canvas-new",
        label: "New canvas file",
        group: "Notes",
        hint: "A .canvas file of its own — type /canvas to draw a board inside a note",
        keywords: "canvas board whiteboard mind map spatial cards obsidian brainstorm",
        run: async () => {
          const path = newCanvasPath(takenPaths, new Date());
          const written = await notebook.writeFile(path, serializeCanvas(emptyCanvas()));
          if (!written) {
            setNotice("The canvas could not be created.");
            return;
          }
          setCanvasPath(path);
        },
      });
      for (const path of takenPaths.filter(isCanvasPath)) {
        list.push({
          id: `canvas:${path}`,
          label: `Open canvas: ${canvasTitle(path)}`,
          group: "Notes",
          hint: path,
          keywords: "canvas board",
          run: () => setCanvasPath(path),
        });
      }
      list.push({
        id: "ask",
        label: "Ask your notebook",
        group: "Notes",
        hint: "Answers quoted from your own notes, with where each came from",
        keywords: "ask question answer search recall what when who find",
        run: () => setDialog("ask"),
      });
      list.push({
        id: "meeting-new",
        label: "Start meeting notes",
        group: "Notes",
        hint: "A dated note in meetings/ with Agenda and Notes",
        keywords: "meeting minutes agenda attendees standup call",
        run: async () => {
          const made = meetingNote("Meeting", new Date());
          const created = await notebook.createNote(made.title, MEETING_FOLDER, made.content);
          if (!created) return;
          track("note_created", { source: "meeting" });
          setNotice(`Started ${created.path} — rename it to what the meeting is about.`);
        },
      });
      if (note && !sealed && note.path.split("/").includes(MEETING_FOLDER)) {
        list.push({
          id: "meeting-next",
          label: "Start the next meeting",
          group: "Notes",
          hint: "The same name, today's date, and the to-dos still open from this one",
          keywords: "meeting follow up next carry over unfinished actions recurring weekly standup",
          run: async () => {
            const next = nextMeeting(
              {
                title: deriveTitle(note.content, note.frontmatter.title, note.path),
                path: note.path,
                content: note.content,
              },
              new Date(),
            );
            const folder = note.path.split("/").slice(0, -1).join("/");
            const created = await notebook.createNote(next.title, folder, next.content);
            if (!created) return;
            track("note_created", { source: "meeting" });
            if (next.carried > 0)
              await notebook.rewriteNote(note.path, () => next.leave(created.path));
            setNotice(
              next.carried > 0
                ? `Started ${created.path} with ${next.carried} open to-do${next.carried === 1 ? "" : "s"} from last time`
                : `Started ${created.path}`,
            );
          },
        });
      }
      if (note && !sealed) {
        list.push({
          id: "meeting-summary",
          label: "Pull out decisions and to-dos",
          group: "Notes",
          hint: "Decisions, action items and open questions, gathered at the end of this note",
          keywords: "meeting summary decisions actions action items minutes transcript extract",
          run: () => {
            if (noteLocked) {
              setNotice("This note is locked. Unlock it to add a summary.");
              return;
            }
            const items = extractMeeting(note.content);
            const found = items.decisions.length + items.actions.length + items.questions.length;
            if (found === 0) {
              setNotice(
                "No decisions, action items or questions found. Write lines like “Decision: …”, “Action: …”, “Question: …” or “@Sam will send it”.",
              );
              return;
            }
            void notebook.saveNote(withMeetingSummary(note.content, items));
            setNotice(
              `Gathered ${items.decisions.length} decision${items.decisions.length === 1 ? "" : "s"}, ${items.actions.length} action item${items.actions.length === 1 ? "" : "s"} and ${items.questions.length} open question${items.questions.length === 1 ? "" : "s"} at the end of the note.`,
            );
          },
        });
      }
      if (note && !(sealed && !opened)) {
        list.push({
          id: "ocr",
          label: "Text from a picture",
          group: "Notes",
          hint: "A screenshot, slide or photo, read on this device and added to the note as text",
          keywords:
            "ocr text picture image screenshot photo scan slide whiteboard recognise read extract copy",
          run: () => setDialog("ocr"),
        });
      }
      list.push({
        id: "following",
        label: "Notebooks I follow",
        group: "Notes",
        hint: "What the people whose notes you read have written lately — and a passage of theirs in your note in one click",
        keywords:
          "follow following feed subscribe friends people others notebooks public repositories updates new borrow quote",
        run: () => setDialog("following"),
      });
      list.push({
        id: "book-quote",
        label: "Quote from a book (photo)",
        group: "Notes",
        hint: "Photograph a page, tap the lines to keep; they come back in spaced reading",
        keywords:
          "book quote photo camera page highlight reading kindle paper passage ocr scan capture",
        run: () => setDialog("book-quote"),
      });
      list.push({
        id: "exam",
        label: "Take an exam on my notes",
        group: "Notes",
        hint: "A timed mock exam from a folder's cards, definitions and sections, marked, with what to reread",
        keywords:
          "exam test quiz mock practice paper revise revision study timed marks score grade weak spots",
        run: () => setDialog("exam"),
      });
      list.push({
        id: "glossary",
        label: "Glossary",
        group: "Notes",
        hint: "Every term your notes define, A to Z, with where each is defined",
        keywords: "glossary definitions terms vocabulary jargon define meaning dictionary",
        run: () => setDialog("glossary"),
      });
      list.push({
        id: "glossary-underlines",
        label: glossaryOn ? "Stop underlining glossary terms" : "Underline glossary terms",
        group: "Notes",
        hint: "Terms your notes define, underlined everywhere with the definition on hover",
        keywords: "glossary definitions terms underline hover tooltip define",
        run: toggleGlossary,
      });
      list.push({
        id: "contradictions",
        label: "Find contradictions in my notes",
        group: "Notes",
        hint: "Sentences that say nearly the same thing but differ on a figure, a 'not', or an opposite word",
        keywords:
          "contradiction contradict conflict disagree inconsistent mismatch wrong date number fact check",
        run: () => setDialog("contradictions"),
      });
      list.push({
        id: "tasks",
        label: "Show every open to-do",
        group: "Notes",
        hint: "Every unticked box in the notebook, overdue first",
        keywords: "tasks todo to-do checklist checkbox due overdue agenda action items",
        run: () => setDialog("tasks"),
      });
      list.push({
        id: "calendar",
        label: "Calendar",
        group: "Notes",
        hint: "To-dos and notes with a date, a month at a time",
        keywords: "calendar month schedule timeline agenda dates due ics google outlook",
        run: () => setDialog("calendar"),
      });
      list.push({
        id: "decisions",
        label: "Show every decision",
        group: "Notes",
        hint: "What the notes say was decided, and what is still open",
        keywords: "decisions decided chosen log register choices",
        run: () => setDialog("decisions"),
      });
      list.push({
        id: "resurface",
        label: "Open a note worth revisiting",
        group: "Notes",
        hint: resurfaced[0]
          ? `${resurfaced[0].title} — ${resurfaced[0].reason}`
          : "Older notes come back here once they have gone a month untouched",
        keywords: "resurface revisit old forgotten random memory on this day",
        run: () => {
          if (resurfaced[0]) notebook.openNote(resurfaced[0].path);
          else
            setNotice("Nothing to bring back yet — a note shows up here after a month untouched.");
        },
      });
      list.push({
        id: "spelling",
        label: spellingOn ? "Turn spelling suggestions off" : "Turn spelling suggestions on",
        group: "Notes",
        hint: "Underline misspelt words and suggest corrections as you type",
        keywords: "spelling spell check checker autocorrect correct typo grammar dictionary words",
        run: toggleSpelling,
      });
      if (note && !(sealed && !opened)) {
        list.push({
          id: "map-argument",
          label: "Map the argument",
          group: "Notes",
          hint: "Adds a map of this note's claim, reasons, evidence and objections at its end",
          keywords: "argument essay claim reasons evidence objections thesis debate logic map",
          run: () => {
            if (noteLocked) {
              setNotice("This note is locked. Unlock it to add a map.");
              return;
            }
            const body = opened ? opened.body : note.content;
            const map = mapArgument(body, title);
            const next = `${body.trimEnd()}\n\n${map.markdown}`;
            void (opened ? encrypted.save(note.path, next) : notebook.saveNote(next));
            setNotice(`${map.notice} The map is at the end of the note.`);
          },
        });
        list.push({
          id: "claims",
          label: claimsOn.has(note.path)
            ? "Stop checking claims in this note"
            : "Check claims in this note",
          group: "Notes",
          hint: "Underline sentences that nothing in your notes or saved sources backs",
          keywords:
            "claim check fact source cite citation evidence support verify unsupported proof",
          run: () => {
            setNotice(
              claimsOn.has(note.path)
                ? "Claims are no longer checked in this note."
                : "Checking claims: sentences that no other note or saved source backs get a dotted underline in Rich view.",
            );
            toggleClaims(note.path);
          },
        });
        list.push({
          id: "explain-back",
          label: "Explain it back",
          group: "Notes",
          hint: "Hide this note, write what you remember, and see exactly what you forgot",
          keywords: "explain recall remember feynman test memory study learn compare forgot hide",
          run: () => setExplainingPath(note.path),
        });
      }
      list.push({
        id: "flashcards",
        label: "Flashcards",
        group: "Notes",
        hint: "Study what is due, add cards, or make them from this note",
        keywords: "flashcards cards spaced repetition review study learn quiz anki memorise",
        run: () => openFlashcards(),
      });
      if (note && !sealed) {
        list.push({
          id: "lineage",
          label: "This note's family",
          group: "Notes",
          hint: "The notes it shares passages with — copied in or out — and its links",
          keywords: "lineage family ancestry copied split merged quoted related origin passages",
          run: () => setDialog("lineage"),
        });
      }
      if (workspace && !workspace.isLocal) {
        list.push({
          id: "if-i-stop-writing",
          label: "If I stop writing…",
          group: "Notes",
          hint: "A GitHub Action that publishes a folder or tells someone when the notebook goes quiet",
          keywords:
            "dead mans switch legacy inactive quiet publish trusted person will github action",
          run: () => setDialog("switch"),
        });
      }
      list.push({
        id: "ai-receipts",
        label: "See what left this device",
        group: "Notes",
        hint: "Every note and question sent to an AI model, and where else anything goes",
        keywords: "ai receipts privacy log audit sent model assistant claude openai gemini data",
        run: () => setDialog("receipts"),
      });
      if (note && !sealed && workspace && !workspace.isLocal) {
        list.push({
          id: "then-and-now",
          label: "This note, then and now",
          group: "Notes",
          hint: "The note as it was a month, six months or a year ago, beside today's",
          keywords: "year ago then now history compare past anniversary growth changed evolve",
          run: () => setDialog("then-and-now"),
        });
      }
      if (note && !sealed && links.ready) {
        list.push({
          id: "map-of-contents",
          label: "Write this note's map of contents",
          group: "Notes",
          hint: "The notes linked with this one and sharing its tags, as a list of links",
          keywords: "moc map of contents index hub links backlinks tags related toc outline",
          run: () => void writeMapOfContents(),
        });
      }
      if (note && !sealed) {
        list.push({
          id: "present",
          label: "Present this note",
          group: "Notes",
          hint: "Full screen, a slide per section — or per --- if the note has them",
          keywords: "present presentation slides slideshow deck talk fullscreen projector marp",
          run: () => setPresenting(true),
        });
      }
      list.push({
        id: "flashcards-study",
        label: "Study flashcards now",
        group: "Notes",
        hint: "Straight to the first card that is due (⌘⇧Y)",
        keywords: "study review due cards flashcards now quiz revise practise",
        run: () => openFlashcards("all"),
      });
      if (note && noteCardCount > 0) {
        list.push({
          id: "flashcards-note",
          label: "Study this note's cards",
          group: "Notes",
          hint: `The ${noteCardCount === 1 ? "card" : `${noteCardCount} cards`} in this note, one at a time`,
          keywords: "study practise quiz this note deck cards flashcards",
          run: () => openFlashcards(note.path),
        });
      }
      list.push(
        {
          id: "tools",
          label: "Show all tools",
          group: "Go to",
          keywords: "menu features everything commands",
          run: () => setDialog("tools"),
        },
        {
          id: "extension-docs",
          label: "Install the browser extension",
          group: "Go to",
          keywords: "chrome edge save web clipper",
          run: () => router.push("/docs/browser-extension"),
        },
        {
          id: "mcp-docs",
          label: "Connect an AI assistant (MCP)",
          group: "Go to",
          keywords: "claude cursor vscode mcp model context protocol ai connect",
          run: () => setDialog("connect-assistant"),
        },
      );
      list.push({
        id: "import",
        label: "Import Markdown files",
        group: "Notes",
        hint: ".md files or a folder from this computer — or an Obsidian vault or Notion export",
        keywords:
          "import upload md markdown files laptop computer folder obsidian notion vault export migrate move bring notes",
        run: () => setDialog("import"),
      });
      list.push({
        id: "mind",
        label: "Show everything I saved",
        group: "Notes",
        hint: "Pages, quotes, links and pictures from the inbox, newest first",
        keywords: "saved inbox mind clips bookmarks read later collection grid gallery pinterest",
        run: () => setDialog("mind"),
      });
      if (note && !sealed) {
        list.push({
          id: "voice",
          label: "Record a voice note",
          group: "Notes",
          hint: "Saved beside this note and played from it",
          keywords: "voice audio record recording microphone memo dictate speak transcript",
          run: () => setDialog("voice"),
        });
      }
      if (note && !sealed) {
        list.push({
          id: "encrypt",
          label: "Encrypt this note…",
          group: "Notes",
          hint: "Only its passphrase can read it — here, on GitHub, anywhere",
          keywords: "encrypt password passphrase private secret secure lock hide confidential",
          run: () => setDialog("encrypt"),
        });
      }
      if (note && (!sealed || opened) && workspace && !workspace.isLocal) {
        list.push({
          id: "encrypt-for-people",
          label: "Encrypt for people…",
          group: "Notes",
          hint: "Readable by the people you choose, each with their own key — this note or its whole folder",
          keywords: "encrypt share people team key public private recipients folder secure",
          run: () => setDialog("encrypt-for-people"),
        });
      }
      if (note && sealed && opened) {
        list.push(
          {
            id: "lock-encrypted",
            label: "Lock this encrypted note",
            group: "Notes",
            hint: "Forget its passphrase in this tab",
            keywords: "encrypt lock close hide passphrase forget",
            run: () => void encrypted.lock(note.path),
          },
          ...(isShared(note.content)
            ? []
            : [
                {
                  id: "change-passphrase",
                  label: "Change passphrase…",
                  group: "Notes",
                  hint: "Seals this note again without ever saving it unsealed",
                  keywords: "encrypt passphrase password change new replace",
                  run: () => setDialog("change-passphrase"),
                },
              ]),
          {
            id: "decrypt",
            label: "Remove encryption from this note",
            group: "Notes",
            hint: "Writes it back as plain text",
            keywords: "decrypt unencrypt remove encryption plain text",
            run: () => removeEncryption(),
          },
        );
      }
      list.push({
        id: "erase-local",
        label: "Erase everything on this device…",
        group: "Notes",
        hint: "Notes, pictures, settings and history kept in this browser",
        keywords: "erase delete clear wipe local data storage browser privacy reset all",
        run: () => {
          const waiting = notebook.sync.pendingCount;
          setPrompt({
            title: "Erase everything on this device?",
            label: "",
            destructive: true,
            confirmLabel: "Erase everything",
            body: [
              "This removes every note, picture, setting and study record ForkLeaf keeps in this browser.",
              "Notes that live only on this device are gone for good. Notes already on GitHub stay there.",
              waiting > 0 && !workspace?.isLocal
                ? `${waiting} ${waiting === 1 ? "change has" : "changes have"} not reached GitHub yet and would be lost.`
                : "",
            ]
              .filter(Boolean)
              .join(" "),
            onConfirm: () => eraseLocalData(),
          });
        },
      });
      list.push({
        id: "bookmarklet",
        label: "Copy the Save to ForkLeaf bookmarklet",
        group: "Notes",
        hint: "Make a bookmark with it as the address — it saves the page, or the text you selected",
        keywords: "save bookmarklet clip clipper web inbox capture bookmark browser read later",
        run: async () => {
          await copyBookmarklet();
        },
      });
      list.push(
        {
          id: "board",
          label: "Show this folder as a board",
          group: "View",
          hint: "Cards in columns by status — drag one and its note's status changes",
          keywords: "kanban board columns cards status drag trello project",
          run: () => {
            setFolderView("board");
            setDialog("folder-views");
          },
        },
        {
          id: "table",
          label: "Show this folder as a table",
          group: "View",
          hint: "Every note's properties as columns — sort, filter, edit in place",
          keywords: "table database properties spreadsheet columns sort filter frontmatter notion",
          run: () => {
            setFolderView("table");
            setDialog("folder-views");
          },
        },
      );
      for (const template of templates) {
        list.push({
          id: `template-${template.path}`,
          label: `New note from template: ${template.name}`,
          group: "Templates",
          hint: template.path,
          keywords: "template create new note skeleton",
          run: () => newFromTemplate(template),
        });
      }
      for (const starter of startersFor(templates.map((template) => template.path))) {
        list.push({
          id: `template-starter-${starter.name}`,
          label: `New note from template: ${starter.name}`,
          group: "Templates",
          hint: starter.hint,
          keywords: "template starter create new note skeleton",
          run: () => newFromTemplate({ path: "", name: starter.name }, starter.content),
        });
      }
      if (note && !isTemplatePath(note.path)) {
        list.push({
          id: "save-template",
          label: "Save this note as a template",
          group: "Templates",
          hint: `A copy in ${templateFolder()}/ — {{title}} and {{date}} are filled in on use`,
          keywords: "template reuse skeleton copy",
          run: () => void saveAsTemplate(),
        });
      }
    }

    if (workspace && !workspace.isLocal) {
      list.push({
        id: "citations",
        label: "Check my citations against their documents",
        group: "Notes",
        hint: "Finds quotations that have moved, and ones that are no longer there",
        keywords:
          "citation citations quote quotation check verify audit broken stale page pdf paper source reference sweep",
        run: () => setDialog("citations"),
      });
    }

    if (readerPath && workspace && !workspace.isLocal && reader.pages.length > 0) {
      list.push({
        id: "keep-document-text",
        label: reader.textSupplied
          ? "Rewrite this document's text file"
          : "Keep this document's text beside it",
        group: "Notes",
        hint: "So no other device has to read the whole document again",
        keywords:
          "text ocr scan recognise extract keep save beside sidecar words searchable index share devices",
        run: () => void keepDocumentText(),
      });
    }

    if (readerPath && workspace && !workspace.isLocal) {
      list.push({
        id: "document-versions",
        label: "See what changed in this document",
        group: "View",
        hint: "Compares it with an earlier version, and says whether a page you quoted moved",
        keywords:
          "version versions changed diff compare document pdf revision earlier older history updated paper",
        run: () => setDialog("document-versions"),
      });
    }

    if (reader.status !== "idle") {
      list.push({
        id: "pdf-follow",
        label: following
          ? "Stop the document following the note"
          : "Let the document follow the note",
        group: "View",
        hint: following
          ? "The paper and the note stop moving with each other"
          : "Write about page 12 and the paper turns to page 12, and back again",
        keywords: "follow sync scroll page together beside link caret cursor track document paper",
        run: () => writeFollow(!following),
      });
    }

    // All three placements, always, with the current one marked — rather than
    // one command whose label is the *other* state. A toggle reads as an
    // instruction ("open PDFs in their own tab") that gives no hint about
    // where they open now, which is the question somebody opening the palette
    // to change it is actually asking.
    for (const placement of PLACEMENTS) {
      const current = placement.value === pdfPlacement;
      list.push({
        id: `pdf-where-${placement.value}`,
        label: current ? `${placement.label} · current` : placement.label,
        group: "View",
        hint: placement.hint,
        keywords:
          "pdf tab window pane beside split side preference where open reader layout placement",
        run: () => writePdfPlacement(placement.value),
      });
    }

    if (reader.status !== "idle") {
      list.push({
        id: "close-pdf",
        label: "Close the PDF",
        group: "View",
        keywords: "pdf close reader hide document",
        run: () => reader.close(),
      });

      if (canSavePdf) {
        list.push({
          id: "save-pdf",
          label: "Save this PDF into my notebook",
          group: "Notes",
          hint: "Commits it beside your note, so citations become real links",
          keywords: "pdf save keep commit notebook repository store add paper document",
          run: () => void savePdfToNotebook(),
        });
      }
    }

    list.push({
      id: "settings",
      label: "Settings",
      group: "Go to",
      hint: "Text size, theme, spelling, folders, study and privacy",
      keywords:
        "preferences options text size font bigger zoom theme dark accent colour analytics privacy pictures templates daily folder scheduler",
      run: () => setDialog("settings"),
    });

    if (note && !noteLocked && (!sealed || opened)) {
      for (const action of blocks) {
        list.push({
          id: `insert-${action.id}`,
          label: `Insert: ${action.label}`,
          group: "Insert",
          hint: action.hint,
          keywords: `insert block add ${action.id}`,
          searchOnly: true,
          // Once the palette has closed and the note has the caret again.
          run: () => {
            setTimeout(() => blockRunner.current?.(action.id), 0);
          },
        });
      }
    }

    const all = finishCommands(list, () => {
      if (user) setDialog("connect");
      else signIn();
    });
    return simple ? simpler(all) : all;
  }, [
    lecture,
    simple,
    blockRunner,
    copyBookmarklet,
    handleMoveTo,
    hushed,
    replaceText,
    blocks,
    signIn,
    startTour,
    claimsOn,
    toggleClaims,
    spellingOn,
    toggleSpelling,
    glossaryOn,
    toggleGlossary,
    takenPaths,
    resurfaced,
    note,
    title,
    workspace,
    // Signing in adds the capture command; without this the list would keep
    // its signed-out shape until something else happened to invalidate it.
    user,
    // The lock command's label is the state, so it has to be rebuilt when the
    // state changes or the palette offers to lock a note that already is.
    noteLocked,
    theme,
    sidebarCollapsed,
    panelCollapsed,
    assistantOpen,
    chatOpen,
    toggleSide,
    notebook,
    router,
    toggleTheme,
    handleCreate,
    currentFolder,
    handleRename,
    handleDelete,
    repairImages,
    localFiles,
    reader,
    pdfPlacement,
    readerPath,
    keepDocumentText,
    following,
    experiment,
    startExperiment,
    canSavePdf,
    savePdfToNotebook,
    focusMode,
    openToday,
    templates,
    newFromTemplate,
    saveAsTemplate,
    writeWeeklyReview,
    writeMonthlyPage,
    sealed,
    opened,
    encrypted,
    removeEncryption,
    openFlashcards,
    noteCardCount,
    links.ready,
    writeMapOfContents,
  ]);

  /**
   * Shortcuts people chose themselves, ahead of anything built in.
   *
   * Listening once, and before the handlers below: the first to listen is the
   * first to hear, and a chosen key must not also do what it did before.
   */
  const [shortcuts, setShortcuts] = useState<Shortcut[]>([]);
  // After the first paint: the server has no storage to read them from.
  useEffect(() => {
    const frame = requestAnimationFrame(() => setShortcuts(readShortcuts()));
    return () => cancelAnimationFrame(frame);
  }, []);
  const chosenRef = useRef({ shortcuts, commands });
  useEffect(() => {
    chosenRef.current = { shortcuts, commands };
  }, [shortcuts, commands]);
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      const keys = keysOf(event);
      const chosen = keys && chosenRef.current.shortcuts.find((each) => each.keys === keys);
      if (!chosen || document.querySelector('[role="dialog"]')) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      const command = chosenRef.current.commands.find(
        (each) => each.id === chosen.command && !each.needs,
      );
      if (command) void command.run();
      else setNotice("That shortcut's command is not available in this note.");
    };
    window.addEventListener("keydown", handler, true);
    return () => window.removeEventListener("keydown", handler, true);
  }, []);

  /**
   * ⌘⇧F, caught before anything inside the page sees it.
   *
   * Listening in the capture phase is the point. The source editor treats
   * ⌘⇧F as ⌘F and opened its find-and-replace bar underneath the focus
   * mode that had just been asked for; an ordinary window listener runs after
   * the editor's own and cannot stop that.
   */
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || !event.shiftKey || event.altKey) return;
      if (event.key.toLowerCase() !== "f") return;
      event.preventDefault();
      event.stopPropagation();
      setFocusMode((value) => !value);
    };
    window.addEventListener("keydown", handler, true);
    return () => window.removeEventListener("keydown", handler, true);
  }, []);

  /**
   * ⌥⌘A opens the assistant, also before the editor sees it.
   *
   * ⌘⇧A would have been the obvious spelling and is Chrome's own tab search,
   * which a page cannot take back — a shortcut that does nothing in the most
   * common browser is worse than one nobody guesses. The option key is the
   * one modifier combination browsers leave alone.
   */
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || !event.altKey || event.shiftKey) return;
      if (event.key.toLowerCase() !== "a" && event.code !== "KeyA") return;
      event.preventDefault();
      event.stopPropagation();
      toggleSide("assistant");
    };
    window.addEventListener("keydown", handler, true);
    return () => window.removeEventListener("keydown", handler, true);
  }, [toggleSide]);

  // ── The / menu's tools ──────────────────────────────────────────────────

  /**
   * The app's features in the `/` menu, grouped.
   *
   * Built from the command list rather than beside it, so a tool is in the
   * menu exactly when its command is available — "Lock this encrypted note"
   * only for an open encrypted note, board and table only with a folder — and
   * running one is running the command. A dated to-do is typed straight in;
   * a flashcard and a canvas are the editor's own blocks, drawn in the note.
   */
  const slashTools = useMemo<InsertAction[]>(() => {
    if (simple) return [];
    const byId = new Map(commands.map((command) => [command.id, command]));
    const tool = (id: string, group: string, icon: string, hint?: string): InsertAction[] => {
      const command = byId.get(id);
      if (!command || command.needs) return [];
      const described = command.hint && !/[⌘⇧⌥⌃]/.test(command.hint) ? command.hint : null;
      return [
        {
          id: `tool:${id}`,
          label: command.label,
          hint: hint ?? described ?? command.group,
          group,
          keywords: command.keywords ? command.keywords.split(/\s+/) : [],
          icon: <ExtraGlyph d={icon} />,
        },
      ];
    };
    const templates = commands
      .filter((command) => command.id.startsWith("template-"))
      .flatMap((command) =>
        tool(command.id, "Templates", TOOL_ICONS.template, "A new note from this template"),
      );

    return [
      ...tool("present", "See", TOOL_ICONS.graph, "The note as slides, full screen"),
      ...tool("lineage", "See", TOOL_ICONS.graph, "Notes it shares passages with, and its links"),
      ...tool(
        "then-and-now",
        "See",
        TOOL_ICONS.graph,
        "The note a month, half a year or a year ago",
      ),
      ...tool(
        "map-of-contents",
        "See",
        TOOL_ICONS.graph,
        "Links to every note linked with this one or sharing its tags",
      ),
      ...tool(
        "explain-back",
        "Study",
        TOOL_ICONS.help,
        "Hide the note, write what you remember, see what you missed",
      ),
      ...tool("exam", "Study", TOOL_ICONS.cards, "A timed mock exam from a folder, marked"),
      ...tool("ocr", "Capture", TOOL_ICONS.graph, "A screenshot or photo, read and added as text"),
      ...tool("book-quote", "Capture", TOOL_ICONS.graph, "Photograph a book page, keep the lines"),
      ...tool(
        "flashcards",
        "Study",
        TOOL_ICONS.cards,
        "Study, add cards, or make them from this note",
      ),
      ...(notePath && links.ready
        ? [
            {
              id: "tool:map-note",
              label: "Map this note",
              hint: "A canvas of this note and every note it links with, laid out here",
              group: "See",
              keywords: ["map", "canvas", "links", "graph", "mind", "diagram", "connections"],
              icon: <ExtraGlyph d={TOOL_ICONS.graph} />,
              insert: () => noteMapMarkdown(mapNote(links.graph, notePath)),
            },
            {
              id: "tool:map-note-wide",
              label: "Map this note, two links deep",
              hint: "Also the notes its links lead to",
              group: "See",
              keywords: ["map", "canvas", "links", "graph", "wide", "deep", "neighbourhood"],
              icon: <ExtraGlyph d={TOOL_ICONS.graph} />,
              insert: () => noteMapMarkdown(mapNote(links.graph, notePath, { depth: 2 })),
            },
          ]
        : []),
      ...(notePath
        ? [
            {
              id: "tool:map-argument",
              label: "Map the argument",
              hint: "Claim, reasons, evidence and objections as a canvas — weak reasons in red",
              group: "See",
              keywords: [
                "argument",
                "essay",
                "claim",
                "reasons",
                "evidence",
                "objections",
                "thesis",
                "debate",
                "logic",
                "canvas",
              ],
              icon: <ExtraGlyph d={TOOL_ICONS.graph} />,
              insert: () => {
                const map = mapArgument(noteContentRef.current, noteTitleRef.current);
                setNotice(map.notice);
                return map.markdown;
              },
            },
          ]
        : []),
      ...(workspace && !workspace.isLocal
        ? [
            {
              id: "tool:health-badge",
              label: "Notebook health badge",
              hint: "A README badge: broken links, stale notes and your review streak",
              group: "Share",
              keywords: ["badge", "readme", "health", "shields", "status", "streak", "broken"],
              icon: <ExtraGlyph d={TOOL_ICONS.check} />,
              insert: () => badgeMarkdown(window.location.origin, workspace.repo),
            },
          ]
        : []),
      {
        id: "tool:dated-todo",
        label: "To-do with a date",
        hint: "Due tomorrow — change the date; it shows in every open to-do",
        group: "Plan",
        keywords: ["task", "due", "deadline", "reminder", "todo"],
        icon: <ExtraGlyph d={TOOL_ICONS.check} />,
        insert: () => `- [ ] Task 📅 ${tomorrowStamp()}`,
      },
      ...tool("tasks", "Plan", TOOL_ICONS.check, "Every unticked box in the notebook"),
      ...tool("calendar", "Plan", TOOL_ICONS.calendar, "Everything with a date, by month"),
      ...tool("decisions", "Plan", TOOL_ICONS.check, "Everything that was decided"),
      ...tool("today", "Plan", TOOL_ICONS.calendar),
      ...tool("weekly-review", "Plan", TOOL_ICONS.calendar),
      ...tool(
        "learned-this-month",
        "Plan",
        TOOL_ICONS.calendar,
        "A page of this month's notes, cards and decisions",
      ),
      ...templates,
      ...tool("save-template", "Templates", TOOL_ICONS.template),
      ...tool("voice", "Capture", TOOL_ICONS.mic),
      ...tool("meeting-new", "Capture", TOOL_ICONS.template),
      ...tool("meeting-summary", "Capture", TOOL_ICONS.check),
      ...tool("import", "Capture", TOOL_ICONS.download),
      ...tool("mind", "Capture", TOOL_ICONS.grid),
      ...tool("bookmarklet", "Capture", TOOL_ICONS.download),
      ...tool("ask", "See", TOOL_ICONS.help, "Answers quoted from your own notes"),
      ...tool("claims", "See", TOOL_ICONS.check, "Underline what nothing in your notes backs"),
      ...tool("resurface", "See", TOOL_ICONS.clock),
      ...tool("graph", "See", TOOL_ICONS.graph),
      ...tool("board", "See", TOOL_ICONS.grid),
      ...tool("table", "See", TOOL_ICONS.grid),
      ...tool("focus", "See", TOOL_ICONS.grid, "Hide everything but the note (⌘⇧F)"),
      ...tool("encrypt", "Protect", TOOL_ICONS.lock),
      ...tool("lock-encrypted", "Protect", TOOL_ICONS.lock),
      ...tool("change-passphrase", "Protect", TOOL_ICONS.lock),
      ...tool("encrypt-for-people", "Protect", TOOL_ICONS.lock),
      ...tool("decrypt", "Protect", TOOL_ICONS.lock),
      ...tool("erase-local", "Protect", TOOL_ICONS.lock),
      ...tool("lock", "Protect", TOOL_ICONS.lock, "Stop edits without stopping reading (⌘⇧L)"),
      ...tool("history", "History", TOOL_ICONS.clock),
      ...tool("replay", "History", TOOL_ICONS.clock),
      ...tool("blame", "History", TOOL_ICONS.clock),
      ...tool("recently-deleted", "History", TOOL_ICONS.clock),
      ...tool("deleted", "History", TOOL_ICONS.clock),
      ...tool("time-machine", "History", TOOL_ICONS.clock),
      ...tool("notebook-replay", "History", TOOL_ICONS.clock),
      ...tool("tools", "Help", TOOL_ICONS.grid, "Every tool in the editor, as buttons"),
      ...tool("mcp-docs", "Help", TOOL_ICONS.help, "Claude, Cursor or VS Code, in one step"),
      ...tool("extension-docs", "Help", TOOL_ICONS.help),
      ...tool("help", "Help", TOOL_ICONS.help),
    ];
  }, [simple, commands, notePath, links.graph, links.ready, workspace]);

  /** What the editor reports chosen: a `/` tool, or one of its own extras. */
  const runEditorAction = useCallback(
    (id: string) => {
      if (id.startsWith("tool:")) {
        const command = commands.find((each) => each.id === id.slice("tool:".length));
        if (command) void command.run();
        return;
      }
      setDialog(id === "link-file" ? "link-file" : "capture");
    },
    [commands],
  );

  const loadSavedItems = useCallback(async () => {
    const response = await fetch("/api/saves", { cache: "no-store" });
    if (!response.ok) return [];
    return mindItemsFromSaves((await response.json()) as SavesListing);
  }, []);

  /** A diagram as a picture, for a slide deck or a message. */
  const saveDiagram = useCallback(
    async (code: string, format: "svg" | "png") => {
      const { exportDiagram, downloadResult } = await import("@forkleaf/exporter");
      downloadResult(await exportDiagram(code, format, { filename: `${title} diagram` }));
    },
    [title],
  );

  /** The open note on paper, laid out as its PDF is. */
  const printNote = useCallback(async () => {
    if (!note) return;
    const words = opened
      ? { ...note, content: opened.body, frontmatter: opened.frontmatter }
      : note;
    try {
      const [{ printToPdf }, { exportImageResolver }] = await Promise.all([
        import("@forkleaf/exporter"),
        import("@/lib/export-images"),
      ]);
      await printToPdf(
        words,
        {
          format: "pdf",
          title: deriveTitle(words.content, words.frontmatter.title, words.path),
          includeFrontmatter: false,
          renderDiagrams: true,
          theme: "light",
        },
        exportImageResolver(workspace, words.path, notebook.assetUrls),
      );
    } catch {
      setNotice("This note could not be sent to the printer. Try Export → PDF.");
    }
  }, [note, opened, workspace, notebook.assetUrls]);

  // ── Keyboard shortcuts ──────────────────────────────────────────────────
  // Declared after the callbacks it uses, so nothing is referenced before it
  // exists and the memoisation stays intact.
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (event.key === "?" && event.shiftKey && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setDialog("help");
        return;
      }

      if (!(event.metaKey || event.ctrlKey)) return;

      // By key position: ⌥N types a letter of its own on a Mac. AltGr is a
      // Ctrl and an Alt together, and types letters on many keyboards.
      if (event.altKey && event.code === "KeyN" && !event.getModifierState("AltGraph")) {
        event.preventDefault();
        handleCreate(currentFolder);
        return;
      }

      switch (event.key.toLowerCase()) {
        case "k":
          // Toggle rather than open: ⌘K is how people close it too, and a
          // palette that only opens traps the keyboard user who mistyped.
          event.preventDefault();
          setPaletteOpen((open) => !open);
          break;

        case "s":
          event.preventDefault();
          if (event.shiftKey) {
            // ⇧⌘S is Save as, everywhere. Only offered where the browser can
            // actually write files.
            if (note && localFiles.supported) {
              void localFiles.saveFileAs(
                note.path,
                `${slugifyFilename(title || "note")}.md`,
                serializeDocument(note.content, note.frontmatter),
              );
            }
            break;
          }
          void saveEverything();
          break;

        case "e":
          if (event.shiftKey && note) {
            event.preventDefault();
            setDialog("export");
          }
          break;

        case "n":
          // Chrome keeps ⌘⇧N for a private window; ⌘⌥N is free in every browser.
          if (event.shiftKey) {
            event.preventDefault();
            handleCreate(currentFolder);
          }
          break;

        case "d":
          if (event.shiftKey) {
            event.preventDefault();
            router.push("/dashboard");
          }
          break;

        case "l":
          // ⌘⇧L, not ⌘L: the browser's own ⌘L is the address bar, and taking
          // that away from somebody who meant it would be worse than the
          // shortcut not existing.
          if (event.shiftKey && note) {
            event.preventDefault();
            notebook.toggleLocked(note.path);
          }
          break;

        case "y":
          // ⌘⇧Y: study. Not ⌘⇧R, which is the browser's hard reload.
          if (event.shiftKey && workspace) {
            event.preventDefault();
            openFlashcards("all");
          }
          break;

        case "p":
          // The browser would print the whole app: sidebars, toolbar and all.
          if (!event.shiftKey && !event.altKey && note && (!sealed || opened)) {
            event.preventDefault();
            void printNote();
          }
          break;

        case "\\":
          event.preventDefault();
          setSidebarCollapsed((value) => !value);
          break;

        // ⌘1/2/3 for the three view modes, the way every editor with modes
        // numbers them.
        case "1":
        case "2":
        case "3": {
          if (!note) break;
          const target = MODES[Number(event.key) - 1];
          if (!target) break;
          event.preventDefault();
          void notebook.setViewMode(target.value);
          break;
        }
      }
    };

    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [
    note,
    notebook,
    handleCreate,
    currentFolder,
    router,
    localFiles,
    saveEverything,
    title,
    workspace,
    openFlashcards,
    opened,
    printNote,
    sealed,
  ]);

  // ── Render ──────────────────────────────────────────────────────────────

  // Another tab is holding local storage. Nothing typed here could be saved,
  // so the editor does not open at all.
  if (notebook.storage === "blocked") return <StorageBlocked />;

  if (!notebook.ready) return <BootScreen message={notebook.busy ?? undefined} />;

  /** What the header has no room for on a phone. */
  const headerItems: MenuItem[] = [
    { label: "All tools", onSelect: () => setDialog("tools") },
    ...(note
      ? [
          { label: "Focus mode", onSelect: () => setFocusMode(true) },
          {
            label: noteLocked ? "Allow editing again" : "Make this note read-only",
            onSelect: () => notebook.toggleLocked(note.path),
          },
        ]
      : []),
    {
      label:
        conversation.unread > 0
          ? `Conversation (${conversation.unread} unread)`
          : "Conversation about this note",
      onSelect: () => toggleSide("chat"),
    },
    { label: "Assistant", onSelect: () => toggleSide("assistant") },
    { label: "Settings", onSelect: () => setDialog("settings") },
    { label: `Switch to ${theme === "dark" ? "light" : "dark"} theme`, onSelect: toggleTheme },
    { label: "Help", onSelect: () => setDialog("help") },
  ];

  /** Puts the reader away and forgets which document it was showing. */
  const closeReader = () => {
    reader.close();
    setReaderCitation(null);
    setReaderPath(null);
  };

  /**
   * The reader, wherever it is going.
   *
   * One definition for both placements. Two would both mount — a `hidden`
   * class hides a component, it does not stop it existing — so every page of
   * the document would be parsed, laid out and drawn to a canvas twice, and
   * the copy nobody can see would win half the races for the scroll container
   * that "go to page 12" looks up by selector.
   */
  const readerPane = (layout: "panel" | "document") => (
    <PdfReader
      layout={layout}
      reader={reader}
      initialCitation={readerCitation}
      {...(note ? { onCite: citeIntoNote, onMakeCard: cardFromPdf } : {})}
      onOpenInTab={
        readerPath
          ? () => {
              openPdfTab(readerPath, readerCitation);
              closeReader();
            }
          : null
      }
      onSave={canSavePdf ? () => void savePdfToNotebook() : null}
      saveHint={pdfSaveHint}
      saving={savingPdf}
      path={readerPath}
      highlights={highlights}
      onHighlight={
        highlightPath ? (citation, marked) => void toggleHighlight(citation, marked) : null
      }
      showPage={followPage}
      jumpTo={pageRequest}
      onPageChange={setReaderPage}
      onStartNote={reader.status === "ready" ? () => void startNoteFromPaper() : null}
      mentions={pdfMentions}
      onOpenMention={(path) => {
        notebook.openNote(path);
      }}
      titleForNote={links.titleFor}
      onClose={closeReader}
    />
  );

  /** The document has the window; the note is behind it, not beside it. */
  const readingHere = reader.status !== "idle" && readerLayout === "document";
  /** The document has half the window, with the note in the other half. */
  const readingBeside = reader.status !== "idle" && readerLayout === "beside";

  return (
    <SealedNotesContext.Provider value={countSealed}>
      {/* `relative` is not decoration. Text for screen readers is positioned
            absolutely, and with nothing positioned above it a long list of
            backlinks put that text below the window and let the whole app
            scroll off the screen. */}
      <div className="relative flex h-dvh flex-col overflow-hidden bg-[var(--fl-bg)] font-sans text-[var(--fl-text)]">
        <button
          type="button"
          onClick={() => {
            const find = (what: string) => canvasRef.current?.querySelector<HTMLElement>(what);
            // The text itself; failing that (a locked note), what is there.
            (find('[contenteditable="true"]') ?? find("button, a[href], [tabindex]"))?.focus();
          }}
          className="sr-only z-50 rounded-lg bg-[var(--fl-accent)] px-3 py-2 text-[13px] font-semibold text-[var(--fl-accent-contrast)] focus:not-sr-only focus:absolute focus:top-2 focus:left-2"
        >
          Skip to the note
        </button>
        {/* The gap and the padding are what make the three panels read as
          separate surfaces rather than as one slab divided by hairlines. */}
        {drawer && (
          <button
            type="button"
            aria-label="Close panel"
            onClick={() => setDrawer(null)}
            className={`fixed inset-0 z-30 bg-black/40 ${
              drawer === "side" ? "min-[1200px]:hidden" : "md:hidden"
            }`}
          />
        )}

        <div className="flex min-h-0 flex-1 gap-2 p-2 pb-0">
          {/* Beside the document from `md` up; a drawer over it below that.
            One component either way — a second, cut-down mobile file tree
            would be a second set of bugs. */}
          {!focusMode && (
            <div
              className={`fl-panel ${
                drawer === "files"
                  ? "fixed inset-y-2 left-2 z-40 flex w-[min(19rem,85vw)] shadow-[var(--fl-shadow-lg)] md:static md:z-auto md:shadow-none"
                  : "hidden md:flex"
              } ${sidebarCollapsed ? "md:w-auto" : "md:w-[var(--fl-col)]"}`}
              style={{ "--fl-col": `${sidebarWidth}px` } as React.CSSProperties}
            >
              <EditorSidebar
                collapsed={sidebarCollapsed}
                onToggle={() => setSidebarCollapsed((value) => !value)}
                workspaces={notebook.workspaces}
                activeWorkspace={workspace}
                onSwitchWorkspace={notebook.switchWorkspace}
                onConnectRepo={() => setDialog("connect")}
                onDisconnectRepo={handleDisconnectRepo}
                tree={notebook.tree}
                loading={notebookLoading}
                activePath={notebook.opening ?? note?.path ?? null}
                onOpenNote={(path) => {
                  // A PDF in the tree opens in the reader. It is in the tree
                  // because ForkLeaf can open it; handing it to the notebook would
                  // make a note whose body is the raw bytes of a PDF.
                  if (isPdfPath(path)) openRepoPdf(path, "");
                  else if (isCanvasPath(path)) setCanvasPath(path);
                  else notebook.openNote(path);
                  // On a phone the drawer covers the note it just opened.
                  setDrawer(null);
                }}
                titleOf={links.titleFor}
                {...(workspace && !workspace.isLocal
                  ? { onOpenPdfBeside: (path: string) => openRepoPdf(path, "", "beside") }
                  : {})}
                onOpenMarkdownFile={() => void localFiles.openFile()}
                onOpenPdfFile={() => void localFiles.openPdf()}
                onImportFiles={() => setDialog("import")}
                onCreateNote={handleCreate}
                currentFolder={currentFolder}
                onDeleteNote={handleDelete}
                onRenameNote={handleRename}
                onCreateFolder={handleCreateFolder}
                onRenameFolder={handleRenameFolder}
                onDeleteFolder={handleDeleteFolder}
                {...(workspace && !workspace.isLocal
                  ? {
                      onPublishFolder: (path: string, asCourse?: boolean) =>
                        void handlePublishFolder(path, asCourse),
                    }
                  : {})}
                onMoveNote={handleMoveNote}
                onMoveFolder={handleMoveFolder}
                onMoveTo={handleMoveTo}
                pinnedPaths={notebook.pinnedPaths}
                {...(notebook.expandedFolders ? { openFolders: notebook.expandedFolders } : {})}
                onOpenFoldersChange={notebook.setExpandedFolders}
                sortMode={notebook.treeOrder.mode}
                onSortModeChange={notebook.setTreeSortMode}
                onReorder={notebook.moveInTree}
                onReorderTo={notebook.dropInTree}
                onResetOrder={notebook.resetTreeOrder}
                manualFolders={manualFolders}
                onTogglePin={notebook.togglePinned}
                onMovePin={notebook.movePinned}
                user={user}
                onSignIn={signIn}
                onSignOut={handleSignOut}
                onOpenHelp={() => setDialog("help")}
                onOpenPalette={() => setPaletteOpen(true)}
                githubAvailable={notebook.session?.githubAvailable ?? false}
              />
            </div>
          )}

          {/* The seam between the file tree and the document. Hidden on a phone,
            where the tree is a drawer over the document and has no edge to
            share with it. */}
          {!sidebarCollapsed && !focusMode && (
            <ColumnResizer
              label="Notes and folders"
              width={sidebarWidth}
              min={COLUMNS.sidebar.min}
              max={COLUMNS.sidebar.max}
              side="left"
              onChange={setSidebarWidth}
              onReset={resetSidebarWidth}
              className="hidden md:block"
            />
          )}

          {/* A PDF opened on its own takes the middle column outright, rather
            than squeezing in beside an editor with no note in it. Clicking a
            document in the file tree used to throw the reader into a second
            browser tab, which is a strange thing for a notes app to do with a
            file that lives in the notebook you are already looking at. */}
          {readingHere ? (
            <main className="fl-panel flex min-w-0 flex-1 flex-col">{readerPane("document")}</main>
          ) : (
            <main className="fl-panel relative flex min-w-0 flex-1 flex-col">
              {focusMode && (
                <button
                  type="button"
                  onClick={() => setFocusMode(false)}
                  title="Leave focus mode (⌘⇧F)"
                  /* Bottom right, not top right. In focus mode the toolbar is
                   the only bar left, and it pins "Press / for blocks" to its
                   own right edge — so an overlay at `top-3` landed on top of
                   that hint and the two sets of letters printed over each
                   other. Down here nothing else is competing for the corner,
                   and the way out of focus mode is still one glance away. */
                  className="absolute bottom-4 right-4 z-10 rounded-lg border border-[var(--fl-border)] bg-[var(--fl-surface)] px-2.5 py-1 text-[12px] font-medium text-[var(--fl-muted)] opacity-40 shadow-[var(--fl-shadow)] transition-opacity hover:text-[var(--fl-text)] hover:opacity-100 focus-visible:opacity-100"
                >
                  Leave focus
                </button>
              )}
              {/* ── Header ────────────────────────────────────────────────── */}
              {/* One row: which notes are open, how this one is being viewed, and
              the handful of controls that act on the window rather than on the
              document. The note's title used to sit here too, duplicating the
              one in the properties panel; there is now one place to edit it. */}
              {/* Flex, not a three-column grid: the grid gave the tab strip a fixed
              third of the row, so the seventh open note was clipped while the
              controls beside it sat in empty space. Now the tabs take whatever
              is left after the controls have what they need, and scroll when
              that is not enough — which is what makes this fit every width. */}
              <header
                className={`${focusMode ? "hidden" : "flex"} @container h-[52px] shrink-0 items-center gap-2 border-b border-[var(--fl-border)] px-2`}
              >
                {/* The way into the file tree — and therefore into the
                dashboard, the repository picker and everything else that
                lives in it — on a screen too narrow to show it beside the
                document. */}
                <button
                  type="button"
                  onClick={() => setDrawer((open) => (open === "files" ? null : "files"))}
                  aria-expanded={drawer === "files"}
                  data-tour="files"
                  aria-label="Notes and folders"
                  className="shrink-0 rounded-lg p-1.5 text-[var(--fl-muted)] transition-colors hover:bg-[var(--fl-elevated)] hover:text-[var(--fl-text)] md:hidden"
                >
                  <svg
                    viewBox="0 0 16 16"
                    className="h-5 w-5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M1.75 4.25c0-.83.67-1.5 1.5-1.5h2.4c.5 0 .96.24 1.25.65l.6.85h5.25c.83 0 1.5.67 1.5 1.5v6.5c0 .83-.67 1.5-1.5 1.5H3.25c-.83 0-1.5-.67-1.5-1.5z" />
                  </svg>
                </button>

                <EditorTabs
                  notes={notebook.openNotes}
                  activePath={notebook.activePath}
                  onSelect={notebook.openNote}
                  onClose={notebook.closeNote}
                  className="h-9 flex-1"
                />

                {note && (
                  <select
                    aria-label="Editor mode"
                    value={mode}
                    onChange={(event) => notebook.setViewMode(event.target.value as typeof mode)}
                    className="h-8 shrink-0 rounded-lg border border-[var(--fl-border)] bg-[var(--fl-surface)] px-1.5 text-[12.5px] text-[var(--fl-text)] @lg:hidden pointer-coarse:h-10"
                  >
                    {MODES.filter((option) => option.value !== "split" || roomForSplit).map(
                      (option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ),
                    )}
                  </select>
                )}

                {note ? (
                  <div
                    data-tour="modes"
                    role="tablist"
                    onKeyDown={tabKeys}
                    aria-label="Editor mode"
                    className="hidden shrink-0 rounded-lg border border-[var(--fl-border)] bg-[var(--fl-surface)] p-0.5 @lg:flex"
                  >
                    {/* Split is dropped where it cannot be honoured, rather
                    than offered and then silently turned into Source — a
                    control that does not do what it says is worse than one
                    that is not there. */}
                    {MODES.filter((option) => option.value !== "split" || roomForSplit).map(
                      (option) => (
                        <button
                          key={option.value}
                          type="button"
                          role="tab"
                          aria-selected={mode === option.value}
                          tabIndex={tabStop(mode === option.value)}
                          title={option.hint}
                          onClick={() => notebook.setViewMode(option.value)}
                          className={`rounded-[6px] px-2 py-1 text-[12.5px] font-medium transition-colors sm:px-3 ${
                            mode === option.value
                              ? "bg-[var(--fl-accent)] text-[var(--fl-accent-contrast)]"
                              : "text-[var(--fl-muted)] hover:text-[var(--fl-text)]"
                          }`}
                        >
                          {option.label}
                        </button>
                      ),
                    )}
                  </div>
                ) : null}

                <div className="flex shrink-0 items-center justify-end gap-1">
                  {/* Search reads as the way into everything, which it is: notes
                  first, then every command in the editor. */}
                  <button
                    data-tour="search"
                    type="button"
                    onClick={() => setPaletteOpen(true)}
                    title="Search notes and commands (⌘K)"
                    className="hidden items-center gap-2 rounded-lg border border-[var(--fl-border)] bg-[var(--fl-surface)] py-1.5 pl-2.5 pr-2 text-[12.5px] text-[var(--fl-muted)] transition-colors hover:border-[var(--fl-border-strong)] hover:text-[var(--fl-text)] @2xl:inline-flex"
                  >
                    <SearchGlyph />
                    <span>Search</span>
                    <kbd className="rounded border border-[var(--fl-border)] bg-[var(--fl-elevated)] px-1 py-0.5 font-sans text-[11px]">
                      ⌘K
                    </kbd>
                  </button>

                  <IconButton
                    onClick={() => setPaletteOpen(true)}
                    label="Search notes and commands"
                    className="@2xl:hidden"
                  >
                    <SearchGlyph />
                  </IconButton>

                  {/* Beside the note it applies to, not in a menu: the whole
                  point is to be able to see at a glance whether the thing you
                  are about to type into will accept it. Absent with no note
                  open, since there would be nothing to lock. */}
                  {/* Only when an edit this session reversed what the note said. */}
                  {note && openReversals.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setDialog("changes-of-mind")}
                      title="An edit reversed what this note said — record why"
                      className="inline-flex items-center gap-1.5 rounded-full bg-[var(--fl-accent-soft)] px-2.5 py-1 text-[12px] font-medium text-[var(--fl-accent)] hover:bg-[var(--fl-accent)] hover:text-[var(--fl-accent-contrast)]"
                    >
                      <span className="hidden @6xl:inline">Changed your mind?&nbsp;</span>Say why
                      {openReversals.length > 1 ? ` (${openReversals.length})` : ""}
                    </button>
                  )}

                  {/* Only on a note that has cards: one click from reading them
                  to being asked them. */}
                  {note && noteCardCount > 0 && (
                    <button
                      type="button"
                      onClick={() => openFlashcards(note.path)}
                      title={`Study the ${noteCardCount === 1 ? "card" : `${noteCardCount} cards`} in this note`}
                      className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[12.5px] text-[var(--fl-muted)] transition-colors hover:bg-[var(--fl-elevated)] hover:text-[var(--fl-text)]"
                    >
                      <svg
                        viewBox="0 0 16 16"
                        className="h-4 w-4"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        aria-hidden="true"
                      >
                        <path d={TOOL_ICONS.cards} />
                      </svg>
                      <span className="hidden @3xl:inline">Study {noteCardCount}</span>
                      <span className="sr-only @3xl:hidden">Study this note&apos;s cards</span>
                    </button>
                  )}

                  {note && sealed && opened && (
                    <button
                      type="button"
                      onClick={() => void encrypted.lock(note.path)}
                      title="Close this encrypted note and forget its passphrase"
                      className="inline-flex items-center rounded-lg border border-[var(--fl-border)] px-2 py-1 text-[12.5px] text-[var(--fl-text)] hover:bg-[var(--fl-elevated)]"
                    >
                      Lock now
                    </button>
                  )}

                  {note && (
                    <IconButton
                      onClick={() => notebook.toggleLocked(note.path)}
                      label={
                        noteLocked ? "Allow editing again (⌘⇧L)" : "Make this note read-only (⌘⇧L)"
                      }
                      className={
                        noteLocked
                          ? "inline-flex bg-[var(--fl-accent-soft)] text-[var(--fl-accent)]"
                          : "@max-2xl:hidden"
                      }
                    >
                      {noteLocked ? <LockedGlyph /> : <UnlockedGlyph />}
                    </IconButton>
                  )}

                  <button
                    data-tour="tools"
                    type="button"
                    onClick={() => setDialog("tools")}
                    title="Every tool in the editor, as buttons"
                    className="inline-flex @max-2xl:hidden items-center gap-1.5 rounded-lg px-2 py-1.5 text-[12.5px] text-[var(--fl-muted)] transition-colors hover:bg-[var(--fl-elevated)] hover:text-[var(--fl-text)]"
                  >
                    <svg
                      viewBox="0 0 16 16"
                      className="h-4 w-4"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      aria-hidden="true"
                    >
                      <rect x="2" y="2" width="5" height="5" rx="1.2" />
                      <rect x="9" y="2" width="5" height="5" rx="1.2" />
                      <rect x="2" y="9" width="5" height="5" rx="1.2" />
                      <rect x="9" y="9" width="5" height="5" rx="1.2" />
                    </svg>
                    {/* By the header's own width, not the window's: with both side
                      panels open a wide window still leaves a narrow column,
                      and labels sized for the window pushed the last buttons
                      off the edge, so the column scrolled sideways. */}
                    <span className="hidden @3xl:inline">All tools</span>
                    <span className="sr-only @3xl:hidden">All tools</span>
                  </button>

                  {/* Focus mode had no button — only a command-palette entry,
                  which means only the people who already knew it existed ever
                  used it. It is the one control that answers "the chrome is
                  taking most of my screen", so it belongs where the chrome
                  is, next to the panel toggles. */}
                  {note && (
                    <IconButton
                      onClick={() => setFocusMode((value) => !value)}
                      label={focusMode ? "Leave focus mode (⌘⇧F)" : "Focus mode (⌘⇧F)"}
                      className="@max-2xl:hidden"
                    >
                      <svg
                        viewBox="0 0 16 16"
                        className="h-4 w-4"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M2 5.5v-2a1.5 1.5 0 0 1 1.5-1.5h2M14 5.5v-2A1.5 1.5 0 0 0 12.5 2h-2M2 10.5v2A1.5 1.5 0 0 0 3.5 14h2M14 10.5v2a1.5 1.5 0 0 1-1.5 1.5h-2" />
                      </svg>
                    </IconButton>
                  )}

                  <IconButton
                    tour="help"
                    onClick={() => setDialog("help")}
                    label="Help (⌘⇧?)"
                    className="@max-2xl:hidden"
                  >
                    <svg
                      viewBox="0 0 16 16"
                      className="h-4 w-4"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                    >
                      <circle cx="8" cy="8" r="6.25" />
                      <path d="M6.2 6.2a1.9 1.9 0 1 1 2.3 2.2v1.1M8.5 12h.01" />
                    </svg>
                  </IconButton>

                  <IconButton
                    onClick={toggleTheme}
                    label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
                    className="@max-2xl:hidden"
                  >
                    {theme === "dark" ? <SunGlyph /> : <MoonGlyph />}
                  </IconButton>

                  {/* The assistant. One button, in the header where the other
                  panels are toggled, because a feature reachable only from the
                  command palette is one only the people who already know about
                  it ever use. It opens the column on a wide screen and the
                  drawer on a narrow one — the same panel, put where there is
                  room for it. */}
                  {/* The conversation, beside the assistant: both are a place
                  to ask about the note, one of people and one of a model. The
                  dot is the unread count's shorthand, for when the column with
                  the full count is put away. */}
                  <IconButton
                    onClick={() => toggleSide("chat")}
                    label={
                      conversation.unread > 0
                        ? `Conversation — ${conversation.unread} unread`
                        : "Conversation about this note"
                    }
                    className={`relative @max-2xl:hidden ${sidePanelShowing ? "min-[1200px]:hidden" : ""}`}
                  >
                    <svg
                      viewBox="0 0 16 16"
                      className="h-4 w-4"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinejoin="round"
                    >
                      <path d="M2.5 4.25A1.75 1.75 0 0 1 4.25 2.5h7.5a1.75 1.75 0 0 1 1.75 1.75v5a1.75 1.75 0 0 1-1.75 1.75H7l-3 2.5V11h.25a1.75 1.75 0 0 1-1.75-1.75z" />
                    </svg>
                    {conversation.unread > 0 && (
                      <span
                        aria-hidden="true"
                        className="absolute top-1 right-1 h-2 w-2 rounded-full bg-[var(--fl-accent)]"
                      />
                    )}
                  </IconButton>

                  <IconButton
                    onClick={() => toggleSide("assistant")}
                    tour="assistant"
                    label="Assistant (⌥⌘A)"
                    className={`@max-2xl:hidden ${sidePanelShowing ? "min-[1200px]:hidden" : ""}`}
                  >
                    <svg
                      viewBox="0 0 16 16"
                      className="h-4 w-4"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinejoin="round"
                    >
                      <path d="M6.4 2.2 7.5 5l2.8 1.1L7.5 7.2 6.4 10 5.3 7.2 2.5 6.1 5.3 5z" />
                      <path d="M11.6 8.6l.6 1.5 1.5.6-1.5.6-.6 1.5-.6-1.5-1.5-.6 1.5-.6z" />
                    </svg>
                  </IconButton>

                  {/* Everything that did not fit. Before this, the buttons ran off
                  the edge of a phone, and the last of them was the only way to
                  export a note. */}
                  <IconButton
                    onClick={(event) => {
                      const box = event.currentTarget.getBoundingClientRect();
                      headerMenu.open(
                        {
                          clientX: box.left,
                          clientY: box.bottom + 4,
                          preventDefault: () => undefined,
                        },
                        null,
                      );
                    }}
                    label="More"
                    menu
                    className="relative @2xl:hidden"
                  >
                    <svg viewBox="0 0 16 16" className="h-4 w-4" fill="currentColor">
                      <circle cx="3" cy="8" r="1.4" />
                      <circle cx="8" cy="8" r="1.4" />
                      <circle cx="13" cy="8" r="1.4" />
                    </svg>
                    {conversation.unread > 0 && (
                      <span
                        aria-hidden="true"
                        className="absolute top-1 right-1 h-2 w-2 rounded-full bg-[var(--fl-accent)]"
                      />
                    )}
                  </IconButton>
                  {headerMenu.menu && (
                    <ContextMenu
                      label="More"
                      position={headerMenu.menu.position}
                      items={headerItems}
                      onClose={headerMenu.close}
                    />
                  )}

                  {/* Export, publish, history and the note's properties all live
                  in the document panel, so below 1200px this button is the only
                  route to any of them. */}
                  <IconButton
                    onClick={() => setDrawer((open) => (open === "side" ? null : "side"))}
                    label="Document, export and history"
                    className="inline-flex min-[1200px]:hidden"
                  >
                    <svg
                      viewBox="0 0 16 16"
                      className="h-4 w-4"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.6"
                    >
                      <rect x="1.75" y="2.75" width="12.5" height="10.5" rx="2" />
                      <path d="M10 2.75v10.5" />
                    </svg>
                  </IconButton>

                  <IconButton
                    onClick={() => setPanelCollapsed((value) => !value)}
                    label="Toggle document panel"
                    className="hidden min-[1200px]:inline-flex"
                  >
                    <svg
                      viewBox="0 0 16 16"
                      className="h-4 w-4"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.6"
                    >
                      <rect x="1.75" y="2.75" width="12.5" height="10.5" rx="2" />
                      <path d="M10 2.75v10.5" />
                    </svg>
                  </IconButton>
                </div>
              </header>

              {/* ── Banners ──────────────────────────────────────────────── */}
              {/* No way to dismiss it: it goes when the text is really stored. */}
              {notebook.unsaved.map(({ path, reason }) => (
                <div
                  key={path}
                  role="alert"
                  className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-[var(--fl-danger)]/30 bg-[var(--fl-danger)]/8 px-4 py-2 text-sm text-[var(--fl-text)]"
                >
                  <span className="min-w-0 flex-1">
                    <strong className="font-semibold">“{path}” is not saved:</strong> {reason}. Keep
                    this tab open — it is tried again every few seconds.
                  </span>
                  <button
                    type="button"
                    onClick={() => void notebook.retryUnsaved()}
                    className="fl-btn !py-1"
                  >
                    Try now
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const unsaved = notebook.openNotes.find((open) => open.path === path);
                      if (unsaved) {
                        void navigator.clipboard?.writeText(unsaved.content);
                        setNotice("Copied. Paste it somewhere safe until this is sorted out.");
                      }
                    }}
                    className="fl-btn !py-1"
                  >
                    Copy the text
                  </button>
                </div>
              ))}
              {[
                { text: notebook.error, dismiss: notebook.dismissError },
                { text: localFiles.error, dismiss: localFiles.clearError },
                { text: readerError, dismiss: () => setReaderError(null) },
              ]
                .filter((banner) => banner.text)
                .map((banner) => (
                  <div
                    key={banner.text}
                    role="alert"
                    className="flex items-center gap-2 border-b border-[var(--fl-danger)]/30 bg-[var(--fl-danger)]/8 px-4 py-2 text-sm text-[var(--fl-danger)]"
                  >
                    <span className="flex-1">{banner.text}</span>
                    <button
                      type="button"
                      onClick={banner.dismiss}
                      aria-label="Dismiss"
                      className="shrink-0 px-2"
                    >
                      ✕
                    </button>
                  </div>
                ))}

              {/* An expired sign-in gets a banner rather than only a line in the
              status bar. It stops every push until it is dealt with, and the
              fix is one button — so the button is where the reader is looking,
              not eight point type at the bottom of the window. */}
              {/* Either half of the same fact: a push GitHub refused, or a read
              that came back 401 and ended the session. The second is the more
              common one by far — reading a note full of images is dozens of
              calls, pushing one is a handful — and it used to produce no
              banner at all. */}
              {(notebook.sync.lastErrorCode === "unauthorized" || notebook.sessionExpired) && (
                <div
                  role="alert"
                  className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-[var(--fl-danger)]/30 bg-[var(--fl-danger)]/8 px-4 py-2.5 text-[13px]"
                >
                  <p className="w-full min-w-0 text-[var(--fl-text)] sm:w-auto sm:flex-1">
                    <strong className="font-semibold">Your GitHub sign-in has expired.</strong>{" "}
                    <span className="text-[var(--fl-muted)]">
                      {notebook.sync.pendingCount > 0
                        ? `${notebook.sync.pendingCount} change${notebook.sync.pendingCount === 1 ? "" : "s"} are saved on this device and will push as soon as you are back in.`
                        : "Your notes are safe on this device. Images in them are served from GitHub, so they will not load until you sign in again."}
                    </span>
                  </p>

                  <button
                    type="button"
                    onClick={signInAgain}
                    className="shrink-0 rounded-lg bg-[var(--fl-accent)] px-3 py-1.5 text-[12.5px] font-semibold text-[var(--fl-accent-contrast)] transition-colors hover:bg-[var(--fl-accent-hover)]"
                  >
                    Sign in again
                  </button>
                </div>
              )}

              {/* An experiment says so, permanently, wherever you are in it.
                A branch you have forgotten you are on is how work ends up
                somewhere nobody looks — and the two ways out belong beside
                the sentence that explains why they are there. */}
              {experiment && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-[var(--fl-border)] bg-[var(--fl-accent-soft)] px-3 py-2">
                  <p className="min-w-0 flex-1 text-[12.5px] leading-relaxed text-[var(--fl-text)]">
                    <strong>Trying a rewrite</strong> of {describeTry(experiment.slug)}. Nothing
                    here touches <span className="font-mono text-[11.5px]">{experiment.base}</span>{" "}
                    until you keep it.
                  </p>

                  <span className="flex shrink-0 items-center gap-1.5">
                    {/* Before either of the two decisions, the thing they need:
                      the rewrite beside what it replaces. First, because it is
                      the only one of the three that changes nothing. */}
                    <button
                      type="button"
                      onClick={() => setDialog("experiment-compare")}
                      className="rounded-lg border border-[var(--fl-border)] px-2.5 py-1 text-[12px] font-medium text-[var(--fl-text)] transition-colors hover:bg-[var(--fl-surface)]"
                    >
                      Compare
                    </button>
                    <button
                      type="button"
                      disabled={experimentBusy !== null}
                      onClick={() => void keepExperiment()}
                      className="rounded-lg bg-[var(--fl-accent)] px-2.5 py-1 text-[12px] font-semibold text-[var(--fl-accent-contrast)] transition-colors hover:bg-[var(--fl-accent-hover)] disabled:opacity-60"
                    >
                      {experimentBusy === "keeping" ? "Keeping…" : "Keep it"}
                    </button>
                    <button
                      type="button"
                      disabled={experimentBusy !== null}
                      onClick={() =>
                        setPrompt({
                          title: "Throw this rewrite away?",
                          label: "",
                          initialValue: "",
                          confirmLabel: "Throw it away",
                          body: `Everything written on this branch goes, and ${experiment.base} stays exactly as you left it. This cannot be undone.`,
                          onConfirm: async () => {
                            await discardExperiment();
                          },
                        })
                      }
                      className="rounded-lg border border-[var(--fl-border)] px-2.5 py-1 text-[12px] font-medium text-[var(--fl-text)] transition-colors hover:bg-[var(--fl-surface)] disabled:opacity-60"
                    >
                      {experimentBusy === "discarding" ? "Throwing away…" : "Throw it away"}
                    </button>
                  </span>
                </div>
              )}

              {/* Not while the sign-in has just expired: "you are working locally"
              is true but is the wrong sentence to lead with, and the banner
              above it already says the useful half. */}
              {!user && !notebook.sessionExpired && !focusMode && (
                <LocalOnlyBanner
                  githubAvailable={notebook.session?.githubAvailable ?? false}
                  onSignIn={signIn}
                  onLearnMore={() => setDialog("help")}
                />
              )}

              {note && waitingPictures.length > 0 && (
                <RemotePicturesBar
                  hosts={waitingHosts}
                  count={waitingPictures.length}
                  onShow={() =>
                    writeRemoteChoice({
                      ...remoteChoice,
                      hosts: [...remoteChoice.hosts, ...waitingHosts],
                    })
                  }
                  onAlways={() => writeRemoteChoice({ ...remoteChoice, always: true })}
                  {...(user && !sealed && !noteLocked ? { onSaveCopies: saveRemotePictures } : {})}
                />
              )}

              {/* ── Encryption for people: a plain note in an encrypted folder,
                or a shared note this key cannot open. ─────────────────── */}
              {folderRule && (
                <div className="flex flex-wrap items-center gap-2 border-b border-[var(--fl-border)] bg-[var(--fl-accent-soft)] px-4 py-2 text-[12.5px] text-[var(--fl-text)]">
                  <span className="flex-1">
                    Notes in {folderRule.folder}/ are encrypted for {folderRule.readers.join(", ")}.
                    This one is not yet.
                  </span>
                  <button
                    type="button"
                    onClick={() => setDialog("encrypt-for-people")}
                    className="rounded-lg bg-[var(--fl-accent)] px-2.5 py-1 font-medium text-[var(--fl-accent-contrast)]"
                  >
                    Encrypt it too
                  </button>
                </div>
              )}
              {sharedProblem && note && sealed && !opened && (
                <p
                  role="alert"
                  className="border-b border-[var(--fl-border)] px-4 py-2 text-[12.5px] text-[var(--fl-danger)]"
                >
                  {sharedProblem}
                </p>
              )}

              {/* Floating, so that a passing remark does not push the text down
                and back up again under the reader's eyes. */}
              {(undo || notice) && (
                <div className="pointer-events-none absolute inset-x-3 bottom-14 z-20 mx-auto flex max-w-lg flex-col gap-2">
                  {undo && (
                    <div
                      role="status"
                      className="pointer-events-auto flex items-center gap-2 rounded-xl border border-[var(--fl-border)] bg-[var(--fl-surface)] px-4 py-2 text-sm text-[var(--fl-text)] shadow-[var(--fl-shadow-lg)]"
                    >
                      <span className="flex-1">{undo.text}</span>
                      {undo.ids.length > 0 && (
                        <button
                          type="button"
                          onClick={() => void undoDelete()}
                          className="fl-btn !py-1"
                        >
                          Undo
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setUndo(null)}
                        aria-label="Dismiss"
                        className="shrink-0 px-2 text-[var(--fl-muted)]"
                      >
                        ✕
                      </button>
                    </div>
                  )}
                  {notice && (
                    <div
                      role="status"
                      className="pointer-events-auto flex items-center gap-2 rounded-xl border border-[var(--fl-border)] bg-[var(--fl-surface)] px-4 py-2 text-sm text-[var(--fl-text)] shadow-[var(--fl-shadow-lg)]"
                    >
                      <span className="flex-1">{notice}</span>
                      <button
                        type="button"
                        onClick={() => setNotice(null)}
                        aria-label="Dismiss"
                        className="shrink-0 px-2 text-[var(--fl-muted)]"
                      >
                        ✕
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* ── Canvas ───────────────────────────────────────────────── */}
              <div
                data-tour="writing"
                ref={(element) => {
                  canvasRef.current = element;
                  setCanvasElement(element);
                }}
                className="flex min-h-0 flex-1 flex-col"
              >
                {notebook.opening ? (
                  // Rather than leaving the last note up, which reads as a click
                  // that did nothing.
                  <NotebookLoading label="Opening note…" />
                ) : note && sealed && !opened ? (
                  isShared(note.content) ? (
                    <UnlockPanel
                      key={note.id}
                      noteTitle={note.path}
                      sharedWith={{ readers: readersOf(note.content), keyName }}
                      onUnlock={async (passphrase) => {
                        const text = await loadKey(keyName);
                        if (!text) {
                          throw new Error(
                            `There is no key for ${keyName} in this repository, so no note can be encrypted for you here yet.`,
                          );
                        }
                        const opened =
                          identity ?? (await openKey(await parseKeyFile(text), passphrase));
                        setIdentity(opened);
                        await encrypted.openFor(note.path, note.content, opened);
                      }}
                    />
                  ) : (
                    <UnlockPanel
                      key={note.id}
                      noteTitle={note.path}
                      onUnlock={(passphrase) => encrypted.open(note.path, note.content, passphrase)}
                    />
                  )
                ) : note && explaining ? (
                  <ExplainBack
                    key={note.id}
                    title={title}
                    content={opened ? opened.body : note.content}
                    onClose={() => setExplainingPath(null)}
                  />
                ) : note ? (
                  <div
                    lang={language ?? undefined}
                    data-lecture={lecture ? "" : undefined}
                    className="contents"
                  >
                    <MarkdownEditor
                      key={opened ? `${note.id}:unlocked` : `${note.id}:${replacements}`}
                      readOnly={noteLocked}
                      extraActions={editorExtras}
                      onExtraAction={runEditorAction}
                      slashTools={slashTools}
                      onBlocks={setBlocks}
                      runActionRef={blockRunner}
                      value={opened ? opened.body : note.content}
                      onChange={
                        opened
                          ? (text: string) => encrypted.save(note.path, text)
                          : notebook.saveNote
                      }
                      {...(opened ? {} : { onProperties: takeProperties })}
                      mode={mode}
                      theme={theme}
                      onCursorChange={setCursor}
                      revealLine={reveal && reveal.path === note.path ? reveal.line : followLine}
                      images={images}
                      links={linkBridge}
                      canvas={canvasBridge}
                      {...(readingBridge ? { reading: readingBridge } : {})}
                      {...(courseBridge ? { course: courseBridge } : {})}
                      deck={deckBridge}
                      claims={claimBridge}
                      {...(spellingBridge ? { spelling: spellingBridge } : {})}
                      {...(glossaryBridge && !longNote ? { glossary: glossaryBridge } : {})}
                      liveCode={liveCodeBridge}
                      runner={runBridge}
                      query={queryBridge}
                      savePicture={saveDiagram}
                      {...(flashcardBridge ? { flashcards: flashcardBridge } : {})}
                      imageDestination={
                        workspace && !workspace.isLocal
                          ? `Committed to ${workspace.repo.owner}/${workspace.repo.repo}`
                          : "Saved to assets/ on this device"
                      }
                      hideModeSwitcher
                      placeholder="Type / for headings, lists, tables and diagrams…"
                      className="min-h-0 flex-1"
                    />
                  </div>
                ) : notebookLoading ? (
                  <NotebookLoading
                    label={
                      notebookLoading && workspace && !workspace.isLocal
                        ? `Loading ${workspace.repo.repo} from GitHub…`
                        : "Loading your notebook…"
                    }
                  />
                ) : (
                  <EmptyState
                    onCreate={() => handleCreate("")}
                    onHelp={() => setDialog("help")}
                    onSample={() => void openSample()}
                    hasNotes={notebook.tree.length > 0}
                  />
                )}
              </div>
              {note && checkingClaims && !explaining && (!sealed || opened) && (
                <ClaimsBar
                  index={supportIndex}
                  content={opened ? opened.body : (settledNote?.content ?? note.content)}
                  path={note.path}
                  onGo={(line) => setReveal({ path: note.path, line })}
                  onOpen={(path, line) => {
                    void notebook.openNote(path);
                    setReveal({ path, line });
                  }}
                  onStop={() => toggleClaims(note.path)}
                />
              )}
            </main>
          )}

          {/*
          The reader, beside the note.

          Its own panel rather than a dialog over the editor, because the whole
          point is to have both at once: a dialog would mean reading a
          paragraph, dismissing the document, writing about it, and reopening
          it — which is the workflow people use two windows to avoid.

          It takes the properties panel's place at this width rather than
          squeezing a third column in. Three columns of content on a laptop
          leaves the note about forty characters wide, which is not a width
          anybody writes at. Below `lg` it covers the window instead: a
          document page beside a note on a phone is two unreadable columns.

          One element, switched by class, and not two rendered at different
          breakpoints. Two would both mount — Tailwind's `hidden` hides a
          component, it does not stop it existing — so every page of the
          document would be parsed, laid out and drawn to a canvas twice, and
          the copy nobody can see would win half the races for the scroll
          container that `goToPage` looks up by selector.
        */}
          {readingBeside && (
            <ColumnResizer
              label="Reader"
              width={readerWidth}
              min={COLUMNS.reader.min}
              max={COLUMNS.reader.max}
              side="right"
              onChange={setReaderWidth}
              onReset={resetReaderWidth}
              className="hidden lg:block"
            />
          )}

          {readingBeside && (
            <div
              className="fl-panel fixed inset-2 z-40 flex overflow-hidden shadow-[var(--fl-shadow-lg)] lg:static lg:z-auto lg:w-[var(--fl-col)] lg:max-w-[70vw] lg:shrink-0 lg:shadow-none"
              style={{ "--fl-col": `${readerWidth}px` } as React.CSSProperties}
            >
              {readerPane("panel")}
            </div>
          )}

          {/* ── The column beside the note ──────────────────────────────────
          One column, three things in it — the note's details, the
          conversation about it, and the assistant — switched by the tabs at
          its top. Below 1200px it slides over the document like the file tree:
          a chat column and a note side by side on a phone is two columns of
          neither. */}
          {sideShown && (
            <ColumnResizer
              label="Side panel"
              width={panelWidth}
              min={COLUMNS.panel.min}
              max={COLUMNS.panel.max}
              side="right"
              onChange={setPanelWidth}
              onReset={resetPanelWidth}
              className="hidden min-[1200px]:block"
            />
          )}

          {sideShown && (
            <div
              className={`fl-panel flex-col min-[1200px]:w-[var(--fl-col)] ${
                drawer === "side"
                  ? "fixed inset-y-2 right-2 z-40 flex w-[min(23rem,92vw)] shadow-[var(--fl-shadow-lg)] min-[1200px]:static min-[1200px]:z-auto min-[1200px]:shadow-none"
                  : "hidden min-[1200px]:flex"
              }`}
              style={{ "--fl-col": `${panelWidth}px` } as React.CSSProperties}
            >
              <SidePanelTabs
                view={sideView}
                onChange={(view) => {
                  setSideReturn("note");
                  setSideView(view);
                }}
                unread={conversation.unread}
              />

              {sideView === "note" && (
                <div
                  role="tabpanel"
                  id="side-panel-note"
                  aria-labelledby="side-tab-note"
                  className="flex min-h-0 flex-1"
                >
                  <EditorRightPanel
                    collapsed={false}
                    onToggle={hideSide}
                    note={note}
                    workspace={workspace}
                    locked={noteLocked || sealed}
                    encrypted={sealed}
                    resurfaced={resurfaced}
                    onOpenNote={(path) => {
                      setDrawer(null);
                      notebook.openNote(path);
                    }}
                    onFrontmatterChange={notebook.updateFrontmatter}
                    onRewrite={notebook.saveNote}
                    onExport={() => {
                      setDrawer(null);
                      setDialog("export");
                    }}
                    onShowHistory={() => {
                      setDrawer(null);
                      setDialog("history");
                    }}
                    onReview={
                      workspace && !workspace.isLocal
                        ? () => {
                            setDrawer(null);
                            setDialog("review");
                          }
                        : undefined
                    }
                    onLinkFile={
                      workspace && !workspace.isLocal
                        ? () => {
                            setDrawer(null);
                            setDialog("link-file");
                          }
                        : undefined
                    }
                    onOpenFile={
                      workspace && !workspace.isLocal
                        ? (target) => {
                            setDrawer(null);
                            setViewingFile(target);
                          }
                        : undefined
                    }
                    onCapture={
                      user
                        ? () => {
                            setDrawer(null);
                            setDialog("capture");
                          }
                        : undefined
                    }
                    onPublish={
                      workspace && !workspace.isLocal
                        ? () => {
                            setDrawer(null);
                            setDialog("publish");
                          }
                        : undefined
                    }
                    published={publishedNote}
                    syncMode={notebook.syncPreference.mode}
                    onSyncNow={() => void saveEverything()}
                    assetUrls={notebook.assetUrls}
                    links={{
                      ready: links.ready,
                      backlinks: note ? links.backlinksFor(note.path) : [],
                      outgoing: note ? links.outgoingFor(note.path) : [],
                      titleFor: links.titleFor,
                      onOpen: notebook.openNote,
                      onCreate: createLinked,
                    }}
                  />
                </div>
              )}

              {sideView === "chat" && (
                <div
                  role="tabpanel"
                  id="side-panel-chat"
                  aria-labelledby="side-tab-chat"
                  className="flex min-h-0 flex-1"
                >
                  <ConversationPanel
                    unavailable={conversationUnavailable}
                    repoName={
                      workspace && !workspace.isLocal
                        ? `${workspace.repo.owner}/${workspace.repo.repo}`
                        : null
                    }
                    state={conversation.state}
                    sending={conversation.sending}
                    send={conversation.send}
                    setAnswer={conversation.setAnswer}
                    refresh={conversation.refresh}
                    onClose={hideSide}
                    onOpenLounge={conversationTarget ? () => setDialog("lounge") : undefined}
                    onSaveAsNote={setSavingThread}
                    links={threadLinks}
                    notify={notify}
                    passages={conversation.passages}
                    passageUnread={conversation.passageUnread}
                    passageStatus={(quote) =>
                      note ? passageStatus(note.content, quote) : "changed"
                    }
                    onOpenPassage={(thread) => {
                      lounge.select(thread.number);
                      setDialog("lounge");
                    }}
                    onShowPassage={(quote) => {
                      const range = canvasElement ? findQuoteRange(canvasElement, quote) : null;
                      if (!range) {
                        setNotice(
                          "Those words are not on the page — switch view, or they were changed.",
                        );
                        return;
                      }
                      const selection = window.getSelection();
                      selection?.removeAllRanges();
                      selection?.addRange(range);
                      const element =
                        range.startContainer instanceof Element
                          ? range.startContainer
                          : range.startContainer.parentElement;
                      element?.scrollIntoView({ block: "center", behavior: gently() });
                    }}
                    pendingPassage={passageToAsk}
                    onCancelPassage={() => setPendingPassage(null)}
                    sendPassage={conversation.sendPassage}
                  />
                </div>
              )}

              {/* Kept mounted once opened, so switching to the note's details
              and back does not throw away the conversation with the model. */}
              {assistantMounted && (
                <div
                  role="tabpanel"
                  id="side-panel-assistant"
                  aria-labelledby="side-tab-assistant"
                  hidden={sideView !== "assistant"}
                  className={sideView === "assistant" ? "flex min-h-0 flex-1" : undefined}
                >
                  <AssistantPanel
                    note={note ? { title, content: note.content, path: note.path } : null}
                    onShowReceipts={() => setDialog("receipts")}
                    onClose={hideSide}
                    onInsert={
                      note && !noteLocked && !sealed
                        ? (markdown) => {
                            const current = notebook.note;
                            if (!current) return;
                            // Appended, like every other thing that arrives from
                            // outside the editor: the editor owns the selection, and
                            // this panel has had focus for the length of a
                            // conversation.
                            const separator = current.content.endsWith("\n") ? "" : "\n";
                            void notebook.saveNote(`${current.content}${separator}\n${markdown}\n`);
                            setNotice("Added to the end of this note.");
                          }
                        : undefined
                    }
                    onReplace={
                      note && !noteLocked && !sealed
                        ? (markdown) => {
                            const current = notebook.note;
                            if (!current) return;
                            // Safe to do without asking: the previous text is one
                            // ⌘Z away in the editor, and every save is a commit, so
                            // the version replaced is still in the note's history.
                            void notebook.saveNote(`${markdown.trim()}\n`);
                            setNotice("Note replaced. ⌘Z puts it back.");
                          }
                        : undefined
                    }
                    /* Why, rather than a pair of buttons that quietly are not there. */
                    cannotWrite={
                      !note
                        ? "Open a note to put answers into it."
                        : sealed
                          ? "This note is encrypted, so answers cannot be added to it."
                          : noteLocked
                            ? "This note is locked. Unlock it — ⌘⇧L — to add answers to it."
                            : undefined
                    }
                  />
                </div>
              )}
            </div>
          )}
        </div>

        {!focusMode && (
          <EditorStatusBar
            locked={noteLocked}
            dueCards={dueCount}
            onStudy={() => openFlashcards("all")}
            onSwitchBranch={notebook.switchBranch}
            onPropose={() => setDialog("propose")}
            sync={notebook.sync}
            unsaved={notebook.unsaved.length}
            sessionExpired={notebook.sessionExpired}
            workspace={workspace}
            notePath={note?.path ?? null}
            localFile={note ? localFiles.fileFor(note.path) : null}
            cursor={cursor}
            words={words}
            checksPaused={longNote && (spellingOn || glossaryOn)}
            syncPreference={notebook.syncPreference}
            onSyncModeChange={notebook.setSyncMode}
            onSyncNow={() => void retrySync()}
            onShowConflicts={() => setConflictsDismissed(false)}
            onSignIn={signInAgain}
            onDiscardChange={(id) => void notebook.discardChange(id)}
            onShrinkChange={notebook.shrinkChange}
            onLocateChange={(path) => void locateUnsynced(path)}
          />
        )}

        {/* ── Dialogs ────────────────────────────────────────────────────── */}
        {openDialog === "export" && note && (
          <ExportDialog
            note={note}
            sealed={sealed}
            readable={
              opened ? { ...note, content: opened.body, frontmatter: opened.frontmatter } : null
            }
            workspace={workspace}
            assetUrls={notebook.assetUrls}
            loadAllNotes={notebook.allNotes}
            onClose={() => setDialog(null)}
          />
        )}

        {touring && !dialog && !prompt && (
          <Walkthrough
            steps={walkthroughSteps({
              local: workspace?.isLocal ?? true,
              touch: window.matchMedia?.("(hover: none)").matches ?? false,
            })}
            onClose={closeTour}
          />
        )}

        {openDialog === "help" && (
          <HelpDialog
            onClose={() => setDialog(null)}
            onTakeTour={() => {
              setDialog(null);
              startTour();
            }}
            user={user}
            workspace={workspace}
            githubAvailable={notebook.session?.githubAvailable ?? false}
            onSignIn={signIn}
            onConnectRepo={() => setDialog("connect")}
            onConnectAssistant={() => setDialog("connect-assistant")}
          />
        )}

        {(openDialog === "history" || openDialog === "replay" || openDialog === "blame") &&
          note &&
          workspace &&
          !workspace.isLocal && (
            <HistoryDialog
              note={note}
              workspace={workspace}
              initialTab={openDialog === "history" ? "changes" : openDialog}
              onClose={() => setDialog(null)}
              onRestore={notebook.saveNote}
              resolveImageSrc={images.resolve}
            />
          )}

        {openDialog === "review" && note && workspace && !workspace.isLocal && (
          <Dialog
            title="Review &amp; merge"
            subtitle={`${note.path} · ${workspace.repo.owner}/${workspace.repo.repo} · ${workspace.repo.branch}`}
            onClose={() => setDialog(null)}
            wide
          >
            <ReviewPanel
              owner={workspace.repo.owner}
              repo={workspace.repo.repo}
              branch={workspace.repo.branch}
              path={note.path}
              content={serializeDocument(note.content, note.frontmatter)}
              onMerged={(base) => {
                // Back to the branch the work just landed on; staying on a
                // merged branch is how the next edit opens a second request
                // against a branch nobody is looking at any more.
                setDialog(null);
                void notebook.switchBranch(base);
              }}
            />
          </Dialog>
        )}

        {/* Every rendered surface at once — the preview, the rich-text editor,
          the file viewer, a revision being compared — because a link is a link
          in all of them and which one is on screen is the reader's choice.
          Signed out it still names the host and the address; only the page's
          own title needs a session to fetch. */}
        <LinkHoverCard within=".fl-prose, .ProseMirror" canRead={Boolean(user)} />

        {viewingFile && workspace && !workspace.isLocal && (
          <RepoFileDialog
            target={viewingFile}
            repo={workspace.repo}
            onClose={() => setViewingFile(null)}
          />
        )}

        {openDialog === "link-file" && workspace && !workspace.isLocal && (
          <LinkFileDialog
            workspace={workspace}
            onClose={() => setDialog(null)}
            onInsert={(link) => {
              const current = notebook.note;
              if (!current) return;
              // The write would be refused upstream anyway; saying so is the
              // difference between a lock and a button that does nothing.
              if (noteLocked) {
                setNotice("This note is locked. Unlock it — ⌘⇧L — to add to it.");
                return;
              }
              // Appended rather than inserted at the caret: the editor owns the
              // selection and this dialog has taken focus away from it.
              const separator = current.content.endsWith("\n") ? "" : "\n";
              void notebook.saveNote(`${current.content}${separator}\n${link}\n`);
              setNotice("Link added to the end of this note.");
            }}
          />
        )}

        {openDialog === "capture" && user && (
          <CaptureDialog
            onClose={() => setDialog(null)}
            onInsert={async (markdown) => {
              const current = notebook.note;
              if (!current) return;
              if (noteLocked) {
                setNotice("This note is locked. Unlock it — ⌘⇧L — to add a source to it.");
                return;
              }
              const separator = current.content.endsWith("\n") ? "" : "\n";
              await notebook.saveNote(`${current.content}${separator}\n${markdown}\n`);
              setNotice("Source added to the end of this note.");
            }}
          />
        )}

        {showConflicts && (
          <ConflictDialog
            conflicts={conflicts}
            onResolve={notebook.resolveConflict}
            onClose={() => setConflictsDismissed(true)}
          />
        )}

        {prompt && <PromptDialog request={prompt} onClose={() => setPrompt(null)} />}

        {openDialog === "changes-of-mind" && note && (
          <ChangesOfMindDialog
            reversals={openReversals}
            onClose={() => setDialog(null)}
            onDismiss={settleReversal}
            onRecord={(reversal, reason) => {
              const latest = notebook.note;
              if (!latest || latest.path !== note.path) return;
              settleReversal(reversal);
              notebook.saveNote(
                withReason(latest.content, reversal, reason, dateStamp(new Date())),
              );
              setNotice("Reason recorded under “Why I changed my mind”.");
            }}
          />
        )}

        {openDialog === "encrypt-for-people" && note && (
          <ShareEncryptDialog
            me={keyName}
            known={knownKeys}
            identity={identity}
            loadKey={loadKey}
            saveKey={saveMyKey}
            onIdentity={setIdentity}
            noteTitle={title}
            folder={note.path.includes("/") ? note.path.slice(0, note.path.lastIndexOf("/")) : null}
            initialReaders={folderRule?.readers ?? []}
            onEncrypt={async (readers, scope) => {
              pin(readers);
              const current = opened ?? {
                body: note.content,
                frontmatter: note.frontmatter,
              };
              if (
                !(await encrypted.encryptFor(note.path, current.body, current.frontmatter, readers))
              ) {
                throw new Error("The note could not be saved.");
              }
              if (scope === "note") {
                setNotice(`Encrypted for ${readers.map((reader) => reader.name).join(", ")}.`);
                return "note";
              }
              const folder = note.path.slice(0, note.path.lastIndexOf("/"));
              const rules = {
                ...encryptedFolders,
                [folder]: readers.map((reader) => reader.name),
              };
              await notebook.writeFile(ENCRYPTED_FOLDERS_PATH, formatFolderRules(rules));
              setEncryptedFolders(rules);
              let count = 1;
              for (const entry of await notebook.allNotes()) {
                if (
                  entry.path === note.path ||
                  !entry.path.startsWith(`${folder}/`) ||
                  !isMarkdown(entry.path) ||
                  isEncrypted(entry.content)
                ) {
                  continue;
                }
                const { envelope } = await sealShared(
                  serializeDocument(entry.content, entry.frontmatter),
                  readers,
                );
                if (await notebook.writeDocument(entry.path, envelope, {})) count += 1;
              }
              setNotice(
                `Encrypted ${count} ${count === 1 ? "note" : "notes"} in ${folder}/ for ${readers
                  .map((reader) => reader.name)
                  .join(", ")}. New notes there will offer the same.`,
              );
              return "folder";
            }}
            onClose={() => setDialog(null)}
          />
        )}

        {openDialog === "switch" && workspace && !workspace.isLocal && (
          <SwitchDialog
            repo={workspace.repo}
            folders={collectFolders(notebook.tree).filter((path) => !isTemplatePath(`${path}/`))}
            onClose={() => setDialog(null)}
          />
        )}

        {openDialog === "lineage" && note && (
          <LineageDialog
            note={{
              path: note.path,
              title,
              content: note.content,
              created:
                typeof note.frontmatter.created === "string" ? note.frontmatter.created : null,
            }}
            loadNotes={async () =>
              (await notebook.allNotes())
                .filter((entry) => isMarkdown(entry.path) && !isTemplatePath(entry.path))
                .map((entry) => ({
                  path: entry.path,
                  title: deriveTitle(entry.content, entry.frontmatter.title, entry.path),
                  content: entry.content,
                  created:
                    typeof entry.frontmatter.created === "string"
                      ? entry.frontmatter.created
                      : null,
                }))
            }
            linksTo={uniqueLinks(
              (links.graph.outgoing.get(note.path) ?? []).flatMap((ref) =>
                ref.to ? [ref.to] : [],
              ),
            )}
            linkedFrom={uniqueLinks(
              (links.graph.backlinks.get(note.path) ?? []).map((ref) => ref.from),
            )}
            onOpenNote={(path) => {
              setDialog(null);
              notebook.openNote(path);
            }}
            onClose={() => setDialog(null)}
          />
        )}

        {openDialog === "lounge" && workspace && !workspace.isLocal && (
          <LoungeDialog
            lounge={lounge}
            repoName={`${workspace.repo.owner}/${workspace.repo.repo}`}
            onClose={() => setDialog(null)}
            onOpenNote={(path) => {
              setDialog(null);
              void notebook.openNote(path);
            }}
            onSaveAsNote={(discussion) => {
              setDialog(null);
              setSavingThread(discussion);
            }}
            links={threadLinks}
            notify={notify}
          />
        )}

        {conversationTarget && !focusMode && (
          <DiscussSelection
            root={canvasElement}
            onDiscuss={(quote) => {
              if (!notePath) return;
              setPendingPassage({ path: notePath, quote });
              showSide("chat");
            }}
          />
        )}

        {savingThread && (
          <SaveThreadDialog
            discussion={savingThread}
            ai={cardWriter ? { name: cardWriter.name } : null}
            onSave={(withSummary) => saveThreadAsNote(savingThread, withSummary)}
            onClose={() => setSavingThread(null)}
          />
        )}

        {openDialog === "receipts" && (
          <ReceiptsDialog
            savedTo={
              workspace && !workspace.isLocal
                ? `${workspace.repo.owner}/${workspace.repo.repo}`
                : null
            }
            onClose={() => setDialog(null)}
            onOpenNote={(path) => {
              setDialog(null);
              notebook.openNote(path);
            }}
          />
        )}

        {openDialog === "then-and-now" && note && workspace && !workspace.isLocal && (
          <ThenAndNowDialog
            title={title}
            now={serializeDocument(note.content, note.frontmatter)}
            onClose={() => setDialog(null)}
            loadHistory={() => listNoteHistory(workspace.repo, note.path, 100)}
            readAt={(sha) => readNoteAtCommit(workspace.repo, note.path, sha)}
          />
        )}

        {presenting && note && !sealed && (
          <PresentMode
            title={title}
            markdown={note.content}
            onClose={() => setPresenting(false)}
            resolveImageSrc={images.resolve}
            links={linkBridge}
          />
        )}

        {paletteOpen && (
          <CommandPalette
            onClose={() => setPaletteOpen(false)}
            tree={notebook.tree}
            openNotes={notebook.openNotes}
            workspace={workspace}
            loadNotes={notebook.allNotes}
            onOpenNote={(path) =>
              isCanvasPath(path) ? setCanvasPath(path) : notebook.openNote(path)
            }
            // A notebook with no repository has no documents to reach: nothing
            // could have been read from one, and a result that opened nothing
            // would be worse than no result.
            {...(nearbyNotes ? { nearby: nearbyNotes } : {})}
            documents={workspace && !workspace.isLocal ? documentTexts : []}
            onOpenDocument={(path, page) => openRepoPdf(path, `page=${page}`)}
            commands={commands}
          />
        )}

        {openDialog === "borrow" && note && workspace && !workspace.isLocal && (
          <BorrowDialog
            onClose={() => setDialog(null)}
            loadTree={async (owner, repo, branch) => {
              const params = new URLSearchParams({ owner, repo, branch });
              const response = await fetch(`/api/gh/tree?${params.toString()}`);
              if (!response.ok) {
                throw new Error(
                  "That notebook could not be read. It may be private, or not exist.",
                );
              }
              const { tree } = (await response.json()) as { tree: TreeNode[] };
              return tree;
            }}
            onBorrow={(link) => {
              setDialog(null);
              // At the end of the note, like a cited passage: the caret has not
              // been in the editor since the dialog opened, so its last recorded
              // position is wherever it was several minutes ago.
              const { text } = insertionFor(note.content, note.content.length, link);
              void notebook.saveNote(text);
              setNotice("Borrowed. The link reads their note from their repository.");
            }}
          />
        )}

        {openDialog === "document-versions" && workspace && !workspace.isLocal && readerPath && (
          <DocumentVersionsDialog
            onClose={() => setDialog(null)}
            workspace={workspace}
            path={readerPath}
            // The pages this notebook has an opinion about: what it quotes, and
            // what it has marked.
            cited={[
              ...new Set([
                ...(pdfMentions ?? []).flatMap((mention) => (mention.page ? [mention.page] : [])),
                ...highlights.map((held) => held.page),
              ]),
            ]}
            onGoToPage={(page) => {
              setDialog(null);
              requestPage(page);
            }}
          />
        )}

        {openDialog === "experiment-compare" && workspace && !workspace.isLocal && experiment && (
          <ExperimentCompareDialog
            onClose={() => setDialog(null)}
            owner={workspace.repo.owner}
            repo={workspace.repo.repo}
            base={experiment.base}
            head={workspace.repo.branch}
            slug={experiment.slug}
          />
        )}

        {openDialog === "suggestions" && workspace && !workspace.isLocal && (
          <SuggestionsDialog
            onClose={() => setDialog(null)}
            repo={workspace.repo}
            onAccepted={() => void notebook.pullRemote()}
          />
        )}

        {openDialog === "notebook-replay" && workspace && !workspace.isLocal && (
          <NotebookReplayDialog
            onClose={() => setDialog(null)}
            repo={workspace.repo}
            onOpenNote={(path) => {
              setDialog(null);
              notebook.openNote(path);
            }}
          />
        )}

        {openDialog === "time-machine" && workspace && !workspace.isLocal && (
          <TimeMachineDialog onClose={() => setDialog(null)} repo={workspace.repo} />
        )}

        {openDialog === "freshness" && workspace && (
          <FreshnessDialog
            onClose={() => setDialog(null)}
            loadNotes={async () =>
              (await notebook.allNotes()).map((entry) => ({
                path: entry.path,
                content: entry.content,
                updatedAt: entry.updatedAt,
                frontmatterTitle: entry.frontmatter.title,
              }))
            }
            loadFiles={knownFiles}
            onOpenNote={(path) => {
              setDialog(null);
              notebook.openNote(path);
            }}
            workspaceId={workspace.id}
          />
        )}

        {openDialog === "connect-assistant" && (
          <ConnectAssistantDialog onClose={() => setDialog(null)} />
        )}

        {openDialog === "settings" && (
          <SettingsDialog
            onClose={() => setDialog(null)}
            spelling={{ on: spellingOn, toggle: toggleSpelling }}
            glossary={{ on: glossaryOn, toggle: toggleGlossary }}
            pdf={{
              placement: pdfPlacement,
              options: PLACEMENTS,
              choose: (value) => writePdfPlacement(value as PdfPlacement),
              following,
              setFollowing: writeFollow,
            }}
            folders={collectFolders(notebook.tree)}
            {...(workspace && !workspace.isLocal ? { kept: notebook.kept } : {})}
            onErase={() => {
              setDialog(null);
              void commands.find((command) => command.id === "erase-local")?.run();
            }}
          />
        )}

        {openDialog === "tools" && (
          <ToolsDialog
            commands={commands.filter((command) => command.id !== "tools")}
            onClose={() => setDialog(null)}
          />
        )}

        {openDialog === "import" && workspace && (
          <ImportDialog
            onClose={() => setDialog(null)}
            taken={takenPaths}
            initialFolder={currentFolder}
            folders={collectFolders(notebook.tree)}
            repositories={notebook.workspaces.map((entry) => ({
              id: entry.id,
              label: entry.name,
              detail: entry.isLocal
                ? "This device only"
                : `${entry.repo.owner}/${entry.repo.repo} · ${entry.repo.branch}`,
            }))}
            repository={workspace.id}
            onChooseRepository={(id) => {
              const next = notebook.workspaces.find((entry) => entry.id === id);
              if (next) notebook.switchWorkspace(next);
            }}
            ready={notebook.treeFor === workspace.id}
            onImport={(plan, watch) =>
              notebook.importDocuments(
                plan.notes.map((entry) => ({ path: entry.path, raw: entry.content })),
                plan.assets.map((entry) => ({ path: entry.path, file: entry.file })),
                watch,
              )
            }
            onUsePlaces={(places) => {
              if (places.templates) setNoteFolder("templates", places.templates);
              if (places.journal) setNoteFolder("journal", places.journal);
            }}
            onOpenNote={(path) => {
              setDialog(null);
              notebook.openNote(path);
            }}
          />
        )}

        {openDialog === "voice" && note && !sealed && (
          <VoiceNoteDialog
            onClose={() => setDialog(null)}
            onSave={async (file, seconds, transcript) => {
              const current = notebook.note;
              if (!current) throw new Error("Open a note to add the recording to.");
              if (noteLocked) {
                throw new Error("This note is locked. Unlock it — ⌘⇧L — to add a recording.");
              }
              const src = await images.upload!(file);
              const markdown = voiceNoteMarkdown({
                src,
                seconds,
                recordedAt: new Date(),
                transcript,
              });
              const separator = current.content.endsWith("\n") ? "" : "\n";
              await notebook.saveNote(`${current.content}${separator}\n${markdown}`);
              setDialog(null);
              setNotice("Voice note added to the end of this note.");
            }}
          />
        )}

        {openDialog === "encrypt" && note && !sealed && (
          <EncryptDialog
            noteTitle={title || note.path}
            notePath={note.path}
            onEncrypt={encryptCurrent}
            onClose={() => setDialog(null)}
          />
        )}

        {openDialog === "change-passphrase" && note && opened && (
          <EncryptDialog
            changing
            noteTitle={opened.frontmatter.title?.toString() || note.path}
            notePath={note.path}
            onEncrypt={async (passphrase) => {
              if (!(await encrypted.changePassphrase(note.path, passphrase))) {
                throw new Error("The note could not be written. It may be locked on this device.");
              }
              setDialog(null);
              setNotice(`${note.path} now opens with the new passphrase.`);
            }}
            onClose={() => setDialog(null)}
          />
        )}

        {openDialog === "mind" && workspace && (
          <MindDialog
            onClose={() => setDialog(null)}
            {...(user ? { loadSaved: loadSavedItems } : {})}
            loadNotes={async () =>
              (await notebook.allNotes()).map((entry) => ({
                path: entry.path,
                title: deriveTitle(entry.content, entry.frontmatter.title, entry.path),
                content: entry.content,
                frontmatter: entry.frontmatter,
              }))
            }
            onOpenNote={(path) => {
              // A save from the saves repository is a file on GitHub, not a
              // note in this notebook.
              if (isSavedOnGitHub(path)) {
                window.open(path, "_blank", "noopener,noreferrer");
                return;
              }
              setDialog(null);
              notebook.openNote(path);
            }}
            onCopyBookmarklet={() => {
              void copyBookmarklet();
            }}
          />
        )}

        {incomingSave && answeredSave !== saveKey && workspace && (
          <SaveDialog
            request={incomingSave}
            existing={earlierSave?.key === saveKey ? earlierSave : null}
            onSave={async (request) => {
              if (request.kind === "highlight") {
                const earlier = findSaved(await notebook.allNotes(), request);
                if (earlier) {
                  const written = await notebook.upsertNote(earlier.path, (content) =>
                    appendHighlight(content ?? "", request.text),
                  );
                  if (written === null) throw new Error("The highlight could not be saved.");
                  setNotice(`Added to ${earlier.path}`);
                  answerSave();
                  return;
                }
              }
              const made = inboxNote(request, new Date());
              const created = await notebook.createNote(
                made.title,
                INBOX_FOLDER,
                made.content,
                made.frontmatter,
              );
              if (!created) throw new Error("There is no notebook open to save into.");
              track("note_created", { source: "web_clip" });
              setNotice(`Saved to ${created.path}`);
              answerSave();
            }}
            onClose={answerSave}
            onOpenExisting={(path) => {
              answerSave();
              notebook.openNote(path);
            }}
          />
        )}

        {canvasPath && workspace && (
          <CanvasDialog
            key={canvasPath}
            path={canvasPath}
            onClose={() => setCanvasPath(null)}
            load={() => notebook.readNote(canvasPath)}
            save={async (text) => {
              const written = await notebook.writeFile(canvasPath, text);
              if (!written) throw new Error("The canvas could not be saved.");
            }}
            notes={canvasNotes}
            onOpenNote={(path) => notebook.openNote(path)}
          />
        )}

        {openDialog === "ask" && workspace && (
          <AskDialog
            onClose={() => setDialog(null)}
            loadNotes={async () =>
              (await notebook.allNotes())
                .filter((entry) => isMarkdown(entry.path))
                .map((entry) => ({
                  path: entry.path,
                  title: deriveTitle(entry.content, entry.frontmatter.title, entry.path),
                  content: entry.content,
                }))
            }
            onOpen={(path, line) => {
              setDialog(null);
              setReveal({ path, line });
              notebook.openNote(path);
            }}
          />
        )}

        {openDialog === "ocr" && (
          <OcrDialog
            onClose={() => setDialog(null)}
            onAdd={async (text, picture) => {
              const current = notebook.note;
              if (!current) throw new Error("Open a note to add the text to.");
              if (noteLocked) {
                throw new Error("This note is locked. Unlock it — ⌘⇧L — to add text.");
              }
              const image =
                picture && images.upload ? `![](${await images.upload(picture)})\n\n` : "";
              const separator = current.content.endsWith("\n") ? "" : "\n";
              await notebook.saveNote(`${current.content}${separator}\n${image}${text}\n`);
              setDialog(null);
              setNotice(
                picture && images.upload
                  ? "The picture and its text were added to the end of this note."
                  : "The text was added to the end of this note.",
              );
            }}
          />
        )}

        {openDialog === "following" && workspace && (
          <FollowingDialog
            onClose={() => setDialog(null)}
            signedIn={Boolean(user)}
            following={followedNotebooks.list}
            onFollow={async (owner, name) => {
              let summary;
              try {
                summary = await describeRepo(owner, name);
              } catch {
                throw new Error(`There is no notebook at ${owner}/${name} that you can read.`);
              }
              const followed = { owner, repo: name, label: summary.fullName };
              if (followedNotebooks.path) {
                await notebook.rewriteNote(followedNotebooks.path, (content) =>
                  withFollowed(content, followed),
                );
              } else {
                const created = await notebook.createNote(
                  "Following",
                  "",
                  withFollowed(followingNote(), followed),
                );
                if (!created) throw new Error("following.md could not be created.");
              }
              await readFollowing();
            }}
            onUnfollow={async (followed) => {
              if (!followedNotebooks.path) return;
              await notebook.rewriteNote(followedNotebooks.path, (content) =>
                withoutFollowed(content, followed),
              );
              await readFollowing();
            }}
            since={(followed) => seenSince(readSeen(workspace.id), followed, new Date())}
            onCaughtUp={(followed) =>
              markSeen(workspace.id, followed, new Date().toISOString().replace(/\.\d+Z$/, "Z"))
            }
            loadChanges={async (followed, from) =>
              listChangesSince(
                {
                  owner: followed.owner,
                  repo: followed.repo,
                  branch: await defaultBranchOf(`${followed.owner}/${followed.repo}`),
                  directory: "",
                },
                from,
              )
            }
            readAt={async (followed, path, sha) =>
              (await readRepoFile({ owner: followed.owner, repo: followed.repo, ref: sha, path }))
                ?.content ?? null
            }
            onCopy={async (markdown) => {
              const current = notebook.note;
              if (!current) throw new Error("Open one of your notes to add it to.");
              if (noteLocked) throw new Error("Your note is locked — ⌘⇧L to unlock it.");
              const separator = current.content.endsWith("\n") ? "" : "\n";
              await notebook.saveNote(`${current.content}${separator}\n${markdown}`);
              return deriveTitle(current.content, current.frontmatter.title, current.path);
            }}
          />
        )}

        {studyRoom && note && (
          <StudyRoomDialog
            key={studyRoom}
            onClose={() => setStudyRoom(null)}
            repo={studyRoom}
            signedIn={Boolean(user)}
            load={() => {
              const [owner = "", name = ""] = studyRoom.split("/");
              return readStudyRoom(owner, name);
            }}
            progress={async () => {
              // This deck's cards are the ones in this note; how well each is
              // known comes from the notebook's flashcard schedule, and the week
              // and streak from its study log.
              const entries = await notebook.allNotes();
              const read = (path: string) =>
                entries.find((entry) => entry.path === path)?.content ?? null;
              const cards = findCards(note.path, title, note.content);
              const schedule = parseSchedule(read(SCHEDULE_PATH));
              const log = parseLog(read(STUDY_LOG_PATH));
              const today = dateStamp(new Date());
              return {
                week: thisWeek(log, today),
                streak: streak(log, today),
                mastered: cards.filter((card) => (schedule.get(card.id)?.interval ?? 0) >= 21)
                  .length,
                cards: cards.length,
                on: today,
              };
            }}
            share={async (progress) => {
              const [owner = "", name = ""] = studyRoom.split("/");
              await shareStudyProgress({ owner, repo: name, deck: title || studyRoom, progress });
            }}
          />
        )}

        {openDialog === "book-quote" && (
          <BookQuoteDialog
            onClose={() => setDialog(null)}
            books={bookList}
            onSave={async ({ book: name, author, page, text }) => {
              const today = dateStamp(new Date());
              const existing = (await notebook.allNotes()).find(
                (entry) =>
                  isBookNote(entry) &&
                  deriveTitle(entry.content, entry.frontmatter.title, entry.path).toLowerCase() ===
                    name.toLowerCase(),
              );
              if (existing) {
                await notebook.rewriteNote(
                  existing.path,
                  (content) => withQuote(content, { text, page, date: today }).content,
                );
                return existing.path;
              }
              const created = await notebook.createNote(
                name,
                BOOKS_FOLDER,
                withQuote(bookNote(name, author), { text, page, date: today }).content,
              );
              if (!created) throw new Error("The book's note could not be created.");
              track("note_created", { source: "book" });
              return created.path;
            }}
          />
        )}

        {openDialog === "exam" && (
          <ExamDialog
            onClose={() => setDialog(null)}
            loadNotes={async () =>
              (await notebook.allNotes())
                .filter(
                  (entry) =>
                    isMarkdown(entry.path) &&
                    !isTemplatePath(entry.path) &&
                    !isEncrypted(entry.content),
                )
                .map((entry) => ({
                  path: entry.path,
                  title: deriveTitle(entry.content, entry.frontmatter.title, entry.path),
                  content: entry.content,
                }))
            }
            onPrint={(sheetTitle, content) => {
              void import("@forkleaf/exporter")
                .then(({ printToPdf }) =>
                  printToPdf({ path: "revision.md", content, frontmatter: {} } as Note, {
                    format: "pdf",
                    title: sheetTitle,
                    includeFrontmatter: false,
                    renderDiagrams: false,
                    theme: "light",
                    sectionPages: true,
                  }),
                )
                .catch(() => setNotice("The sheet could not be sent to the printer."));
            }}
            onSave={async (examName, content) => {
              const parsed = parseDocument(content);
              const created = await notebook.createNote(
                examName,
                EXAM_FOLDER,
                parsed.content.replace(/^\n+/, ""),
                parsed.frontmatter,
              );
              if (!created) return null;
              setNotice(`Saved your results in ${created.path}`);
              track("note_created", { source: "exam" });
              return created.path;
            }}
            onOpen={(path, line) => {
              setDialog(null);
              setReveal({ path, line });
              notebook.openNote(path);
            }}
          />
        )}

        {openDialog === "glossary" && (
          <GlossaryDialog
            onClose={() => setDialog(null)}
            entries={glossary?.entries ?? null}
            underlining={glossaryOn}
            onToggleUnderlining={toggleGlossary}
            onOpen={(path, line) => {
              setDialog(null);
              setReveal({ path, line });
              notebook.openNote(path);
            }}
          />
        )}

        {openDialog === "contradictions" && workspace && (
          <ContradictionsDialog
            onClose={() => setDialog(null)}
            loadNotes={async () =>
              (await notebook.allNotes())
                .filter(
                  (entry) =>
                    isMarkdown(entry.path) &&
                    !isTemplatePath(entry.path) &&
                    !isEncrypted(entry.content),
                )
                .map((entry) => ({
                  path: entry.path,
                  title: deriveTitle(entry.content, entry.frontmatter.title, entry.path),
                  content: entry.content,
                }))
            }
            dismissed={() => readDismissedContradictions(workspace.id)}
            onDismiss={(id) => dismissContradiction(workspace.id, id)}
            onOpen={(path, line) => {
              setDialog(null);
              setReveal({ path, line });
              notebook.openNote(path);
            }}
          />
        )}

        {openDialog === "flashcards" && workspace && (
          <FlashcardsDialog
            onClose={() => setDialog(null)}
            loadCards={async () => cardsInNotes(await notebook.allNotes(), isTemplatePath)}
            autoStart={flashcardsStart}
            resolvePicture={(path, src) =>
              mayLoad(src, remoteChoice)
                ? resolveImageSrc(workspace, path, src, notebook.assetUrls)
                : waitingPicture(src)
            }
            ai={cardWriter}
            readLog={() => notebook.readNote(STUDY_LOG_PATH)}
            onImportDeck={async (name, markdown) => {
              const path = uniquePath(
                `flashcards/${slugifyFilename(name) || "anki"}.md`,
                takenPaths,
              );
              const written = await notebook.upsertNote(path, () => markdown);
              if (written === null) throw new Error("The deck could not be saved.");
              return path;
            }}
            onReviewed={() =>
              void recordReview(notebook, dateStamp(new Date())).catch(() => undefined)
            }
            onConnectAi={() => {
              setDialog(null);
              showSide("assistant");
            }}
            onAddCards={async (path, cards) => {
              const written = await notebook.upsertNote(path, (content) =>
                withCards(content, cards),
              );
              if (written === null) throw new Error("The cards could not be saved.");
            }}
            currentNote={note && !sealed ? { path: note.path, title, content: note.content } : null}
            readSchedule={() => notebook.readNote(SCHEDULE_PATH)}
            writeSchedule={async (content) => {
              const written = await notebook.upsertNote(SCHEDULE_PATH, () => content);
              if (written === null) throw new Error("The schedule could not be written.");
            }}
            onOpenNote={(path) => {
              setDialog(null);
              notebook.openNote(path);
            }}
          />
        )}

        {openDialog === "folder-views" && workspace && (
          <FolderViewsDialog
            onClose={() => setDialog(null)}
            initialView={folderView}
            folders={collectFolders(notebook.tree).filter((path) => !isTemplatePath(`${path}/`))}
            initialFolder={isTemplatePath(`${currentFolder}/`) ? "" : currentFolder}
            loadNotes={async () =>
              (await notebook.allNotes())
                .filter((entry) => isMarkdown(entry.path) && !isTemplatePath(entry.path))
                .map((entry) => ({
                  path: entry.path,
                  title: deriveTitle(entry.content, entry.frontmatter.title, entry.path),
                  frontmatter: entry.frontmatter,
                }))
            }
            onSetProperties={notebook.setNoteProperties}
            onOpenNote={(path) => {
              setDialog(null);
              notebook.openNote(path);
            }}
          />
        )}

        {openDialog === "graph" && (
          <GraphDialog
            onClose={() => setDialog(null)}
            graph={links.graph}
            titleFor={links.titleFor}
            tagsOf={links.tagsByPath}
            ready={links.ready}
            currentPath={note?.path ?? null}
            onOpenNote={(path) => {
              setDialog(null);
              notebook.openNote(path);
            }}
          />
        )}

        {openDialog === "versions" && workspace && note && !sealed && (
          <VersionsDialog
            current={note.content}
            load={() => versionsOf(workspace.id, note.path)}
            onRestore={(content) => {
              setDialog(null);
              if (noteLocked) {
                setNotice("This note is locked against changes. Unlock it first.");
                return;
              }
              // What is replaced becomes a version too, so this can be undone.
              void keepVersion(workspace.id, note.path, note.content)
                .catch(() => undefined)
                .then(() => replaceText(note.path, content))
                .then(() => setNotice("Put back. The text it replaced is in Earlier versions."));
            }}
            onClose={() => setDialog(null)}
            {...(workspace.isLocal ? {} : { onGitHub: () => setDialog("history") })}
          />
        )}

        {openDialog === "read-link" && note && (
          <ReadLinkDialog
            note={{ title, markdown: note.content }}
            onClose={() => setDialog(null)}
          />
        )}

        {openDialog === "hide-parts" && note && (
          <HidePartsDialog
            content={note.content}
            resolve={(src) => images.resolve?.(src) ?? src}
            onSave={(content) => {
              setDialog(null);
              if (content !== note.content) void replaceText(note.path, content);
              setNotice("Saved. Study the hidden parts from Flashcards.");
            }}
            onClose={() => setDialog(null)}
          />
        )}

        {openDialog === "shortcuts" && (
          <ShortcutsDialog
            commands={commands.filter((command) => !command.needs && !command.id.includes(":"))}
            shortcuts={shortcuts}
            onChange={(next) => {
              setShortcuts(next);
              saveShortcuts(next);
            }}
            onClose={() => setDialog(null)}
          />
        )}

        {openDialog === "bibliography" && note && (
          <BibliographyDialog
            {...(signedIn && !hushed ? { lookUp: lookUpReference } : {})}
            onClose={() => setDialog(null)}
            onAdd={(references) => {
              const made = withReferences(note.content, references);
              setDialog(null);
              if (made.content !== note.content) void replaceText(note.path, made.content);
              const absent =
                made.missing.length > 0 ? ` Not in that file: ${made.missing.join(", ")}.` : "";
              setNotice(
                made.cited > 0
                  ? `Added ${made.cited} cited reference${made.cited === 1 ? "" : "s"}.${absent}`
                  : made.listed > 0
                    ? `Listed ${made.listed} reference${made.listed === 1 ? "" : "s"} at the end. Cite one by writing its [@key].`
                    : `Nothing was added.${absent}`,
              );
            }}
          />
        )}
        {openDialog === "storage" && workspace && (
          <StorageDialog
            workspaceId={workspace.id}
            isLocal={Boolean(workspace.isLocal)}
            loadNotes={async () =>
              (await notebook.allNotes()).map((entry) => ({
                path: entry.path,
                title: deriveTitle(entry.content, entry.frontmatter.title, entry.path),
                content: entry.content,
              }))
            }
            onBackup={async () => saveBackup(await notebook.allNotes(), notebook.assetUrls)}
            onOpenNote={(path) => {
              setDialog(null);
              void notebook.openNote(path);
            }}
            onClose={() => setDialog(null)}
          />
        )}

        {openDialog === "recently-deleted" && workspace && (
          <RecentlyDeletedDialog
            onClose={() => setDialog(null)}
            load={notebook.recentlyDeleted}
            read={notebook.readDeleted}
            onRestore={notebook.restoreDeleted}
            onForget={notebook.forgetDeleted}
            onOpenNote={(path) => {
              setDialog(null);
              void notebook.openNote(path);
            }}
            {...(workspace.isLocal ? {} : { onSearchHistory: () => setDialog("deleted") })}
          />
        )}

        {openDialog === "deleted" && workspace && !workspace.isLocal && (
          <DeletedNotesDialog
            onClose={() => setDialog(null)}
            repo={workspace.repo}
            currentPaths={takenPaths}
            onRestore={async (path, raw) => {
              const landed = await notebook.restoreNote(path, raw);
              if (landed) setNotice(`Brought back ${landed}`);
              return landed;
            }}
            onOpenNote={(path) => {
              setDialog(null);
              notebook.openNote(path);
            }}
          />
        )}

        {(openDialog === "calendar" || openDialog === "decisions") && workspace && (
          <CalendarDialog
            view={openDialog}
            onClose={() => setDialog(null)}
            loadNotes={async () =>
              (await notebook.allNotes())
                .filter((entry) => isMarkdown(entry.path) && !isTemplatePath(entry.path))
                .map((entry) => ({
                  path: entry.path,
                  title: deriveTitle(entry.content, entry.frontmatter.title, entry.path),
                  content: entry.content,
                  frontmatter: entry.frontmatter,
                }))
            }
            onOpenNote={(path) => {
              setDialog(null);
              notebook.openNote(path);
            }}
          />
        )}

        {openDialog === "tasks" && workspace && (
          <TasksDialog
            onClose={() => setDialog(null)}
            loadNotes={async () =>
              (await notebook.allNotes())
                // A template's boxes are a skeleton for later, not work to do.
                .filter((entry) => !isTemplatePath(entry.path))
                .map((entry) => ({
                  path: entry.path,
                  content: entry.content,
                  title: deriveTitle(entry.content, entry.frontmatter.title, entry.path),
                  written: writtenOn(entry.path, entry.frontmatter.created),
                }))
            }
            onToggle={(path, task, done) =>
              notebook.rewriteNote(path, (content) => setTaskDone(content, task, done) ?? content)
            }
            onReword={(path, task, text) =>
              notebook.rewriteNote(path, (content) => setTaskText(content, task, text) ?? content)
            }
            onStatus={(statusTitle, content) => {
              void notebook.createNote(statusTitle, "status", content).then((created) => {
                if (!created) return;
                track("note_created", { source: "status" });
                setDialog(null);
                setNotice(`Written to ${created.path}`);
              });
            }}
            onOpenNote={(path) => {
              setDialog(null);
              notebook.openNote(path);
            }}
          />
        )}

        {openDialog === "citations" && workspace && !workspace.isLocal && (
          <CitationsDialog
            onClose={() => setDialog(null)}
            loadNotes={async () =>
              (await notebook.allNotes()).map(({ path, content }) => ({ path, content }))
            }
            pagesFor={pagesForDocument}
            onOpenNote={(path) => {
              setDialog(null);
              notebook.openNote(path);
            }}
            onOpenDocument={(pdfPath, page) => {
              setDialog(null);
              openRepoPdf(pdfPath, `page=${page}`);
            }}
            onFix={correctCitationPage}
          />
        )}

        {book && workspace && !workspace.isLocal && (
          <PublishBookDialog
            // A fresh dialog per folder: opening the menu on another folder must
            // not leave the last one's chapters on screen as though they were
            // this one's.
            key={book.folder}
            folder={book.folder}
            workspace={workspace}
            assetUrls={notebook.assetUrls}
            notes={book.notes}
            {...(book.course ? { startAsCourse: true } : {})}
            onClose={() => setBook(null)}
          />
        )}

        {openDialog === "publish" && workspace && !workspace.isLocal && note && (
          <PublishDialog
            // A fresh dialog per note: switching notes underneath it must not
            // leave the last one's address on screen as this one's.
            key={note.id}
            workspace={workspace}
            assetUrls={notebook.assetUrls}
            note={note}
            published={publishedNote}
            onSetTarget={async (target) => {
              await notebook.setPublishTarget(target);
              publishedPages.refresh();
            }}
            onChanged={publishedPages.refresh}
            onClose={() => setDialog(null)}
          />
        )}

        {openDialog === "propose" && workspace && !workspace.isLocal && user && (
          <ProposeChangesDialog
            workspace={workspace}
            login={user.login}
            subject={title || note?.path || "update documentation"}
            pendingChanges={notebook.pendingChanges}
            onProposed={notebook.discardPending}
            onClose={() => setDialog(null)}
            onSwitchBranch={notebook.switchBranch}
            onUseManualSaving={() => {
              notebook.setSyncMode("manual");
              setNotice("Auto-save is off. Edit the note, then open Propose changes again.");
            }}
          />
        )}

        {openDialog === "connect" && (
          <ConnectRepoDialog
            onConnect={async (nextWorkspace) => {
              await notebook.addWorkspace(nextWorkspace);
              track("repo_connected");
              setDialog(null);
            }}
            onClose={() => {
              setDialog(null);
              setRepoChoiceDismissed(true);
            }}
          />
        )}
      </div>
    </SealedNotesContext.Provider>
  );
}

// ─── Pieces ─────────────────────────────────────────────────────────────────

function IconButton({
  as = "button",
  href,
  onClick,
  label,
  children,
  className = "",
  tour,
  menu = false,
}: {
  as?: "button" | "a";
  href?: string;
  onClick?: (event: React.MouseEvent<HTMLElement>) => void;
  /** The button opens a menu, and says so. */
  menu?: boolean;
  label: string;
  children: React.ReactNode;
  className?: string;
  /** The name the walkthrough knows this button by. */
  tour?: string;
}) {
  // The caller's display utility has to win. Tailwind resolves a conflict by
  // which class comes later in the generated stylesheet, not by the order they
  // appear in the attribute — so a base `inline-flex` here beat a `hidden`
  // passed in, and the panel toggle marked desktop-only was on screen on every
  // phone. Dropping the base when the caller states one is the only version of
  // this that cannot silently lose the argument.
  const statesDisplay = /(^|\s)(hidden|(inline-)?flex|block|inline)(\s|$)/.test(className);
  const display = statesDisplay ? "" : "inline-flex";

  const shared = `${display} h-8 w-8 shrink-0 pointer-coarse:h-11 pointer-coarse:w-9 items-center justify-center rounded-lg text-[var(--fl-muted)] transition-colors hover:bg-[var(--fl-elevated)] hover:text-[var(--fl-text)] ${className}`;

  if (as === "a" && href) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noreferrer"
        title={label}
        aria-label={label}
        className={shared}
      >
        {children}
      </a>
    );
  }

  return (
    <button
      type="button"
      data-tour={tour}
      onClick={onClick}
      title={label}
      aria-haspopup={menu ? "menu" : undefined}
      aria-label={label}
      className={shared}
    >
      {children}
    </button>
  );
}

function EmptyState({
  onCreate,
  onHelp,
  onSample,
  hasNotes,
}: {
  onCreate: () => void;
  onHelp: () => void;
  onSample: () => void;
  hasNotes: boolean;
}) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
      <h2 className="mb-2 text-xl font-semibold tracking-tight text-[var(--fl-text)]">
        {hasNotes ? "Pick a note to start" : "Write your first note"}
      </h2>
      <p className="mb-6 max-w-sm text-[14px] leading-relaxed text-[var(--fl-muted)]">
        {hasNotes
          ? "Choose something from the sidebar, or start something new."
          : "It is saved on this device as you type. No account needed, and you can connect GitHub for a backup whenever you like."}
      </p>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          data-tour="new-note"
          onClick={onCreate}
          className="fl-btn fl-btn-primary !py-2.5"
        >
          New note
        </button>
        {!hasNotes && (
          <button type="button" onClick={onSample} className="fl-btn fl-btn-ghost !py-2.5">
            Look at an example
          </button>
        )}
        <button type="button" onClick={onHelp} className="fl-btn fl-btn-ghost !py-2.5">
          How does this work?
        </button>
      </div>
    </div>
  );
}

/**
 * The editor's own block-menu icon, for the two blocks that live out here.
 *
 * A copy of the `Glyph` helper in the editor package rather than an import of
 * it: that one is an implementation detail of the block list and is not
 * exported, and the two icons it draws beside these have to match to the pixel.
 */
/** Icons for the `/` menu's tools, on the same 16px grid as the editor's own. */
/** Notes the claim checker is on for, on this device. */
/** Characters in a note past which spelling and glossary underlines wait. */
const LONG_NOTE = 200_000;

const CLAIMS_KEY = "forkleaf:claims-on";
const tomorrowStamp = () => dateStamp(new Date(Date.now() + 86_400_000));
const GLOSSARY_KEY = "forkleaf:glossary";

/**
 * A number per glossary built, for the editor's cache of where terms are.
 * Kept by identity, so asking twice about the same glossary is the same answer.
 */
const glossaryVersions = new WeakMap<object, number>();
let lastGlossaryVersion = 0;
function versionOf(glossary: object): number {
  let version = glossaryVersions.get(glossary);
  if (version === undefined) {
    version = ++lastGlossaryVersion;
    glossaryVersions.set(glossary, version);
  }
  return version;
}

const TOOL_ICONS = {
  cards: "M2.75 5.25h8.5v8h-8.5zM5 2.75h8.25v8",
  check: "M3 4.5l1.25 1.25L6.5 3.5M8.5 4.75h5M3 10.5l1.25 1.25L6.5 9.5M8.5 10.75h5",
  calendar: "M2.75 3.75h10.5v9.5H2.75zM2.75 6.75h10.5M5.5 2.25v3M10.5 2.25v3",
  template: "M3.75 2.75h8.5v10.5h-8.5zM6 5.75h4M6 8.25h4M6 10.75h2",
  mic: "M8 2.25a2 2 0 0 1 2 2v3.5a2 2 0 0 1-4 0v-3.5a2 2 0 0 1 2-2zM4.25 7.5a3.75 3.75 0 0 0 7.5 0M8 11.25v2.5",
  download: "M8 2.5v7M5 6.75l3 3 3-3M3 12.75h10",
  grid: "M2.75 2.75h4.5v4.5h-4.5zM8.75 2.75h4.5v4.5h-4.5zM2.75 8.75h4.5v4.5h-4.5zM8.75 8.75h4.5v4.5h-4.5z",
  graph:
    "M4 6a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM12 6a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM8 13.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM4.6 5.8l2.8 5M11.4 5.8l-2.8 5M5.5 4.5h5",
  lock: "M4.25 7.25h7.5v6h-7.5zM5.75 7.25V5.5a2.25 2.25 0 0 1 4.5 0v1.75",
  clock: "M8 2.75a5.25 5.25 0 1 0 0 10.5 5.25 5.25 0 0 0 0-10.5zM8 5v3.25l2 1.25",
  help: "M8 2.75a5.25 5.25 0 1 0 0 10.5 5.25 5.25 0 0 0 0-10.5zM6.4 6.4a1.7 1.7 0 1 1 2.1 1.9v.9M8.5 11h.01",
};

function ExtraGlyph({ d }: { d: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      className="h-4 w-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={d} />
    </svg>
  );
}

/**
 * A closed padlock — this note will not take a keystroke.
 *
 * Two glyphs rather than one drawn in two colours: colour alone is not a
 * state, and the shackle sitting up off the body is the part that reads as
 * "open" at a glance and at any contrast.
 */
function LockedGlyph() {
  return (
    <svg
      viewBox="0 0 16 16"
      className="h-4 w-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3.25" y="7" width="9.5" height="7" rx="1.5" />
      <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" />
      <path d="M8 9.75v1.5" />
    </svg>
  );
}

/** The same padlock, open. */
function UnlockedGlyph() {
  return (
    <svg
      viewBox="0 0 16 16"
      className="h-4 w-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3.25" y="7" width="9.5" height="7" rx="1.5" />
      <path d="M5.5 7V5a2.5 2.5 0 0 1 4.9-.6" />
      <path d="M8 9.75v1.5" />
    </svg>
  );
}

function SearchGlyph() {
  return (
    <svg
      viewBox="0 0 16 16"
      className="h-3.5 w-3.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
    >
      <circle cx="7" cy="7" r="4.25" />
      <path d="m10.2 10.2 3.05 3.05" />
    </svg>
  );
}

function SunGlyph() {
  return (
    <svg
      viewBox="0 0 16 16"
      className="h-4 w-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
    >
      <circle cx="8" cy="8" r="3" />
      <path d="M8 1v1.5M8 13.5V15M15 8h-1.5M2.5 8H1M12.95 3.05l-1.06 1.06M4.11 11.89l-1.06 1.06M12.95 12.95l-1.06-1.06M4.11 4.11 3.05 3.05" />
    </svg>
  );
}

function MoonGlyph() {
  return (
    <svg
      viewBox="0 0 16 16"
      className="h-4 w-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinejoin="round"
    >
      <path d="M13.5 9.7A6 6 0 0 1 6.3 2.5a6 6 0 1 0 7.2 7.2Z" />
    </svg>
  );
}
