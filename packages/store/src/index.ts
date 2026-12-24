export type {
  LocalDatabase,
  RemoteGateway,
  RemoteCommitInput,
  RemoteCommitResult,
  TreeRecord,
} from "./ports";
export { refreshTree } from "./refresh-tree";

export { coalesce, describeChanges, changeId, type CoalesceInput } from "./queue";
export {
  SyncEngine,
  acrossTabs,
  plainly,
  codeOf,
  remedyFor,
  batchBySize,
  MAX_REQUEST_BYTES,
  type SyncEngineOptions,
  type SyncRemedy,
} from "./sync-engine";
export { MemoryDatabase } from "./memory-db";
export {
  IndexedDbDatabase,
  createLocalDatabase,
  openLocalDatabase,
  indexedDbAvailable,
  type LocalDatabaseStatus,
  type OpenedLocalDatabase,
} from "./idb-db";
export { NoteRepository, PathTakenError, type NoteRepositoryOptions } from "./note-repository";
export {
  SearchIndex,
  tokenize,
  foldText,
  parseQuery,
  bestSnippet,
  highlightRanges,
  type SearchDoc,
  type SearchHit,
  type SearchOptions,
  type SearchSnippet,
} from "./search-index";
export { MeaningIndex, type MeaningDoc, type MeaningHit } from "./meaning-index";
export { KEEP_DELETED_DAYS, type DeletedContent, type DeletedItem } from "./recently-deleted";
export { TabChannel, tabChannel, type TabMessage } from "./tab-channel";
