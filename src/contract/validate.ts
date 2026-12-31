import { resolveWinner } from './winner.js';
import type {
  NormalizedCanonicalBout,
  PipelineRecord,
  QuarantineRecord,
  ValidatedCanonicalBout,
} from './types.js';
import { hashNormalizedBout } from './hash.js';
import { parseHttpUrl } from './text.js';
import { hasKnownWeightUnit, isPositiveFiniteWeight } from './weight.js';

function quarantine(
  reasons: string[],
  normalized: NormalizedCanonicalBout,
): QuarantineRecord {
  return {
    disposition: 'quarantine',
    reasons,
    raw: normalized.raw,
    normalized,
  };
}

export function validateNormalizedBout(
  bout: NormalizedCanonicalBout,
): PipelineRecord {
  const reasons: string[] = [];

  if (!bout.source) reasons.push('missing_source');
  if (!bout.externalBoutId) reasons.push('missing_external_bout_id');
  if (!bout.tournamentName) reasons.push('missing_tournament');
  if (!bout.raw.eventDate) reasons.push('missing_event_date');
  else if (!bout.eventDate) reasons.push('invalid_event_date');
  if (!bout.disciplineRaw) reasons.push('missing_discipline');
  else if (!bout.discipline) reasons.push('unknown_discipline');
  if (!bout.ageDivisionRaw) reasons.push('missing_age_division');
  else if (!bout.ageDivision) reasons.push('unknown_age_division');
  if (!bout.weightClass) reasons.push('missing_weight_class');
  else if (!hasKnownWeightUnit(bout.weightClass)) {
    if (bout.weightClass.unit === null && bout.weightClass.value !== null) {
      reasons.push('unknown_weight_unit');
    } else if (
      bout.weightClass.value !== null &&
      !isPositiveFiniteWeight(bout.weightClass.value)
    ) {
      reasons.push('invalid_weight_value');
    } else {
      reasons.push('unparsed_weight_class');
    }
  }
  if (!bout.athleteA) reasons.push('missing_athlete_a');
  if (!bout.athleteB) reasons.push('missing_athlete_b');
  if (bout.athleteA && !bout.athleteA.externalId) {
    reasons.push('missing_athlete_a_external_id');
  }
  if (bout.athleteB && !bout.athleteB.externalId) {
    reasons.push('missing_athlete_b_external_id');
  }
  if (
    bout.athleteA?.identityKey &&
    bout.athleteB?.identityKey &&
    bout.athleteA.identityKey === bout.athleteB.identityKey
  ) {
    reasons.push('same_athlete_on_both_sides');
  }

  const winner = resolveWinner(bout);
  if (!winner.ok) reasons.push(winner.reason);

  if (!bout.methodRaw) reasons.push('missing_method');
  else if (!bout.method) reasons.push('unknown_method');
  if (bout.outcomeRaw && !bout.outcome) reasons.push('unknown_outcome');
  if (!bout.raw.sourceUrl) reasons.push('missing_source_url');
  else if (!parseHttpUrl(bout.raw.sourceUrl.trim())) {
    reasons.push('invalid_source_url');
  }
  if (!bout.retrievedAt) reasons.push('missing_or_invalid_retrieved_at');
  if (!bout.importRunId) reasons.push('missing_import_run_id');
  if (bout.raw.resultAvailableAt && !bout.resultAvailableAt) {
    reasons.push('invalid_result_available_at');
  }

  if (reasons.length > 0 || !winner.ok) {
    return quarantine(reasons, bout);
  }

  const validated: ValidatedCanonicalBout = {
    ...bout,
    externalBoutId: bout.externalBoutId!,
    identityKey: bout.identityKey!,
    tournamentName: bout.tournamentName!,
    eventDate: bout.eventDate!,
    discipline: bout.discipline!,
    ageDivision: bout.ageDivision!,
    weightClass: bout.weightClass as ValidatedCanonicalBout['weightClass'],
    athleteA: bout.athleteA as ValidatedCanonicalBout['athleteA'],
    athleteB: bout.athleteB as ValidatedCanonicalBout['athleteB'],
    winnerName: winner.winner.displayName,
    winnerExternalId: winner.winner.externalId,
    winnerIdentityKey: winner.winner.identityKey,
    method: bout.method!,
    sourceUrl: parseHttpUrl(bout.raw.sourceUrl!.trim())!,
    retrievedAt: bout.retrievedAt!,
    importRunId: bout.importRunId!,
  };
  validated.contentHash = hashNormalizedBout(validated);
  return { disposition: 'validated', bout: validated };
}
