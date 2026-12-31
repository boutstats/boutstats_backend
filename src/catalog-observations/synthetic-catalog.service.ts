import { Injectable, type OnModuleInit } from '@nestjs/common';
import { CatalogImportService } from './catalog-import.service.js';
import { isSyntheticCatalogApiEnabled } from './demo-mode.js';
import { InMemoryCatalogObservationRepository } from './in-memory-observation.repository.js';
import type { CatalogObservationRepository } from './observation.repository.js';
import type {
  CatalogObservationPage,
  CatalogObservationQuery,
  CatalogObservationRecord,
} from './observation.types.js';

export const SYNTHETIC_CATALOG_LABEL = 'Synthetic Test Data' as const;

export interface SyntheticCatalogItem {
  dataKind: 'synthetic-test-data';
  source: CatalogObservationRecord['source'];
  tournamentExternalId: string;
  tournamentName: string;
  eventDate: string;
  resultsUrl: string;
  placementsUrl: string;
  catalogUrl: string;
  retrievedAt: string;
}

export interface SyntheticCatalogResponse {
  dataKind: 'synthetic-test-data';
  label: typeof SYNTHETIC_CATALOG_LABEL;
  items: SyntheticCatalogItem[];
  page: number;
  pageSize: number;
  total: number;
  sort: CatalogObservationQuery['sort'];
  order: CatalogObservationQuery['order'];
}

function toItem(record: CatalogObservationRecord): SyntheticCatalogItem {
  if (record.dataKind !== 'synthetic-test-data') {
    throw new Error(
      'Synthetic catalog service cannot expose source observations',
    );
  }
  return {
    dataKind: 'synthetic-test-data',
    source: record.source,
    tournamentExternalId: record.tournamentExternalId,
    tournamentName: record.tournamentName,
    eventDate: record.eventDate,
    resultsUrl: record.resultsUrl,
    placementsUrl: record.placementsUrl,
    catalogUrl: record.catalogUrl,
    retrievedAt: record.retrievedAt,
  };
}

@Injectable()
export class SyntheticCatalogService implements OnModuleInit {
  private readonly repository: CatalogObservationRepository;
  private readonly importer: CatalogImportService;
  private loaded = false;

  constructor(
    repository: CatalogObservationRepository = new InMemoryCatalogObservationRepository(),
  ) {
    this.repository = repository;
    this.importer = new CatalogImportService(this.repository);
  }

  async onModuleInit(): Promise<void> {
    if (!isSyntheticCatalogApiEnabled()) return;
    await this.ensureLoaded();
  }

  async list(
    query: CatalogObservationQuery,
  ): Promise<SyntheticCatalogResponse> {
    await this.ensureLoaded();
    const syntheticQuery: CatalogObservationQuery = {
      ...query,
      dataKind: 'synthetic-test-data',
    };
    const page: CatalogObservationPage = {
      ...this.repository.query(syntheticQuery),
      page: syntheticQuery.page,
      pageSize: syntheticQuery.pageSize,
      sort: syntheticQuery.sort,
      order: syntheticQuery.order,
    };
    return {
      dataKind: 'synthetic-test-data',
      label: SYNTHETIC_CATALOG_LABEL,
      items: page.items
        .filter((record) => record.dataKind === 'synthetic-test-data')
        .map(toItem),
      page: page.page,
      pageSize: page.pageSize,
      total: page.total,
      sort: page.sort,
      order: page.order,
    };
  }

  getRepository(): CatalogObservationRepository {
    return this.repository;
  }

  private async ensureLoaded(): Promise<void> {
    if (this.loaded) return;
    await this.importer.importSyntheticCatalog();
    this.loaded = true;
  }
}
