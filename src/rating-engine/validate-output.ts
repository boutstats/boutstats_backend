import { parseIsoDate, parseIsoDateTime } from '../contract/text.js';
import type {
  RatingEngineAthleteResult,
  RatingEngineError,
  RatingEngineHistoryPoint,
  RatingEngineOutput,
  RatingEngineOutputValidationContext,
  RatingEngineRunStatus,
  ValidationResult,
} from './types.js';
import { SUPPORTED_RATING_ENGINE_CONTRACT_VERSIONS } from './version.js';

const RUN_STATUSES: readonly RatingEngineRunStatus[] = [
  'succeeded',
  'failed',
  'timed_out',
  'rejected',
];

const DECIMAL_STRING = /^-?\d+(?:\.\d+)?$/;

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isDecimalString(value: unknown): value is string {
  return typeof value === 'string' && DECIMAL_STRING.test(value);
}

function uniqueIds(values: readonly string[]): string[] {
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))];
}

function validateHistoryPoint(
  value: unknown,
  athleteIndex: number,
  historyIndex: number,
  reasons: string[],
): RatingEngineHistoryPoint | null {
  const prefix = `athletes[${athleteIndex}].history[${historyIndex}]`;
  if (!isPlainObject(value)) {
    reasons.push(`${prefix}.invalid_history_point`);
    return null;
  }

  const eventDate =
    typeof value.eventDate === 'string' ? parseIsoDate(value.eventDate) : null;
  if (!eventDate) reasons.push(`${prefix}.invalid_event_date`);
  if (!isDecimalString(value.rating)) reasons.push(`${prefix}.invalid_rating`);
  if (value.rd !== null && value.rd !== undefined && !isDecimalString(value.rd)) {
    reasons.push(`${prefix}.invalid_rd`);
  }

  if (!eventDate || !isDecimalString(value.rating)) return null;

  return {
    eventDate,
    rating: value.rating,
    rd: isDecimalString(value.rd) ? value.rd : null,
  };
}

function validateAthlete(
  value: unknown,
  index: number,
  seenAthleteIds: Set<string>,
  cutoffDate: string | null,
  reasons: string[],
): RatingEngineAthleteResult | null {
  const prefix = `athletes[${index}]`;
  if (!isPlainObject(value)) {
    reasons.push(`${prefix}.invalid_athlete`);
    return null;
  }

  if (!isNonEmptyString(value.athleteId)) {
    reasons.push(`${prefix}.missing_athlete_id`);
  } else if (seenAthleteIds.has(value.athleteId.trim())) {
    reasons.push(`${prefix}.duplicate_athlete_id`);
  } else {
    seenAthleteIds.add(value.athleteId.trim());
  }

  if (!isNonEmptyString(value.pool)) {
    reasons.push(`${prefix}.missing_pool`);
  }
  if (!isDecimalString(value.rating)) {
    reasons.push(`${prefix}.invalid_rating`);
  }
  if (value.rd !== null && value.rd !== undefined && !isDecimalString(value.rd)) {
    reasons.push(`${prefix}.invalid_rd`);
  }

  const lastBoutDate =
    value.lastBoutDate === null || value.lastBoutDate === undefined
      ? null
      : typeof value.lastBoutDate === 'string'
        ? parseIsoDate(value.lastBoutDate)
        : null;
  if (
    value.lastBoutDate !== null &&
    value.lastBoutDate !== undefined &&
    !lastBoutDate
  ) {
    reasons.push(`${prefix}.invalid_last_bout_date`);
  } else if (lastBoutDate && cutoffDate && lastBoutDate > cutoffDate) {
    reasons.push(`${prefix}.last_bout_date_after_cutoff`);
  }

  if (
    value.rank !== null &&
    value.rank !== undefined &&
    (typeof value.rank !== 'number' || !Number.isInteger(value.rank))
  ) {
    reasons.push(`${prefix}.invalid_rank`);
  }
  if (value.tier !== null && value.tier !== undefined && !isNonEmptyString(value.tier)) {
    reasons.push(`${prefix}.invalid_tier`);
  }
  if (
    value.percentile !== null &&
    value.percentile !== undefined &&
    !isDecimalString(value.percentile)
  ) {
    reasons.push(`${prefix}.invalid_percentile`);
  }
  if (
    value.eligibility !== null &&
    value.eligibility !== undefined &&
    !isNonEmptyString(value.eligibility)
  ) {
    reasons.push(`${prefix}.invalid_eligibility`);
  }

  const history: RatingEngineHistoryPoint[] = [];
  const seenHistoryDates = new Set<string>();
  if (value.history !== undefined) {
    if (!Array.isArray(value.history)) {
      reasons.push(`${prefix}.invalid_history`);
    } else {
      value.history.forEach((point, historyIndex) => {
        const validated = validateHistoryPoint(
          point,
          index,
          historyIndex,
          reasons,
        );
        if (!validated) return;

        const historyKey = `${isNonEmptyString(value.athleteId) ? value.athleteId.trim() : ''}::${
          isNonEmptyString(value.pool) ? value.pool.trim() : ''
        }::${validated.eventDate}`;
        if (seenHistoryDates.has(historyKey)) {
          reasons.push(
            `athletes[${index}].history[${historyIndex}].duplicate_history_event_date`,
          );
        } else {
          seenHistoryDates.add(historyKey);
        }

        if (cutoffDate && validated.eventDate > cutoffDate) {
          reasons.push(
            `athletes[${index}].history[${historyIndex}].history_event_date_after_cutoff`,
          );
        }

        history.push(validated);
      });
    }
  }

  if (
    !isNonEmptyString(value.athleteId) ||
    !isNonEmptyString(value.pool) ||
    !isDecimalString(value.rating)
  ) {
    return null;
  }

  return {
    athleteId: value.athleteId.trim(),
    pool: value.pool.trim(),
    rating: value.rating,
    rd: isDecimalString(value.rd) ? value.rd : null,
    lastBoutDate,
    rank:
      value.rank === undefined || value.rank === null
        ? null
        : (value.rank as number),
    tier: isNonEmptyString(value.tier) ? value.tier.trim() : null,
    percentile: isDecimalString(value.percentile) ? value.percentile : null,
    eligibility: isNonEmptyString(value.eligibility)
      ? value.eligibility.trim()
      : null,
    history,
  };
}

function validateErrors(value: unknown, reasons: string[]): RatingEngineError[] {
  if (!Array.isArray(value)) {
    reasons.push('invalid_errors');
    return [];
  }

  return value.flatMap((item, index) => {
    if (
      !isPlainObject(item) ||
      !isNonEmptyString(item.code) ||
      !isNonEmptyString(item.message)
    ) {
      reasons.push(`errors[${index}].invalid_error`);
      return [];
    }
    return [{ code: item.code.trim(), message: item.message.trim() }];
  });
}

function validateSucceededAthleteSet(
  athletes: RatingEngineAthleteResult[],
  context: RatingEngineOutputValidationContext,
  reasons: string[],
): void {
  const inputAthleteIds = new Set(uniqueIds(context.inputAthleteIds));
  athletes.forEach((athlete, index) => {
    if (!inputAthleteIds.has(athlete.athleteId)) {
      reasons.push(`athletes[${index}].unexpected_athlete_id`);
    }
  });

  if (context.expectedAthleteIds === null) {
    reasons.push('completeness_context_missing');
    return;
  }

  const expectedAthleteIds = uniqueIds(context.expectedAthleteIds);
  if (expectedAthleteIds.length === 0) {
    reasons.push('completeness_context_missing');
    return;
  }

  for (const expectedId of expectedAthleteIds) {
    if (!inputAthleteIds.has(expectedId)) {
      reasons.push('expected_athlete_not_in_input');
      break;
    }
  }

  const returnedAthleteIds = new Set(athletes.map((athlete) => athlete.athleteId));
  for (const expectedId of expectedAthleteIds) {
    if (!returnedAthleteIds.has(expectedId)) {
      reasons.push('incomplete_output');
      break;
    }
  }

  athletes.forEach((athlete, index) => {
    if (
      inputAthleteIds.has(athlete.athleteId) &&
      !expectedAthleteIds.includes(athlete.athleteId)
    ) {
      reasons.push(`athletes[${index}].athlete_not_in_expected_result_set`);
    }
  });
}

export function validateRatingEngineOutput(
  value: unknown,
  context: RatingEngineOutputValidationContext,
): ValidationResult<RatingEngineOutput> {
  const reasons: string[] = [];

  if (!isPlainObject(value)) {
    return { ok: false, reasons: ['invalid_output'] };
  }

  if (!isNonEmptyString(context.snapshotId)) {
    reasons.push('missing_validation_snapshot_id');
  }

  const cutoffAt = parseIsoDateTime(context.cutoffAt);
  if (!cutoffAt) {
    reasons.push('invalid_validation_cutoff_at');
  }
  const cutoffDate = cutoffAt ? cutoffAt.slice(0, 10) : null;

  if (!isNonEmptyString(value.runId)) reasons.push('missing_run_id');
  if (!isNonEmptyString(value.snapshotId)) {
    reasons.push('missing_snapshot_id');
  } else if (
    isNonEmptyString(context.snapshotId) &&
    value.snapshotId.trim() !== context.snapshotId.trim()
  ) {
    reasons.push('snapshot_mismatch');
  }

  if (
    isNonEmptyString(value.runId) &&
    isNonEmptyString(value.snapshotId) &&
    value.runId.trim() === value.snapshotId.trim()
  ) {
    reasons.push('run_id_equals_snapshot_id');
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

  if (!isNonEmptyString(value.algorithmVersion)) {
    reasons.push('missing_algorithm_version');
  }

  const status = RUN_STATUSES.includes(value.status as RatingEngineRunStatus)
    ? (value.status as RatingEngineRunStatus)
    : null;
  if (!status) reasons.push('unknown_status');

  if (!isPlainObject(value.diagnostics)) {
    reasons.push('invalid_diagnostics');
  }

  const errors = validateErrors(value.errors, reasons);
  const athletes: RatingEngineAthleteResult[] = [];
  const seenAthleteIds = new Set<string>();

  if (status === 'succeeded') {
    if (!Array.isArray(value.athletes) || value.athletes.length === 0) {
      reasons.push('incomplete_output');
    } else {
      value.athletes.forEach((athlete, index) => {
        const validated = validateAthlete(
          athlete,
          index,
          seenAthleteIds,
          cutoffDate,
          reasons,
        );
        if (validated) athletes.push(validated);
      });
      validateSucceededAthleteSet(athletes, context, reasons);
    }
    if (errors.length > 0) {
      reasons.push('succeeded_with_errors');
    }
  } else if (Array.isArray(value.athletes) && value.athletes.length > 0) {
    reasons.push('partial_result_on_unsuccessful_run');
  }

  if (
    reasons.length > 0 ||
    !isNonEmptyString(value.runId) ||
    !isNonEmptyString(value.snapshotId) ||
    !isNonEmptyString(value.contractVersion) ||
    !isNonEmptyString(value.algorithmVersion) ||
    !status ||
    !isPlainObject(value.diagnostics)
  ) {
    return { ok: false, reasons };
  }

  return {
    ok: true,
    value: {
      runId: value.runId.trim(),
      snapshotId: value.snapshotId.trim(),
      contractVersion: value.contractVersion.trim(),
      algorithmVersion: value.algorithmVersion.trim(),
      status,
      athletes,
      diagnostics: value.diagnostics,
      errors,
    },
  };
}
