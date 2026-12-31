import {
  USAW_CATALOG_URL,
  USAW_SOURCE,
} from '../ingestion/usaw-catalog/catalog.dto.js';
import type { UsawTournamentCatalogDto } from '../ingestion/usaw-catalog/catalog.dto.js';
import { InMemoryCatalogObservationRepository } from './in-memory-observation.repository.js';
import { SyntheticCatalogService } from './synthetic-catalog.service.js';

function observation(
  overrides: Partial<UsawTournamentCatalogDto> = {},
): UsawTournamentCatalogDto {
  return {
    dataKind: 'synthetic-test-data',
    source: USAW_SOURCE,
    tournamentExternalId: '920000001',
    tournamentName: 'Synthetic Isolation Cup',
    eventDate: '2026-05-01',
    resultsUrl: `${USAW_CATALOG_URL}/920000001/results`,
    placementsUrl: `${USAW_CATALOG_URL}/920000001/placements`,
    catalogUrl: USAW_CATALOG_URL,
    retrievedAt: '2026-05-02T10:00:00.000Z',
    ...overrides,
  };
}

describe('SyntheticCatalogService isolation', () => {
  it('never returns source-observation rows under the synthetic label', async () => {
    const repository = new InMemoryCatalogObservationRepository();

    const synthetic = repository.startImportRun({
      source: USAW_SOURCE,
      dataKind: 'synthetic-test-data',
    });
    repository.observe(observation(), synthetic.importRunId);
    repository.finishImportRun(synthetic.importRunId, 'completed');

    const source = repository.startImportRun({
      source: USAW_SOURCE,
      dataKind: 'source-observation',
    });
    repository.observe(
      observation({
        dataKind: 'source-observation',
        tournamentExternalId: '920000001',
        tournamentName: 'Source Isolation Cup',
      }),
      source.importRunId,
    );
    repository.observe(
      observation({
        dataKind: 'source-observation',
        tournamentExternalId: '920000099',
        tournamentName: 'Source Only Event',
        resultsUrl: `${USAW_CATALOG_URL}/920000099/results`,
        placementsUrl: `${USAW_CATALOG_URL}/920000099/placements`,
      }),
      source.importRunId,
    );
    repository.finishImportRun(source.importRunId, 'completed');

    const service = new SyntheticCatalogService(repository);
    const listed = await service.list({
      dataKind: 'source-observation',
      sort: 'eventDate',
      order: 'asc',
      page: 1,
      pageSize: 25,
    });

    expect(listed.dataKind).toBe('synthetic-test-data');
    expect(listed.label).toBe('Synthetic Test Data');
    expect(listed.items.length).toBeGreaterThan(0);
    expect(
      listed.items.every((item) => item.dataKind === 'synthetic-test-data'),
    ).toBe(true);
    expect(
      listed.items.some((item) => item.tournamentName.startsWith('Source ')),
    ).toBe(false);
    expect(
      listed.items.some((item) => item.tournamentExternalId === '920000099'),
    ).toBe(false);
    expect(
      listed.items.find((item) => item.tournamentExternalId === '920000001')
        ?.tournamentName,
    ).toBe('Synthetic Isolation Cup');
    expect(repository.size('source-observation')).toBe(2);
  });
});
