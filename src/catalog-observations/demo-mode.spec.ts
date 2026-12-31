import { isSyntheticCatalogApiEnabled } from './demo-mode.js';

describe('isSyntheticCatalogApiEnabled', () => {
  it('is enabled in test mode and with the explicit demo flag', () => {
    expect(isSyntheticCatalogApiEnabled({ NODE_ENV: 'test' })).toBe(true);
    expect(
      isSyntheticCatalogApiEnabled({
        NODE_ENV: 'production',
        BOUTSTATS_SYNTHETIC_CATALOG_API: '1',
      }),
    ).toBe(true);
  });

  it('stays disabled by default outside demo/test mode', () => {
    expect(isSyntheticCatalogApiEnabled({ NODE_ENV: 'production' })).toBe(
      false,
    );
    expect(isSyntheticCatalogApiEnabled({ NODE_ENV: 'development' })).toBe(
      false,
    );
    expect(
      isSyntheticCatalogApiEnabled({
        NODE_ENV: 'production',
        BOUTSTATS_SYNTHETIC_CATALOG_API: '0',
      }),
    ).toBe(false);
  });
});
