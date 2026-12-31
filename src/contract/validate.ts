import { namesEqual } from './identity.js';
import type {
  NormalizedCanonicalBout,
  PipelineRecord,
  QuarantineRecord,
  ValidatedCanonicalBout,
} from './types.js';
import { hasKnownWeightUnit } from './weight.js';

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
    reasons.push(
      bout.weightClass.unit === null && bout.weightClass.value !== null
        ? 'unknown_weight_unit'
        : 'unparsed_weight_class',
    );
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
  if (!bout.winnerName) reasons.push('missing_winner');
  else if (
    bout.athleteA &&
    bout.athleteB &&
    !namesEqual(bout.winnerName, bout.athleteA.displayName) &&
    !namesEqual(bout.winnerName, bout.athleteB.displayName)
  ) {
    reasons.push('winner_not_participant');
  }
  if (!bout.methodRaw) reasons.push('missing_method');
  else if (!bout.method) reasons.push('unknown_method');
  if (bout.outcomeRaw && !bout.outcome) reasons.push('unknown_outcome');
  if (!bout.sourceUrl) reasons.push('missing_source_url');
  if (!bout.retrievedAt) reasons.push('missing_or_invalid_retrieved_at');
  if (!bout.importRunId) reasons.push('missing_import_run_id');
  if (bout.raw.resultAvailableAt && !bout.resultAvailableAt) {
    reasons.push('invalid_result_available_at');
  }

  if (reasons.length > 0) {
    return quarantine(reasons, bout);
  }

  const validated = bout as ValidatedCanonicalBout;
  return { disposition: 'validated', bout: validated };
}
