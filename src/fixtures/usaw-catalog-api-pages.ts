import {
  syntheticCatalogPage,
  syntheticCatalogRow,
} from './usaw-catalog-pages.js';

// Invented catalog rows for the isolated synthetic read API.
// Names and IDs are fictional and are not USA Wrestling records.
export const SYNTHETIC_USAW_CATALOG_API = syntheticCatalogPage([
  syntheticCatalogRow('910000001', 'Synthetic Harbor Open', '01/10/2026'),
  syntheticCatalogRow('910000002', 'Synthetic Ridge Duals', '01/17/2026'),
  syntheticCatalogRow('910000003', 'Synthetic Lakeside Classic', '02/07/2026'),
  syntheticCatalogRow(
    '910000004',
    'Synthetic North Mat Invitational',
    '02/14/2026',
  ),
  syntheticCatalogRow('910000005', 'Synthetic Prairie Open', '03/01/2026'),
  syntheticCatalogRow('910000006', 'Synthetic Harbor Open', '03/08/2026'),
  syntheticCatalogRow('910000007', 'Synthetic Valley Folkstyle', '03/15/2026'),
  syntheticCatalogRow('910000008', 'Synthetic Summit Duals', '04/04/2026'),
]);
