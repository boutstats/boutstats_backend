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
        weightClass: bout.weightClass,
        athleteA: bout.athleteA,
        athleteB: bout.athleteB,
        winnerName: bout.winnerName,
        outcome: bout.outcome,
        method: bout.method,
        sourceUrl: bout.sourceUrl,
        resultAvailableAt: bout.resultAvailableAt,
      }),
    )
    .digest('hex');
}
