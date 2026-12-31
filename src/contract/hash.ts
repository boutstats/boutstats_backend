import { createHash } from 'node:crypto';
import type { NormalizedCanonicalBout } from './types.js';

export function hashNormalizedBout(
  bout: Omit<NormalizedCanonicalBout, 'contentHash' | 'raw'>,
): string {
  return createHash('sha256')
    .update(
      JSON.stringify({
        source: bout.source,
        externalBoutId: bout.externalBoutId,
        tournamentName: bout.tournamentName,
        tournamentExternalId: bout.tournamentExternalId,
        eventDate: bout.eventDate,
        discipline: bout.discipline,
        ageDivision: bout.ageDivision,
        weightClass: bout.weightClass
          ? { value: bout.weightClass.value, unit: bout.weightClass.unit }
          : null,
        athleteAIdentityKey: bout.athleteA?.identityKey ?? null,
        athleteBIdentityKey: bout.athleteB?.identityKey ?? null,
        winnerIdentityKey: bout.winnerIdentityKey,
        winnerExternalId: bout.winnerExternalId,
        outcome: bout.outcome,
        method: bout.method,
        resultAvailableAt: bout.resultAvailableAt,
      }),
    )
    .digest('hex');
}
