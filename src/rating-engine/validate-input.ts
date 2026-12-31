import { parseIsoDate, parseIsoDateTime } from '../contract/text.js';
import type {
  RatingEngineInput,
  RatingEngineMatchInput,
  RatingEnginePassedConfig,
  ValidationResult,
} from './types.js';
import { SUPPORTED_RATING_ENGINE_CONTRACT_VERSIONS } from './version.js';

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isConfigValue(value: unknown): boolean {
  return (
    value === null ||
    typeof value === 'string' ||
    typeof value === 'boolean' ||
    (typeof value === 'number' && Number.isFinite(value))
  );
}

function validateConfig(
  value: unknown,
  reasons: string[],
): RatingEnginePassedConfig | null {
  if (!isPlainObject(value)) {
    reasons.push('missing_config');
    return null;
  }

  if (!isNonEmptyString(value.configVersion)) {
    reasons.push('missing_config_version');
  }

  if (!isPlainObject(value.parameters)) {
    reasons.push('invalid_config_parameters');
    return null;
  }

  for (const parameter of Object.values(value.parameters)) {
    if (!isConfigValue(parameter)) {
      reasons.push('invalid_config_parameters');
      break;
    }
  }

  if (!isNonEmptyString(value.configVersion)) {
    return null;
  }

  return {
    configVersion: value.configVersion.trim(),
    parameters: value.parameters as RatingEnginePassedConfig['parameters'],
  };
}

function validateMatch(
  value: unknown,
  index: number,
  cutoffDate: string | null,
  seenMatchIds: Set<string>,
  reasons: string[],
): RatingEngineMatchInput | null {
  const prefix = `matches[${index}]`;
  if (!isPlainObject(value)) {
    reasons.push(`${prefix}.invalid_match`);
    return null;
  }

  if (!isNonEmptyString(value.matchId)) {
    reasons.push(`${prefix}.missing_match_id`);
  } else if (seenMatchIds.has(value.matchId.trim())) {
    reasons.push(`${prefix}.duplicate_match_id`);
  } else {
    seenMatchIds.add(value.matchId.trim());
  }

  if (
    typeof value.recordVersion !== 'number' ||
    !Number.isInteger(value.recordVersion) ||
    value.recordVersion < 1
  ) {
    reasons.push(`${prefix}.invalid_record_version`);
  }

  const eventDate =
    typeof value.eventDate === 'string' ? parseIsoDate(value.eventDate) : null;
  if (!value.eventDate) {
    reasons.push(`${prefix}.missing_event_date`);
  } else if (!eventDate) {
    reasons.push(`${prefix}.invalid_event_date`);
  } else if (cutoffDate && eventDate > cutoffDate) {
    reasons.push(`${prefix}.event_date_after_cutoff`);
  }

  if (!isNonEmptyString(value.discipline)) {
    reasons.push(`${prefix}.missing_discipline`);
  }

  const athleteAId = isNonEmptyString(value.athleteAId)
    ? value.athleteAId.trim()
    : null;
  const athleteBId = isNonEmptyString(value.athleteBId)
    ? value.athleteBId.trim()
    : null;
  if (!athleteAId) reasons.push(`${prefix}.missing_athlete_a_id`);
  if (!athleteBId) reasons.push(`${prefix}.missing_athlete_b_id`);
  if (athleteAId && athleteBId && athleteAId === athleteBId) {
    reasons.push(`${prefix}.same_athlete_on_both_sides`);
  }

  const winnerAthleteId = isNonEmptyString(value.winnerAthleteId)
    ? value.winnerAthleteId.trim()
    : null;
  const loserAthleteId = isNonEmptyString(value.loserAthleteId)
    ? value.loserAthleteId.trim()
    : null;
  if (!winnerAthleteId) reasons.push(`${prefix}.missing_winner_athlete_id`);
  if (!loserAthleteId) reasons.push(`${prefix}.missing_loser_athlete_id`);

  if (
    winnerAthleteId &&
    athleteAId &&
    athleteBId &&
    winnerAthleteId !== athleteAId &&
    winnerAthleteId !== athleteBId
  ) {
    reasons.push(`${prefix}.winner_not_participant`);
  }

  if (
    loserAthleteId &&
    athleteAId &&
    athleteBId &&
    loserAthleteId !== athleteAId &&
    loserAthleteId !== athleteBId
  ) {
    reasons.push(`${prefix}.loser_not_participant`);
  }

  if (winnerAthleteId && loserAthleteId && winnerAthleteId === loserAthleteId) {
    reasons.push(`${prefix}.winner_equals_loser`);
  }

  if (
    winnerAthleteId &&
    loserAthleteId &&
    athleteAId &&
    athleteBId &&
    winnerAthleteId !== loserAthleteId &&
    new Set([winnerAthleteId, loserAthleteId]).size === 2 &&
    !(
      (winnerAthleteId === athleteAId && loserAthleteId === athleteBId) ||
      (winnerAthleteId === athleteBId && loserAthleteId === athleteAId)
    )
  ) {
    reasons.push(`${prefix}.winner_loser_not_covering_participants`);
  }

  if (!isNonEmptyString(value.outcome)) {
    reasons.push(`${prefix}.missing_outcome`);
  }

  if (!('method' in value)) {
    reasons.push(`${prefix}.missing_method`);
  } else if (value.method !== null && !isNonEmptyString(value.method)) {
    reasons.push(`${prefix}.invalid_method`);
  }

  if (
    !isNonEmptyString(value.matchId) ||
    typeof value.recordVersion !== 'number' ||
    !eventDate ||
    !isNonEmptyString(value.discipline) ||
    !athleteAId ||
    !athleteBId ||
    !winnerAthleteId ||
    !loserAthleteId ||
    !isNonEmptyString(value.outcome) ||
    !('method' in value)
  ) {
    return null;
  }

  return {
    matchId: value.matchId.trim(),
    recordVersion: value.recordVersion,
    eventDate,
    discipline: value.discipline.trim(),
    athleteAId,
    athleteBId,
    winnerAthleteId,
    loserAthleteId,
    outcome: value.outcome.trim(),
    method:
      value.method === null
        ? null
        : isNonEmptyString(value.method)
          ? value.method.trim()
          : null,
  };
}

export function validateRatingEngineInput(
  value: unknown,
): ValidationResult<RatingEngineInput> {
  const reasons: string[] = [];

  if (!isPlainObject(value)) {
    return { ok: false, reasons: ['invalid_input'] };
  }

  if (!isNonEmptyString(value.contractVersion)) {
    reasons.push('missing_contract_version');
  } else if (
    !SUPPORTED_RATING_ENGINE_CONTRACT_VERSIONS.includes(
      value.contractVersion as (typeof SUPPORTED_RATING_ENGINE_CONTRACT_VERSIONS)[number],
    )
  ) {
    reasons.push('incompatible_contract_version');
  }

  if (!isNonEmptyString(value.snapshotId)) {
    reasons.push('missing_snapshot_id');
  }

  const cutoffAt =
    typeof value.cutoffAt === 'string' ? parseIsoDateTime(value.cutoffAt) : null;
  if (!value.cutoffAt) {
    reasons.push('missing_cutoff_at');
  } else if (!cutoffAt) {
    reasons.push('invalid_cutoff_at');
  }

  if (!isNonEmptyString(value.dataVersion)) {
    reasons.push('missing_data_version');
  }

  const config = validateConfig(value.config, reasons);
  const cutoffDate = cutoffAt ? cutoffAt.slice(0, 10) : null;

  if (!Array.isArray(value.matches)) {
    reasons.push('missing_matches');
  } else if (value.matches.length === 0) {
    reasons.push('empty_matches');
  }

  const matches: RatingEngineMatchInput[] = [];
  const seenMatchIds = new Set<string>();
  if (Array.isArray(value.matches)) {
    value.matches.forEach((match, index) => {
      const validated = validateMatch(
        match,
        index,
        cutoffDate,
        seenMatchIds,
        reasons,
      );
      if (validated) matches.push(validated);
    });
  }

  if (
    reasons.length > 0 ||
    !isNonEmptyString(value.contractVersion) ||
    !isNonEmptyString(value.snapshotId) ||
    !cutoffAt ||
    !isNonEmptyString(value.dataVersion) ||
    !config
  ) {
    return { ok: false, reasons };
  }

  return {
    ok: true,
    value: {
      contractVersion: value.contractVersion.trim(),
      snapshotId: value.snapshotId.trim(),
      cutoffAt,
      dataVersion: value.dataVersion.trim(),
      config,
      matches,
    },
  };
}
