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
  private readonly repository: CatalogObservationRepository =
    new InMemoryCatalogObservationRepository();
  private readonly importer = new CatalogImportService(this.repository);
  private loaded = false;

  async onModuleInit(): Promise<void> {
    if (!isSyntheticCatalogApiEnabled()) return;
    await this.ensureLoaded();
  }

  async list(
    query: CatalogObservationQuery,
  ): Promise<SyntheticCatalogResponse> {
    await this.ensureLoaded();
    const page: CatalogObservationPage = {
      ...this.repository.query(query),
      page: query.page,
      pageSize: query.pageSize,
      sort: query.sort,
      order: query.order,
    };
    return {
      dataKind: 'synthetic-test-data',
      label: SYNTHETIC_CATALOG_LABEL,
      items: page.items.map(toItem),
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
