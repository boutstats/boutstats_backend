import { vi } from 'vitest';
import {
  SYNTHETIC_USAW_CATALOG,
  syntheticCatalogPage,
  syntheticCatalogRow,
} from '../fixtures/usaw-catalog-pages.js';
import { USAW_CATALOG_URL } from '../ingestion/usaw-catalog/catalog.dto.js';
import { CatalogImportService } from './catalog-import.service.js';
import { InMemoryCatalogObservationRepository } from './in-memory-observation.repository.js';

describe('CatalogImportService synthetic pipeline', () => {
  it('loads synthetic HTML through Fetch + Cheerio into the observation repository', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const repository = new InMemoryCatalogObservationRepository();
    const importer = new CatalogImportService(repository);

    const summary = await importer.importSyntheticCatalog(
      SYNTHETIC_USAW_CATALOG,
    );

    expect(summary).toMatchObject({
      inserted: 2,
      duplicates: 0,
      metadataChanged: 0,
    });
    expect(repository.listCurrent('synthetic-test-data')).toHaveLength(2);
    expect(repository.listCurrent('synthetic-test-data')[0]).toMatchObject({
      dataKind: 'synthetic-test-data',
      tournamentExternalId: '900000001',
      tournamentName: 'Synthetic & Invitational',
      catalogUrl: USAW_CATALOG_URL,
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it('treats a repeated synthetic import as duplicates', async () => {
    const repository = new InMemoryCatalogObservationRepository();
    const importer = new CatalogImportService(repository);

    await importer.importSyntheticCatalog(SYNTHETIC_USAW_CATALOG);
    const second = await importer.importSyntheticCatalog(
      SYNTHETIC_USAW_CATALOG,
    );

    expect(second).toMatchObject({
      inserted: 0,
      duplicates: 2,
      metadataChanged: 0,
    });
    expect(repository.size('synthetic-test-data')).toBe(2);
  });

  it('detects a candidate ID conflict and keeps the previous observation', async () => {
    const repository = new InMemoryCatalogObservationRepository();
    const importer = new CatalogImportService(repository);
    await importer.importSyntheticCatalog(SYNTHETIC_USAW_CATALOG);

    const changed = syntheticCatalogPage([
      syntheticCatalogRow('900000001', 'Synthetic Changed Name'),
      syntheticCatalogRow('900000002', 'Synthetic Open', '02/29/2024'),
    ]);
    const summary = await importer.importSyntheticCatalog(changed);

    expect(summary.metadataChanged).toBe(1);
    expect(summary.duplicates).toBe(1);
    expect(
      repository
        .listCurrent('synthetic-test-data')
        .find((record) => record.tournamentExternalId === '900000001')
        ?.tournamentName,
    ).toBe('Synthetic & Invitational');
    expect(repository.listConflicts('synthetic-test-data')).toHaveLength(1);
  });
});
