import {
  lookupAlias,
  PROPOSED_AGE_DIVISION_ALIASES,
  PROPOSED_DISCIPLINE_ALIASES,
  PROPOSED_METHOD_ALIASES,
  PROPOSED_OUTCOME_ALIASES,
} from './dictionaries.js';
import { hashNormalizedBout } from './hash.js';
import {
  athleteIdentityKey,
  boutIdentityKey,
  tournamentIdentityKey,
} from './identity.js';
import {
  normalizeAliasKey,
  parseIsoDate,
  parseIsoDateTime,
  trimToNull,
} from './text.js';
import type {
  NormalizedAthlete,
  NormalizedCanonicalBout,
  RawCanonicalBout,
} from './types.js';
import { CONTRACT_VERSION } from './version.js';
import { parseWeightClass } from './weight.js';

function normalizeAthlete(
  source: string | null,
  name: string | null,
  externalId: string | null,
  clubName: string | null,
): NormalizedAthlete | null {
  const displayName = trimToNull(name);
  if (!displayName) return null;

  const normalizedExternalId = trimToNull(externalId);
  return {
    displayName,
    externalId: normalizedExternalId,
    clubName: trimToNull(clubName),
    identityKey:
      source && normalizedExternalId
        ? athleteIdentityKey(source, normalizedExternalId)
        : null,
  };
}

export function normalizeRawBout(raw: RawCanonicalBout): NormalizedCanonicalBout {
  const source = trimToNull(raw.source) ?? '';
  const externalBoutId = trimToNull(raw.externalBoutId);
  const tournamentExternalId = trimToNull(raw.tournamentExternalId);
  const disciplineRaw = trimToNull(raw.discipline);
  const ageDivisionRaw = trimToNull(raw.ageDivision);
  const methodRaw = trimToNull(raw.method);
  const outcomeRaw = trimToNull(raw.outcome);

  const withoutHash: Omit<NormalizedCanonicalBout, 'contentHash' | 'raw'> = {
    contractVersion: CONTRACT_VERSION,
    source,
    externalBoutId,
    identityKey:
      source && externalBoutId ? boutIdentityKey(source, externalBoutId) : null,
    tournamentName: trimToNull(raw.tournamentName),
    tournamentExternalId,
    tournamentIdentityKey:
      source && tournamentExternalId
        ? tournamentIdentityKey(source, tournamentExternalId)
        : null,
    eventDate: parseIsoDate(trimToNull(raw.eventDate)),
    disciplineRaw,
    discipline: disciplineRaw
      ? lookupAlias(
          PROPOSED_DISCIPLINE_ALIASES,
          normalizeAliasKey(disciplineRaw),
        )
      : null,
    ageDivisionRaw,
    ageDivision: ageDivisionRaw
      ? lookupAlias(
          PROPOSED_AGE_DIVISION_ALIASES,
          normalizeAliasKey(ageDivisionRaw),
        )
      : null,
    weightClass: parseWeightClass(raw.weightClass),
    athleteA: normalizeAthlete(
      source || null,
      raw.athleteAName,
      raw.athleteAExternalId,
      raw.athleteAClub,
    ),
    athleteB: normalizeAthlete(
      source || null,
      raw.athleteBName,
      raw.athleteBExternalId,
      raw.athleteBClub,
    ),
    winnerName: trimToNull(raw.winnerName),
    outcomeRaw,
    outcome: outcomeRaw
      ? lookupAlias(PROPOSED_OUTCOME_ALIASES, normalizeAliasKey(outcomeRaw))
      : null,
    methodRaw,
    method: methodRaw
      ? lookupAlias(PROPOSED_METHOD_ALIASES, normalizeAliasKey(methodRaw))
      : null,
    sourceUrl: trimToNull(raw.sourceUrl),
    resultAvailableAt: parseIsoDateTime(trimToNull(raw.resultAvailableAt)),
    retrievedAt: parseIsoDateTime(trimToNull(raw.retrievedAt)),
    importRunId: trimToNull(raw.importRunId),
  };

  return {
    ...withoutHash,
    contentHash: hashNormalizedBout(withoutHash),
    raw,
  };
}
