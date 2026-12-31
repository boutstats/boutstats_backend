import { SYNTHETIC_USAW_CATALOG_API } from '../fixtures/usaw-catalog-api-pages.js';
import { fetchUsawCatalog } from '../ingestion/usaw-catalog/catalog.adapter.js';
import {
  USAW_SOURCE,
  type UsawTournamentCatalogDto,
} from '../ingestion/usaw-catalog/catalog.dto.js';
import type { CatalogObservationRepository } from './observation.repository.js';
import type { CatalogImportSummary } from './observation.types.js';

function syntheticHtmlFetch(html: string): typeof fetch {
  return (async () =>
    new Response(html, {
      headers: { 'content-type': 'text/html; charset=utf-8' },
    })) as typeof fetch;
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
    if (result.status !== 'ok') {
      throw new Error(`Synthetic catalog import failed: ${result.status}`);
    }
    if (result.dataKind !== 'synthetic-test-data') {
      throw new Error(
        'Synthetic catalog import received a non-synthetic dataKind',
      );
    }
    return this.importRecords(result.records, 'synthetic-test-data');
  }

  importRecords(
    records: UsawTournamentCatalogDto[],
    dataKind: UsawTournamentCatalogDto['dataKind'],
  ): CatalogImportSummary {
    const run = this.repository.startImportRun({
      source: USAW_SOURCE,
      dataKind,
    });
    try {
      for (const record of records) {
        if (record.dataKind !== dataKind) {
          throw new Error('Mixed dataKind values cannot be imported together');
        }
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
    };
  }
}
