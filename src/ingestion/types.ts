export const SYNTHETIC_SOURCE = 'synthetic-usaw-results' as const;

export type LibraryName = 'cheerio-fetch' | 'crawlee-cheerio';

export type ImportOutcome = 'inserted' | 'duplicate' | 'corrected';

export interface RawBoutFields {
  boutId: string | null;
  tournament: string | null;
  eventDate: string | null;
  athleteA: string | null;
  clubA: string | null;
  athleteASourceId: string | null;
  athleteB: string | null;
  clubB: string | null;
  athleteBSourceId: string | null;
  winner: string | null;
  method: string | null;
  weightClass: string | null;
}

export interface NormalizedBout {
  source: typeof SYNTHETIC_SOURCE;
  boutId: string;
  tournament: string;
  eventDate: string | null;
  athleteA: string;
  clubA: string | null;
  athleteASourceId: string | null;
  athleteB: string;
  clubB: string | null;
  athleteBSourceId: string | null;
  winner: string;
  method: string | null;
  weightClass: string | null;
  pageUrl: string;
  contentHash: string;
}

export interface IncompleteRecord {
  pageUrl: string;
  boutId: string | null;
  missingFields: string[];
  raw: RawBoutFields;
}

export interface AmbiguousRecord {
  pageUrl: string;
  boutId: string | null;
  reason: string;
  athleteName: string;
  clubs: string[];
}

export interface CrawlError {
  url: string;
  kind: 'network' | 'http' | 'parse' | 'access-restricted';
  message: string;
  statusCode?: number;
}

export interface ExtractedPage {
  url: string;
  nextUrl: string | null;
  complete: NormalizedBout[];
  incomplete: IncompleteRecord[];
  ambiguous: AmbiguousRecord[];
}

export interface CrawlResult {
  library: LibraryName;
  pagesVisited: string[];
  extracted: ExtractedPage[];
  errors: CrawlError[];
  stoppedForAccessRestriction: boolean;
}

export interface StoredBout extends NormalizedBout {
  version: number;
  firstSeenAt: string;
  lastSeenAt: string;
}

export interface RevisionRecord {
  boutId: string;
  previousHash: string;
  nextHash: string;
  previousWinner: string;
  nextWinner: string;
  detectedAt: string;
}

export interface ImportSummary {
  inserted: number;
  duplicates: number;
  corrections: number;
  incomplete: number;
  ambiguous: number;
}
