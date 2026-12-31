import type { NormalizedBout, RawBoutFields } from '../ingestion/types.js';
import type { RawCanonicalBout } from './types.js';
import { CONTRACT_VERSION } from './version.js';

export interface SyntheticCanonicalContext {
  retrievedAt: string;
  importRunId: string;
  discipline?: string | null;
  ageDivision?: string | null;
  tournamentExternalId?: string | null;
  outcome?: string | null;
  resultAvailableAt?: string | null;
  winnerExternalId?: string | null;
}

function payloadFromRaw(raw: RawBoutFields): Record<string, string | null> {
  return {
    boutId: raw.boutId,
    tournament: raw.tournament,
    eventDate: raw.eventDate,
    athleteA: raw.athleteA,
    clubA: raw.clubA,
    athleteASourceId: raw.athleteASourceId,
    athleteB: raw.athleteB,
    clubB: raw.clubB,
    athleteBSourceId: raw.athleteBSourceId,
    winner: raw.winner,
    method: raw.method,
    weightClass: raw.weightClass,
  };
}

export function rawCanonicalFromSyntheticFields(
  raw: RawBoutFields,
  source: string,
  sourceUrl: string,
  context: SyntheticCanonicalContext,
): RawCanonicalBout {
  return {
    contractVersion: CONTRACT_VERSION,
    source,
    externalBoutId: raw.boutId,
    tournamentName: raw.tournament,
    tournamentExternalId: context.tournamentExternalId ?? null,
    eventDate: raw.eventDate,
    discipline: context.discipline ?? null,
    ageDivision: context.ageDivision ?? null,
    weightClass: raw.weightClass,
    athleteAName: raw.athleteA,
    athleteAExternalId: raw.athleteASourceId,
    athleteAClub: raw.clubA,
    athleteBName: raw.athleteB,
    athleteBExternalId: raw.athleteBSourceId,
    athleteBClub: raw.clubB,
    winnerName: raw.winner,
    winnerExternalId: context.winnerExternalId ?? null,
    outcome: context.outcome ?? null,
    method: raw.method,
    sourceUrl,
    resultAvailableAt: context.resultAvailableAt ?? null,
    retrievedAt: context.retrievedAt,
    importRunId: context.importRunId,
    rawPayload: payloadFromRaw(raw),
  };
}

export function rawCanonicalFromNormalizedBout(
  bout: NormalizedBout,
  context: SyntheticCanonicalContext,
): RawCanonicalBout {
  return rawCanonicalFromSyntheticFields(
    {
      boutId: bout.boutId,
      tournament: bout.tournament,
      eventDate: bout.eventDate,
      athleteA: bout.athleteA,
      clubA: bout.clubA,
      athleteASourceId: bout.athleteASourceId,
      athleteB: bout.athleteB,
      clubB: bout.clubB,
      athleteBSourceId: bout.athleteBSourceId,
      winner: bout.winner,
      method: bout.method,
      weightClass: bout.weightClass,
    },
    bout.source,
    bout.pageUrl,
    context,
  );
}
