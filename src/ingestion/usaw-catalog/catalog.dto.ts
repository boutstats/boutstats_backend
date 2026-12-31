export const USAW_CATALOG_URL = 'https://www.usawmembership.com/usaw_results';
export const USAW_SOURCE = 'usaw-results' as const;
export const USAW_MAX_PAGES = 1;
export const USAW_MAX_RECORDS = 25;

export type CatalogDataKind = 'synthetic-test-data' | 'source-observation';

/** Proposed catalog observation, not a validated identity or published tournament. */
export interface UsawTournamentCatalogDto {
  dataKind: CatalogDataKind;
  source: typeof USAW_SOURCE;
  tournamentExternalId: string;
  tournamentName: string;
  eventDate: string; // YYYY-MM-DD, date only (no time zone)
  resultsUrl: string;
  placementsUrl: string;
  catalogUrl: typeof USAW_CATALOG_URL;
  retrievedAt: string; // ISO UTC datetime
}

export type CatalogIssueCode =
  | 'access-restricted'
  | 'redirect'
  | 'http'
  | 'timeout'
  | 'network'
  | 'unexpected-content'
  | 'body-too-large'
  | 'invalid-catalog'
  | 'invalid-row'
  | 'identity-conflict'
  | 'no-valid-records';

export interface CatalogIssue {
  code: CatalogIssueCode;
  row?: number;
  statusCode?: number;
}

export interface UsawCatalogResult {
  status: 'ok' | 'blocked' | 'error';
  dataKind: CatalogDataKind;
  pagesRequested: number;
  rowsScanned: number;
  truncated: boolean;
  duplicates: number;
  records: UsawTournamentCatalogDto[];
  issues: CatalogIssue[];
}
