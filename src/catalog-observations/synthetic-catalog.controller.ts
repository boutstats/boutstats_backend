import { Controller, Get, NotFoundException, Query } from '@nestjs/common';
import { isSyntheticCatalogApiEnabled } from './demo-mode.js';
import { parseCatalogObservationQuery } from './query.js';
import {
  SyntheticCatalogService,
  type SyntheticCatalogResponse,
} from './synthetic-catalog.service.js';

@Controller('api/synthetic/tournaments')
export class SyntheticCatalogController {
  constructor(private readonly catalog: SyntheticCatalogService) {}

  @Get()
  list(
    @Query() query: Record<string, string | string[] | undefined>,
  ): Promise<SyntheticCatalogResponse> {
    if (!isSyntheticCatalogApiEnabled()) {
      throw new NotFoundException('Synthetic tournament catalog is disabled');
    }
    return this.catalog.list(parseCatalogObservationQuery(query));
  }
}
