import { NotFoundException } from '@nestjs/common';
import { SyntheticCatalogController } from './synthetic-catalog.controller.js';
import type { SyntheticCatalogService } from './synthetic-catalog.service.js';

describe('SyntheticCatalogController', () => {
  const originalNodeEnv = process.env.NODE_ENV;
  const originalDemoFlag = process.env.BOUTSTATS_SYNTHETIC_CATALOG_API;

  afterEach(() => {
    restoreEnv('NODE_ENV', originalNodeEnv);
    restoreEnv('BOUTSTATS_SYNTHETIC_CATALOG_API', originalDemoFlag);
  });

  it('returns 404 when the synthetic catalog API is disabled', async () => {
    process.env.NODE_ENV = 'production';
    delete process.env.BOUTSTATS_SYNTHETIC_CATALOG_API;
    const catalog = {
      list: async () => {
        throw new Error('list should not be called');
      },
    } as unknown as SyntheticCatalogService;
    const controller = new SyntheticCatalogController(catalog);

    expect(() => controller.list({})).toThrow(NotFoundException);
  });
});

function restoreEnv(name: string, value: string | undefined): void {
  if (value === undefined) {
    delete process.env[name];
  } else {
    process.env[name] = value;
  }
}
