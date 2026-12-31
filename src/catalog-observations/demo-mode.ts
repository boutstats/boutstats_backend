/**
 * Isolated synthetic catalog API is off unless the process is in test mode
 * or an explicit demo flag is set. This is not a production catalog switch.
 */
export function isSyntheticCatalogApiEnabled(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  return env.NODE_ENV === 'test' || env.BOUTSTATS_SYNTHETIC_CATALOG_API === '1';
}
