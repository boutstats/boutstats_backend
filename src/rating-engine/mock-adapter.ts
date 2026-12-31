import { randomUUID } from 'node:crypto';
import type {
  RatingEngineAdapter,
  RatingEngineCallOptions,
  RatingEngineInput,
} from './types.js';
import {
  SYNTHETIC_FAILED_MOCK_OUTPUT,
  SYNTHETIC_MOCK_OUTPUT,
} from './synthetic-fixtures.js';

export type MockRatingEngineMode =
  | 'success'
  | 'failure'
  | 'timeout'
  | 'incomplete'
  | 'snapshot_mismatch'
  | 'throw';

function createSyntheticRunId(): string {
  return `SYN-RUN-${randomUUID()}`;
}

export class MockRatingEngineAdapter implements RatingEngineAdapter {
  readonly kind = 'mock' as const;

  constructor(private readonly mode: MockRatingEngineMode = 'success') {}

  execute(
    input: RatingEngineInput,
    options: RatingEngineCallOptions,
  ): Promise<unknown> {
    if (this.mode === 'timeout') {
      return new Promise((resolve) => {
        setTimeout(() => {
          resolve({
            ...SYNTHETIC_MOCK_OUTPUT,
            runId: createSyntheticRunId(),
            snapshotId: input.snapshotId,
          });
        }, options.timeoutMs + 25);
      });
    }

    if (this.mode === 'throw') {
      return Promise.reject(new Error('synthetic mock adapter failure'));
    }

    if (this.mode === 'failure') {
      return Promise.resolve({
        ...SYNTHETIC_FAILED_MOCK_OUTPUT,
        runId: createSyntheticRunId(),
        snapshotId: input.snapshotId,
      });
    }

    if (this.mode === 'incomplete') {
      return Promise.resolve({
        runId: createSyntheticRunId(),
        snapshotId: input.snapshotId,
        contractVersion: input.contractVersion,
        algorithmVersion: 'synthetic-mock-0',
        status: 'succeeded',
        diagnostics: SYNTHETIC_MOCK_OUTPUT.diagnostics,
        errors: [],
      });
    }

    if (this.mode === 'snapshot_mismatch') {
      return Promise.resolve({
        ...SYNTHETIC_MOCK_OUTPUT,
        runId: createSyntheticRunId(),
        snapshotId: 'SYN-SNAP-OTHER',
      });
    }

    return Promise.resolve({
      ...SYNTHETIC_MOCK_OUTPUT,
      runId: createSyntheticRunId(),
      snapshotId: input.snapshotId,
    });
  }
}
