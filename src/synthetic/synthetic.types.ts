import type {
  AmbiguousRecord,
  CrawlError,
  IncompleteRecord,
  LibraryName,
  RevisionRecord,
  StoredBout,
} from '../ingestion/types.js';

export type RunStatus = 'idle' | 'running' | 'completed' | 'failed' | 'stopped';

export interface LibraryComparisonSummary {
  sameCompleteBoutIds: boolean;
  sameIncompleteCount: boolean;
  sameAmbiguousCount: boolean;
  cheerioFetchPages: number;
  crawleeCheerioPages: number;
}

export interface SyntheticRunSnapshot {
  dataKind: 'synthetic-test-data';
  label: 'Synthetic Test Data';
  status: RunStatus;
  library: LibraryName;
  processedCount: number;
  storedCount: number;
  inserted: number;
  duplicates: number;
  corrections: number;
  records: StoredBout[];
  incomplete: IncompleteRecord[];
  ambiguous: AmbiguousRecord[];
  errors: CrawlError[];
  revisions: RevisionRecord[];
  comparison: LibraryComparisonSummary | null;
  startedAt: string | null;
  finishedAt: string | null;
  notes: string[];
}

export function emptySnapshot(): SyntheticRunSnapshot {
  return {
    dataKind: 'synthetic-test-data',
    label: 'Synthetic Test Data',
    status: 'idle',
    library: 'cheerio-fetch',
    processedCount: 0,
    storedCount: 0,
    inserted: 0,
    duplicates: 0,
    corrections: 0,
    records: [],
    incomplete: [],
    ambiguous: [],
    errors: [],
    revisions: [],
    comparison: null,
    startedAt: null,
    finishedAt: null,
    notes: [
      'Synthetic Test Data only. No real athlete records are collected or stored.',
    ],
  };
}
