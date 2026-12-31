import type { CatalogDataKind } from '../ingestion/usaw-catalog/catalog.dto.js';
import type { UsawTournamentCatalogDto } from '../ingestion/usaw-catalog/catalog.dto.js';
import type { CatalogObservationRepository } from './observation.repository.js';
import type {
  CatalogAdapterDiagnostics,
  CatalogImportRun,
  CatalogObservationConflict,
  CatalogObservationQuery,
  CatalogObservationRecord,
  ObservationOutcome,
} from './observation.types.js';

function candidateKey(record: {
  dataKind: CatalogDataKind;
  source: string;
  tournamentExternalId: string;
}): string {
  return JSON.stringify([
    record.dataKind,
    record.source,
    record.tournamentExternalId,
  ]);
}

function sameMetadata(
  first: UsawTournamentCatalogDto,
  second: UsawTournamentCatalogDto,
): boolean {
  return (
    first.tournamentName === second.tournamentName &&
    first.eventDate === second.eventDate &&
    first.resultsUrl === second.resultsUrl &&
    first.placementsUrl === second.placementsUrl &&
    first.catalogUrl === second.catalogUrl
  );
}

function cloneRecord(
  record: CatalogObservationRecord,
): CatalogObservationRecord {
  return { ...record };
}

function cloneConflict(
  conflict: CatalogObservationConflict,
): CatalogObservationConflict {
  return {
    ...conflict,
    previous: cloneRecord(conflict.previous),
    incoming: { ...conflict.incoming },
  };
}

function cloneAdapter(
  adapter: CatalogAdapterDiagnostics | null,
): CatalogAdapterDiagnostics | null {
  if (!adapter) return null;
  return {
    ...adapter,
    issues: adapter.issues.map((issue) => ({ ...issue })),
  };
}

function cloneRun(run: CatalogImportRun): CatalogImportRun {
  return {
    ...run,
    adapter: cloneAdapter(run.adapter),
  };
}

function matchesQuery(
  record: CatalogObservationRecord,
  query: CatalogObservationQuery,
): boolean {
  if (record.dataKind !== query.dataKind) return false;
  if (query.q) {
    const needle = query.q.toLowerCase();
    if (!record.tournamentName.toLowerCase().includes(needle)) return false;
  }
  if (query.dateFrom && record.eventDate < query.dateFrom) return false;
  if (query.dateTo && record.eventDate > query.dateTo) return false;
  return true;
}

function compareRecords(
  first: CatalogObservationRecord,
  second: CatalogObservationRecord,
  query: CatalogObservationQuery,
): number {
  const direction = query.order === 'desc' ? -1 : 1;
  const primary =
    query.sort === 'tournamentName'
      ? first.tournamentName.localeCompare(second.tournamentName)
      : first.eventDate.localeCompare(second.eventDate);
  if (primary !== 0) return primary * direction;
  return first.tournamentExternalId.localeCompare(second.tournamentExternalId);
}

interface PendingImport {
  inserts: Map<string, CatalogObservationRecord>;
  lastSeenUpdates: Map<string, string>;
  conflicts: CatalogObservationConflict[];
}

/**
 * In-memory observation repository for tests and the isolated synthetic API.
 * Re-import of identical metadata is a duplicate. Changed metadata keeps the
 * previous observation and records a conflict. Names are never used to merge.
 * Mutations of the current set stay staged until the import run completes.
 */
export class InMemoryCatalogObservationRepository implements CatalogObservationRepository {
  private readonly current = new Map<string, CatalogObservationRecord>();
  private readonly conflicts: CatalogObservationConflict[] = [];
  private readonly importRuns = new Map<string, CatalogImportRun>();
  private readonly pendingByRun = new Map<string, PendingImport>();
  private observationSeq = 0;
  private conflictSeq = 0;
  private importSeq = 0;

  startImportRun(input: {
    source: UsawTournamentCatalogDto['source'];
    dataKind: CatalogDataKind;
    startedAt?: string;
    adapter?: CatalogAdapterDiagnostics | null;
  }): CatalogImportRun {
    this.importSeq += 1;
    const run: CatalogImportRun = {
      importRunId: `catalog-import-${this.importSeq}`,
      source: input.source,
      dataKind: input.dataKind,
      startedAt: input.startedAt ?? new Date().toISOString(),
      finishedAt: null,
      status: 'running',
      inserted: 0,
      duplicates: 0,
      metadataChanged: 0,
      adapter: cloneAdapter(input.adapter ?? null),
    };
    this.importRuns.set(run.importRunId, run);
    this.pendingByRun.set(run.importRunId, {
      inserts: new Map(),
      lastSeenUpdates: new Map(),
      conflicts: [],
    });
    return cloneRun(run);
  }

  finishImportRun(
    importRunId: string,
    status: 'completed' | 'failed',
    finishedAt = new Date().toISOString(),
  ): CatalogImportRun {
    const run = this.requireRun(importRunId);
    const pending = this.pendingByRun.get(importRunId);
    if (status === 'completed' && pending) {
      this.commitPending(pending);
    }
    if (status === 'failed') {
      run.inserted = 0;
      run.duplicates = 0;
      run.metadataChanged = 0;
    }
    this.pendingByRun.delete(importRunId);
    run.status = status;
    run.finishedAt = finishedAt;
    return cloneRun(run);
  }

  observe(
    record: UsawTournamentCatalogDto,
    importRunId: string,
    seenAt = new Date().toISOString(),
  ): ObservationOutcome {
    const run = this.requireRun(importRunId);
    if (run.dataKind !== record.dataKind || run.source !== record.source) {
      throw new Error('Observation dataKind/source must match the import run');
    }
    const pending = this.requirePending(importRunId);

    const key = candidateKey(record);
    const previous = pending.inserts.get(key) ?? this.current.get(key);
    if (!previous) {
      this.observationSeq += 1;
      pending.inserts.set(key, {
        ...record,
        observationId: `obs-${this.observationSeq}`,
        firstSeenAt: seenAt,
        lastSeenAt: seenAt,
        importRunId,
      });
      run.inserted += 1;
      return 'inserted';
    }

    if (sameMetadata(previous, record)) {
      if (pending.inserts.has(key)) {
        previous.lastSeenAt = seenAt;
      } else {
        pending.lastSeenUpdates.set(key, seenAt);
      }
      run.duplicates += 1;
      return 'duplicate';
    }

    this.conflictSeq += 1;
    pending.conflicts.push({
      conflictId: `conflict-${this.conflictSeq}`,
      dataKind: record.dataKind,
      source: record.source,
      tournamentExternalId: record.tournamentExternalId,
      previous: cloneRecord(previous),
      incoming: { ...record },
      detectedAt: seenAt,
      importRunId,
      reason: 'metadata-changed',
    });
    run.metadataChanged += 1;
    return 'metadata-changed';
  }

  listCurrent(dataKind: CatalogDataKind): CatalogObservationRecord[] {
    return Array.from(this.current.values())
      .filter((record) => record.dataKind === dataKind)
      .map(cloneRecord);
  }

  query(query: CatalogObservationQuery): {
    items: CatalogObservationRecord[];
    total: number;
  } {
    const matched = Array.from(this.current.values())
      .filter((record) => matchesQuery(record, query))
      .sort((first, second) => compareRecords(first, second, query));
    const start = (query.page - 1) * query.pageSize;
    return {
      items: matched.slice(start, start + query.pageSize).map(cloneRecord),
      total: matched.length,
    };
  }

  listConflicts(dataKind?: CatalogDataKind): CatalogObservationConflict[] {
    return this.conflicts
      .filter((conflict) => !dataKind || conflict.dataKind === dataKind)
      .map(cloneConflict);
  }

  listImportRuns(): CatalogImportRun[] {
    return Array.from(this.importRuns.values(), cloneRun);
  }

  size(dataKind?: CatalogDataKind): number {
    if (!dataKind) return this.current.size;
    return this.listCurrent(dataKind).length;
  }

  private commitPending(pending: PendingImport): void {
    for (const [key, record] of pending.inserts) {
      this.current.set(key, record);
    }
    for (const [key, lastSeenAt] of pending.lastSeenUpdates) {
      const current = this.current.get(key);
      if (current) current.lastSeenAt = lastSeenAt;
    }
    this.conflicts.push(...pending.conflicts);
  }

  private requireRun(importRunId: string): CatalogImportRun {
    const run = this.importRuns.get(importRunId);
    if (!run) {
      throw new Error(`Unknown catalog import run: ${importRunId}`);
    }
    if (run.status !== 'running') {
      throw new Error(`Catalog import run is not active: ${importRunId}`);
    }
    return run;
  }

  private requirePending(importRunId: string): PendingImport {
    const pending = this.pendingByRun.get(importRunId);
    if (!pending) {
      throw new Error(`Catalog import run has no pending state: ${importRunId}`);
    }
    return pending;
  }
}
