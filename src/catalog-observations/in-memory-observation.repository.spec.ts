import {
  USAW_CATALOG_URL,
  USAW_SOURCE,
} from '../ingestion/usaw-catalog/catalog.dto.js';
import type { UsawTournamentCatalogDto } from '../ingestion/usaw-catalog/catalog.dto.js';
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

describe('InMemoryCatalogObservationRepository', () => {
  let repository: InMemoryCatalogObservationRepository;

  beforeEach(() => {
    repository = new InMemoryCatalogObservationRepository();
  });

  function startSyntheticRun() {
    return repository.startImportRun({
      source: USAW_SOURCE,
      dataKind: 'synthetic-test-data',
      startedAt: '2026-01-11T10:00:00.000Z',
    });
  }

  it('stores available catalog fields and import provenance', () => {
    const run = startSyntheticRun();
    expect(repository.observe(observation(), run.importRunId)).toBe('inserted');
    repository.finishImportRun(run.importRunId, 'completed');

    expect(repository.listCurrent('synthetic-test-data')).toEqual([
      expect.objectContaining({
        dataKind: 'synthetic-test-data',
        source: USAW_SOURCE,
        tournamentExternalId: '910000001',
        tournamentName: 'Synthetic Harbor Open',
        eventDate: '2026-01-10',
        resultsUrl: `${USAW_CATALOG_URL}/910000001/results`,
        placementsUrl: `${USAW_CATALOG_URL}/910000001/placements`,
        catalogUrl: USAW_CATALOG_URL,
        retrievedAt: '2026-01-11T10:00:00.000Z',
        importRunId: run.importRunId,
      }),
    ]);
  });

  it('does not duplicate identical observations on re-import', () => {
    const first = startSyntheticRun();
    repository.observe(
      observation(),
      first.importRunId,
      '2026-01-11T10:00:00.000Z',
    );
    repository.finishImportRun(first.importRunId, 'completed');

    const second = startSyntheticRun();
    expect(
      repository.observe(
        observation({ retrievedAt: '2026-01-12T10:00:00.000Z' }),
        second.importRunId,
        '2026-01-12T10:00:00.000Z',
      ),
    ).toBe('duplicate');
    repository.finishImportRun(second.importRunId, 'completed');

    const stored = repository.listCurrent('synthetic-test-data');
    expect(stored).toHaveLength(1);
    expect(stored[0]?.retrievedAt).toBe('2026-01-11T10:00:00.000Z');
    expect(stored[0]?.lastSeenAt).toBe('2026-01-12T10:00:00.000Z');
    expect(repository.listConflicts()).toHaveLength(0);
  });

  it('keeps the previous observation when metadata changes for the same candidate ID', () => {
    const first = startSyntheticRun();
    repository.observe(observation(), first.importRunId);
    repository.finishImportRun(first.importRunId, 'completed');

    const second = startSyntheticRun();
    expect(
      repository.observe(
        observation({
          tournamentName: 'Synthetic Harbor Open Revised',
          retrievedAt: '2026-01-12T10:00:00.000Z',
        }),
        second.importRunId,
        '2026-01-12T10:00:00.000Z',
      ),
    ).toBe('metadata-changed');
    repository.finishImportRun(second.importRunId, 'completed');

    const stored = repository.listCurrent('synthetic-test-data');
    expect(stored).toHaveLength(1);
    expect(stored[0]?.tournamentName).toBe('Synthetic Harbor Open');
    expect(repository.listConflicts('synthetic-test-data')).toEqual([
      expect.objectContaining({
        tournamentExternalId: '910000001',
        reason: 'metadata-changed',
        previous: expect.objectContaining({
          tournamentName: 'Synthetic Harbor Open',
        }),
        incoming: expect.objectContaining({
          tournamentName: 'Synthetic Harbor Open Revised',
        }),
      }),
    ]);
  });

  it('does not merge tournaments that share a name but have different candidate IDs', () => {
    const run = startSyntheticRun();
    repository.observe(observation(), run.importRunId);
    repository.observe(
      observation({
        tournamentExternalId: '910000006',
        eventDate: '2026-03-08',
        resultsUrl: `${USAW_CATALOG_URL}/910000006/results`,
        placementsUrl: `${USAW_CATALOG_URL}/910000006/placements`,
      }),
      run.importRunId,
    );
    repository.finishImportRun(run.importRunId, 'completed');

    expect(repository.size('synthetic-test-data')).toBe(2);
  });

  it('keeps synthetic observations separate from source observations', () => {
    const synthetic = startSyntheticRun();
    repository.observe(observation(), synthetic.importRunId);
    repository.finishImportRun(synthetic.importRunId, 'completed');

    const source = repository.startImportRun({
      source: USAW_SOURCE,
      dataKind: 'source-observation',
    });
    repository.observe(
      observation({ dataKind: 'source-observation' }),
      source.importRunId,
    );
    repository.finishImportRun(source.importRunId, 'completed');

    expect(repository.size('synthetic-test-data')).toBe(1);
    expect(repository.size('source-observation')).toBe(1);
    expect(repository.size()).toBe(2);
  });

  it('filters, sorts, and paginates current synthetic observations', () => {
    const run = startSyntheticRun();
    repository.observe(observation(), run.importRunId);
    repository.observe(
      observation({
        tournamentExternalId: '910000002',
        tournamentName: 'Synthetic Ridge Duals',
        eventDate: '2026-01-17',
        resultsUrl: `${USAW_CATALOG_URL}/910000002/results`,
        placementsUrl: `${USAW_CATALOG_URL}/910000002/placements`,
      }),
      run.importRunId,
    );
    repository.observe(
      observation({
        tournamentExternalId: '910000003',
        tournamentName: 'Synthetic Lakeside Classic',
        eventDate: '2026-02-07',
        resultsUrl: `${USAW_CATALOG_URL}/910000003/results`,
        placementsUrl: `${USAW_CATALOG_URL}/910000003/placements`,
      }),
      run.importRunId,
    );
    repository.finishImportRun(run.importRunId, 'completed');

    const page = repository.query({
      dataKind: 'synthetic-test-data',
      q: 'synthetic',
      dateFrom: '2026-01-01',
      dateTo: '2026-01-31',
      sort: 'tournamentName',
      order: 'desc',
      page: 1,
      pageSize: 1,
    });

    expect(page.total).toBe(2);
    expect(page.items).toHaveLength(1);
    expect(page.items[0]?.tournamentName).toBe('Synthetic Ridge Duals');
  });

  it('does not expose staged observations until the import run completes', () => {
    const run = startSyntheticRun();
    repository.observe(observation(), run.importRunId);

    expect(repository.listCurrent('synthetic-test-data')).toEqual([]);
    expect(repository.size('synthetic-test-data')).toBe(0);

    repository.finishImportRun(run.importRunId, 'completed');
    expect(repository.size('synthetic-test-data')).toBe(1);
  });

  it('rolls back inserts, timestamp updates, and conflicts when an import fails', () => {
    const first = startSyntheticRun();
    repository.observe(
      observation(),
      first.importRunId,
      '2026-01-11T10:00:00.000Z',
    );
    repository.finishImportRun(first.importRunId, 'completed');

    const failed = startSyntheticRun();
    expect(
      repository.observe(
        observation({
          tournamentExternalId: '910000099',
          tournamentName: 'Synthetic Partial Insert',
          resultsUrl: `${USAW_CATALOG_URL}/910000099/results`,
          placementsUrl: `${USAW_CATALOG_URL}/910000099/placements`,
        }),
        failed.importRunId,
        '2026-01-12T10:00:00.000Z',
      ),
    ).toBe('inserted');
    expect(
      repository.observe(
        observation({ retrievedAt: '2026-01-12T10:00:00.000Z' }),
        failed.importRunId,
        '2026-01-12T10:00:00.000Z',
      ),
    ).toBe('duplicate');
    expect(
      repository.observe(
        observation({
          tournamentName: 'Synthetic Harbor Open Revised',
          retrievedAt: '2026-01-12T10:00:00.000Z',
        }),
        failed.importRunId,
        '2026-01-12T10:00:00.000Z',
      ),
    ).toBe('metadata-changed');
    repository.finishImportRun(failed.importRunId, 'failed');

    const stored = repository.listCurrent('synthetic-test-data');
    expect(stored).toHaveLength(1);
    expect(stored[0]?.tournamentExternalId).toBe('910000001');
    expect(stored[0]?.lastSeenAt).toBe('2026-01-11T10:00:00.000Z');
    expect(repository.listConflicts('synthetic-test-data')).toHaveLength(0);
    expect(repository.listImportRuns().at(-1)).toMatchObject({
      importRunId: failed.importRunId,
      status: 'failed',
      inserted: 0,
      duplicates: 0,
      metadataChanged: 0,
    });
  });
});
