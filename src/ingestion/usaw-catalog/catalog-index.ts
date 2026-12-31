import type { UsawTournamentCatalogDto } from './catalog.dto.js';

function candidateKey(record: UsawTournamentCatalogDto): string {
  return JSON.stringify([
    record.dataKind,
    record.source,
    record.tournamentExternalId,
  ]);
}

function sameMetadata(
  first: UsawTournamentCatalogDto,
  second: UsawTournamentCatalogDto,
): boolean {
  return (
    first.tournamentName === second.tournamentName &&
    first.eventDate === second.eventDate &&
    first.resultsUrl === second.resultsUrl &&
    first.placementsUrl === second.placementsUrl
  );
}

/**
 * Temporary observation index, not an approved cross-run identity policy.
 * Conflicting candidates are excluded until reviewed; timestamps alone are
 * not changes. Keep synthetic observations separate from source observations.
 */
export class UsawCatalogIndex {
  private readonly entries = new Map<string, UsawTournamentCatalogDto>();
  private readonly conflicts = new Set<string>();

  observe(
    record: UsawTournamentCatalogDto,
  ): 'inserted' | 'duplicate' | 'conflict' {
    const key = candidateKey(record);
    if (this.conflicts.has(key)) return 'conflict';

    const previous = this.entries.get(key);
    if (!previous) {
      this.entries.set(key, { ...record });
      return 'inserted';
    }

    if (sameMetadata(previous, record)) return 'duplicate';

    this.entries.delete(key);
    this.conflicts.add(key);
    return 'conflict';
  }

  records(): UsawTournamentCatalogDto[] {
    return Array.from(this.entries.values(), (record) => ({ ...record }));
  }
}
