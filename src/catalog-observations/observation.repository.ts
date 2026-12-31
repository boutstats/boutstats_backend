import type { CatalogDataKind } from '../ingestion/usaw-catalog/catalog.dto.js';
import type { UsawTournamentCatalogDto } from '../ingestion/usaw-catalog/catalog.dto.js';
import type {
  CatalogAdapterDiagnostics,
  CatalogImportRun,
  CatalogObservationConflict,
  CatalogObservationQuery,
  CatalogObservationRecord,
  ObservationOutcome,
} from './observation.types.js';

/**
 * Technical observation store. Candidate keys and conflict handling are
 * PROPOSED implementation details, not an accepted identity policy (D-012).
 * Observations are never converted into confirmed Tournament rows here.
 */
export interface CatalogObservationRepository {
  startImportRun(input: {
    source: UsawTournamentCatalogDto['source'];
    dataKind: CatalogDataKind;
    startedAt?: string;
    adapter?: CatalogAdapterDiagnostics | null;
  }): CatalogImportRun;

  finishImportRun(
    importRunId: string,
    status: 'completed' | 'failed',
    finishedAt?: string,
  ): CatalogImportRun;

  observe(
    record: UsawTournamentCatalogDto,
    importRunId: string,
    seenAt?: string,
  ): ObservationOutcome;

  listCurrent(dataKind: CatalogDataKind): CatalogObservationRecord[];

  query(query: CatalogObservationQuery): {
    items: CatalogObservationRecord[];
    total: number;
  };

  listConflicts(dataKind?: CatalogDataKind): CatalogObservationConflict[];

  listImportRuns(): CatalogImportRun[];

  size(dataKind?: CatalogDataKind): number;
}
