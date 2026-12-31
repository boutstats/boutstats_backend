import { Module } from '@nestjs/common';
import { SyntheticCatalogController } from './synthetic-catalog.controller.js';
import { SyntheticCatalogService } from './synthetic-catalog.service.js';

@Module({
  controllers: [SyntheticCatalogController],
  providers: [
    {
      provide: SyntheticCatalogService,
      useFactory: () => new SyntheticCatalogService(),
    },
  ],
  exports: [SyntheticCatalogService],
})
export class SyntheticCatalogModule {}
