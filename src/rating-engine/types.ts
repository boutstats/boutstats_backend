import type { RATING_ENGINE_CONTRACT_VERSION } from './version.js';

export type RatingEngineContractVersion =
  typeof RATING_ENGINE_CONTRACT_VERSION;

export type RatingEngineRunStatus =
  | 'succeeded'
  | 'failed'
  | 'timed_out'
  | 'rejected';

export type RatingEngineConfigValue = string | number | boolean | null;

export interface RatingEnginePassedConfig {
  configVersion: string;
  parameters: Record<string, RatingEngineConfigValue>;
}

export interface RatingEngineMatchInput {
  matchId: string;
  recordVersion: number;
  eventDate: string;
  discipline: string;
  athleteAId: string;
  athleteBId: string;
  winnerAthleteId: string;
  loserAthleteId: string;
  outcome: string;
  method: string | null;
}

export interface RatingEngineInput {
  contractVersion: string;
  snapshotId: string;
  cutoffAt: string;
  dataVersion: string;
  config: RatingEnginePassedConfig;
  matches: RatingEngineMatchInput[];
}

export interface RatingEngineHistoryPoint {
  eventDate: string;
  rating: string;
  rd: string | null;
}

export interface RatingEngineAthleteResult {
  athleteId: string;
  pool: string;
  rating: string;
  rd: string | null;
  lastBoutDate: string | null;
  rank: number | null;
  tier: string | null;
  percentile: string | null;
  eligibility: string | null;
  history: RatingEngineHistoryPoint[];
}

export interface RatingEngineError {
  code: string;
  message: string;
}

export interface RatingEngineOutput {
  runId: string;
  snapshotId: string;
  contractVersion: string;
  algorithmVersion: string;
  status: RatingEngineRunStatus;
  athletes: RatingEngineAthleteResult[];
  diagnostics: Record<string, unknown>;
  errors: RatingEngineError[];
}

export interface RatingEngineOutputValidationContext {
  snapshotId: string;
  cutoffAt: string;
  inputAthleteIds: readonly string[];
  expectedAthleteIds: readonly string[] | null;
}

export interface RatingEngineCallOptions {
  timeoutMs: number;
}

export interface RatingEngineAdapter {
  readonly kind: 'mock' | 'external';
  execute(
    input: RatingEngineInput,
    options: RatingEngineCallOptions,
  ): Promise<unknown>;
}

export interface ValidationSuccess<T> {
  ok: true;
  value: T;
}

export interface ValidationFailure {
  ok: false;
  reasons: string[];
}

export type ValidationResult<T> = ValidationSuccess<T> | ValidationFailure;

export interface PrismaRatingFieldMapping {
  contractField: string;
  prismaEntity: string;
  prismaField: string;
  notes: string;
}

export interface PublishedRatingPointer {
  pool: string;
  activeRunId: string;
  publishedAt: string;
}

export interface CandidateRatingRun {
  runId: string;
  snapshotId: string;
  accepted: boolean;
  output: RatingEngineOutput | null;
  reasons: string[];
}
