import { SYNTHETIC_USAW_CATALOG_API } from '../fixtures/usaw-catalog-api-pages.js';
import { fetchUsawCatalog } from '../ingestion/usaw-catalog/catalog.adapter.js';
import {
  USAW_SOURCE,
  type CatalogIssue,
  type UsawCatalogResult,
  type UsawTournamentCatalogDto,
} from '../ingestion/usaw-catalog/catalog.dto.js';
import type { CatalogObservationRepository } from './observation.repository.js';
import type {
  CatalogAdapterDiagnostics,
  CatalogImportSummary,
} from './observation.types.js';

function syntheticHtmlFetch(html: string): typeof fetch {
  return (async () =>
    new Response(html, {
      headers: { 'content-type': 'text/html; charset=utf-8' },
    })) as typeof fetch;
}

function cloneIssue(issue: CatalogIssue): CatalogIssue {
  return { ...issue };
}

export function adapterDiagnosticsFromResult(
  result: UsawCatalogResult,
): CatalogAdapterDiagnostics {
  const issues = result.issues.map(cloneIssue);
  return {
    issues,
    duplicates: result.duplicates,
    identityConflicts: issues.filter(
      (issue) => issue.code === 'identity-conflict',
    ).length,
    invalidRows: issues.filter((issue) => issue.code === 'invalid-row').length,
    truncated: result.truncated,
    rowsScanned: result.rowsScanned,
    pagesRequested: result.pagesRequested,
  };
}

function assertRecordsMatchRun(
  records: UsawTournamentCatalogDto[],
  dataKind: UsawTournamentCatalogDto['dataKind'],
): void {
  for (const record of records) {
    if (record.dataKind !== dataKind || record.source !== USAW_SOURCE) {
      throw new Error(
        'All import records must match the import run source and dataKind',
      );
    }
  }
}

/**
 * Imports catalog observations from the BOUT-003.1 adapter.
 * Synthetic loads use injected HTML only. Live source access is not started.
 */
export class CatalogImportService {
  constructor(private readonly repository: CatalogObservationRepository) {}

  async importSyntheticCatalog(
    html = SYNTHETIC_USAW_CATALOG_API,
  ): Promise<CatalogImportSummary> {
    const result = await fetchUsawCatalog({
      mode: 'synthetic',
      fetchImpl: syntheticHtmlFetch(html),
    });
    const adapter = adapterDiagnosticsFromResult(result);
    if (result.status !== 'ok') {
      this.failAdapterRun('synthetic-test-data', adapter);
      throw new Error(`Synthetic catalog import failed: ${result.status}`);
    }
    if (result.dataKind !== 'synthetic-test-data') {
      this.failAdapterRun('synthetic-test-data', adapter);
      throw new Error(
        'Synthetic catalog import received a non-synthetic dataKind',
      );
    }
    return this.importRecords(result.records, 'synthetic-test-data', adapter);
  }

  importRecords(
    records: UsawTournamentCatalogDto[],
    dataKind: UsawTournamentCatalogDto['dataKind'],
    adapter: CatalogAdapterDiagnostics | null = null,
  ): CatalogImportSummary {
    const run = this.repository.startImportRun({
      source: USAW_SOURCE,
      dataKind,
      adapter,
    });
    try {
      assertRecordsMatchRun(records, dataKind);
      for (const record of records) {
        this.repository.observe(record, run.importRunId);
      }
      this.repository.finishImportRun(run.importRunId, 'completed');
    } catch (error) {
      this.repository.finishImportRun(run.importRunId, 'failed');
      throw error;
    }

    const finished = this.repository
      .listImportRuns()
      .find((item) => item.importRunId === run.importRunId);
    return {
      importRunId: run.importRunId,
      inserted: finished?.inserted ?? 0,
      duplicates: finished?.duplicates ?? 0,
      metadataChanged: finished?.metadataChanged ?? 0,
      adapter: finished?.adapter ?? adapter,
    };
  }

  private failAdapterRun(
    dataKind: UsawTournamentCatalogDto['dataKind'],
    adapter: CatalogAdapterDiagnostics,
  ): void {
    const run = this.repository.startImportRun({
      source: USAW_SOURCE,
      dataKind,
      adapter,
    });
    this.repository.finishImportRun(run.importRunId, 'failed');
  }
}
