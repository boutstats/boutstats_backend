import type {
  RatingEngineInput,
  RatingEngineOutputValidationContext,
} from './types.js';

export function collectInputAthleteIds(
  input: RatingEngineInput,
): string[] {
  const ids = new Set<string>();
  for (const match of input.matches) {
    ids.add(match.athleteAId);
    ids.add(match.athleteBId);
  }
  return [...ids];
}

export function buildRatingEngineOutputValidationContext(
  input: RatingEngineInput,
  expectedAthleteIds: readonly string[] | null,
): RatingEngineOutputValidationContext {
  return {
    snapshotId: input.snapshotId,
    cutoffAt: input.cutoffAt,
    inputAthleteIds: collectInputAthleteIds(input),
    expectedAthleteIds,
  };
}
