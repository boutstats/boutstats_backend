import { buildRatingEngineOutputValidationContext } from './output-context.js';
import type {
  RatingEngineInput,
  RatingEngineOutput,
  RatingEngineOutputValidationContext,
} from './types.js';
import {
  RATING_ENGINE_CONTRACT_VERSION,
  SYNTHETIC_MOCK_NOTICE,
} from './version.js';

export const SYNTHETIC_EXPECTED_ATHLETE_IDS = [
  'SYN-ATH-001',
  'SYN-ATH-002',
  'SYN-ATH-003',
] as const;

export const SYNTHETIC_RATING_ENGINE_INPUT: RatingEngineInput = {
  contractVersion: RATING_ENGINE_CONTRACT_VERSION,
  snapshotId: 'SYN-SNAP-001',
  cutoffAt: '2026-01-15T00:00:00.000Z',
  dataVersion: 'synthetic-data-v1',
  config: {
    configVersion: 'synthetic-config-v1',
    parameters: {
      note: 'opaque-fixture-only',
    },
  },
  matches: [
    {
      matchId: 'SYN-MATCH-001',
      recordVersion: 1,
      eventDate: '2026-01-10',
      discipline: 'folkstyle',
      athleteAId: 'SYN-ATH-001',
      athleteBId: 'SYN-ATH-002',
      winnerAthleteId: 'SYN-ATH-001',
      loserAthleteId: 'SYN-ATH-002',
      outcome: 'win',
      method: 'decision',
    },
    {
      matchId: 'SYN-MATCH-002',
      recordVersion: 1,
      eventDate: '2026-01-12',
      discipline: 'folkstyle',
      athleteAId: 'SYN-ATH-002',
      athleteBId: 'SYN-ATH-003',
      winnerAthleteId: 'SYN-ATH-003',
      loserAthleteId: 'SYN-ATH-002',
      outcome: 'win',
      method: null,
    },
  ],
};

export function syntheticOutputValidationContext(
  expectedAthleteIds: readonly string[] | null = SYNTHETIC_EXPECTED_ATHLETE_IDS,
): RatingEngineOutputValidationContext {
  return buildRatingEngineOutputValidationContext(
    SYNTHETIC_RATING_ENGINE_INPUT,
    expectedAthleteIds,
  );
}

export const SYNTHETIC_MOCK_OUTPUT: RatingEngineOutput = {
  runId: 'SYN-RUN-001',
  snapshotId: 'SYN-SNAP-001',
  contractVersion: RATING_ENGINE_CONTRACT_VERSION,
  algorithmVersion: 'synthetic-mock-0',
  status: 'succeeded',
  athletes: [
    {
      athleteId: 'SYN-ATH-001',
      pool: 'folkstyle',
      rating: '1111.11',
      rd: '222.22',
      lastBoutDate: '2026-01-10',
      rank: 7,
      tier: 'MOCK-TIER',
      percentile: '12.34',
      eligibility: 'synthetic-unconfirmed',
      history: [
        {
          eventDate: '2026-01-10',
          rating: '1111.11',
          rd: '222.22',
        },
      ],
    },
    {
      athleteId: 'SYN-ATH-002',
      pool: 'folkstyle',
      rating: '1222.22',
      rd: '233.33',
      lastBoutDate: '2026-01-12',
      rank: 8,
      tier: 'MOCK-TIER',
      percentile: '23.45',
      eligibility: 'synthetic-unconfirmed',
      history: [
        {
          eventDate: '2026-01-10',
          rating: '1222.22',
          rd: '233.33',
        },
        {
          eventDate: '2026-01-12',
          rating: '1222.22',
          rd: '233.33',
        },
      ],
    },
    {
      athleteId: 'SYN-ATH-003',
      pool: 'folkstyle',
      rating: '1333.33',
      rd: null,
      lastBoutDate: '2026-01-12',
      rank: null,
      tier: null,
      percentile: null,
      eligibility: null,
      history: [
        {
          eventDate: '2026-01-12',
          rating: '1333.33',
          rd: null,
        },
      ],
    },
  ],
  diagnostics: {
    synthetic: true,
    notice: SYNTHETIC_MOCK_NOTICE,
  },
  errors: [],
};

export const SYNTHETIC_FAILED_MOCK_OUTPUT: RatingEngineOutput = {
  runId: 'SYN-RUN-FAILED',
  snapshotId: 'SYN-SNAP-001',
  contractVersion: RATING_ENGINE_CONTRACT_VERSION,
  algorithmVersion: 'synthetic-mock-0',
  status: 'failed',
  athletes: [],
  diagnostics: {
    synthetic: true,
    notice: SYNTHETIC_MOCK_NOTICE,
  },
  errors: [
    {
      code: 'synthetic_engine_failure',
      message: 'Static mock failure. No rating was calculated.',
    },
  ],
};
