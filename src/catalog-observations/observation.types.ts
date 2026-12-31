import type {
  CatalogDataKind,
  UsawTournamentCatalogDto,
} from '../ingestion/usaw-catalog/catalog.dto.js';

export type ObservationOutcome = 'inserted' | 'duplicate' | 'metadata-changed';

export interface CatalogObservationRecord extends UsawTournamentCatalogDto {
  observationId: string;
  firstSeenAt: string;
  lastSeenAt: string;
  importRunId: string;
}

export interface CatalogObservationConflict {
  conflictId: string;
  dataKind: CatalogDataKind;
  source: UsawTournamentCatalogDto['source'];
  tournamentExternalId: string;
  previous: CatalogObservationRecord;
  incoming: UsawTournamentCatalogDto;
  detectedAt: string;
  importRunId: string;
  reason: 'metadata-changed';
}

export interface CatalogImportRun {
  importRunId: string;
  source: UsawTournamentCatalogDto['source'];
  dataKind: CatalogDataKind;
  startedAt: string;
  finishedAt: string | null;
  status: 'running' | 'completed' | 'failed';
  inserted: number;
  duplicates: number;
  metadataChanged: number;
}

export interface CatalogImportSummary {
  importRunId: string;
  inserted: number;
  duplicates: number;
  metadataChanged: number;
}

export type CatalogSortField = 'eventDate' | 'tournamentName';
export type CatalogSortOrder = 'asc' | 'desc';

export interface CatalogObservationQuery {
  dataKind: CatalogDataKind;
  q?: string;
  dateFrom?: string;
  dateTo?: string;
  sort: CatalogSortField;
  order: CatalogSortOrder;
  page: number;
  pageSize: number;
}

export interface CatalogObservationPage {
  items: CatalogObservationRecord[];
  total: number;
  page: number;
  pageSize: number;
  sort: CatalogSortField;
  order: CatalogSortOrder;
}
