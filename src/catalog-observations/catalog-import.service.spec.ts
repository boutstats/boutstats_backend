import { vi } from 'vitest';
import {
  SYNTHETIC_USAW_CATALOG,
  syntheticCatalogPage,
  syntheticCatalogRow,
} from '../fixtures/usaw-catalog-pages.js';
import {
  USAW_CATALOG_URL,
  USAW_SOURCE,
} from '../ingestion/usaw-catalog/catalog.dto.js';
import type { UsawTournamentCatalogDto } from '../ingestion/usaw-catalog/catalog.dto.js';
import { CatalogImportService } from './catalog-import.service.js';
import { InMemoryCatalogObservationRepository } from './in-memory-observation.repository.js';

function observation(
  overrides: Partial<UsawTournamentCatalogDto> = {},
): UsawTournamentCatalogDto {
  return {
    dataKind: 'synthetic-test-data',
    source: USAW_SOURCE,
    tournamentExternalId: '910000001',
    tournamentName: 'Synthetic Harbor Open',
    eventDate: '2026-01-10',
    resultsUrl: `${USAW_CATALOG_URL}/910000001/results`,
    placementsUrl: `${USAW_CATALOG_URL}/910000001/placements`,
    catalogUrl: USAW_CATALOG_URL,
    retrievedAt: '2026-01-11T10:00:00.000Z',
    ...overrides,
  };
}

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

  it('keeps previous observations when a later record fails source/dataKind checks', () => {
    const repository = new InMemoryCatalogObservationRepository();
    const importer = new CatalogImportService(repository);
    importer.importRecords([observation()], 'synthetic-test-data');

    expect(() =>
      importer.importRecords(
        [
          observation({
            tournamentExternalId: '910000099',
            tournamentName: 'Synthetic Partial Insert',
            resultsUrl: `${USAW_CATALOG_URL}/910000099/results`,
            placementsUrl: `${USAW_CATALOG_URL}/910000099/placements`,
          }),
          observation({ dataKind: 'source-observation' }),
        ],
        'synthetic-test-data',
      ),
    ).toThrow(/source and dataKind/);

    expect(repository.listCurrent('synthetic-test-data')).toEqual([
      expect.objectContaining({
        tournamentExternalId: '910000001',
        tournamentName: 'Synthetic Harbor Open',
        lastSeenAt: expect.any(String),
      }),
    ]);
    expect(
      repository
        .listCurrent('synthetic-test-data')
        .some((record) => record.tournamentExternalId === '910000099'),
    ).toBe(false);
    expect(repository.listImportRuns().at(-1)).toMatchObject({
      status: 'failed',
      inserted: 0,
      duplicates: 0,
      metadataChanged: 0,
    });
  });

  it('stores adapter diagnostics separately from repository counters', async () => {
    const repository = new InMemoryCatalogObservationRepository();
    const importer = new CatalogImportService(repository);
    const html = syntheticCatalogPage([
      syntheticCatalogRow('900000001', 'Synthetic Valid Event'),
      '<tr><td>Broken Synthetic Row</td><td>not-a-date</td><td></td></tr>',
      syntheticCatalogRow('900000001', 'Synthetic Valid Event'),
      syntheticCatalogRow('900000002', 'Synthetic Conflict Event'),
      syntheticCatalogRow('900000002', 'Synthetic Conflict Event Revised'),
      ...Array.from({ length: 21 }, (_, index) =>
        syntheticCatalogRow(
          String(900000010 + index),
          `Synthetic Extra ${index + 1}`,
        ),
      ),
    ]);

    const summary = await importer.importSyntheticCatalog(html);
    const run = repository.listImportRuns()[0];

    expect(summary.adapter).toMatchObject({
      duplicates: 1,
      identityConflicts: 1,
      invalidRows: 1,
      truncated: true,
      rowsScanned: 25,
    });
    expect(summary.adapter?.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ code: 'invalid-row' }),
        expect.objectContaining({ code: 'identity-conflict' }),
      ]),
    );
    expect(summary.duplicates).toBe(0);
    expect(summary.inserted).toBe(repository.size('synthetic-test-data'));
    expect(summary.duplicates).not.toBe(summary.adapter?.duplicates);
    expect(run?.adapter).toEqual(summary.adapter);
    expect(JSON.stringify(summary.adapter)).not.toMatch(/<tr>|Broken Synthetic/);
    expect(
      repository
        .listCurrent('synthetic-test-data')
        .every((record) => /^\d+$/.test(record.tournamentExternalId)),
    ).toBe(true);
  });
});
