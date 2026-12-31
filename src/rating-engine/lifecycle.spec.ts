import {
  InMemoryPublicationHold,
  runRatingEngineContract,
} from './lifecycle.js';
import { MockRatingEngineAdapter } from './mock-adapter.js';
import {
  SYNTHETIC_EXPECTED_ATHLETE_IDS,
  SYNTHETIC_RATING_ENGINE_INPUT,
} from './synthetic-fixtures.js';
import type { RatingEngineAdapter, RatingEngineInput } from './types.js';

class DelayedFailureAdapter implements RatingEngineAdapter {
  readonly kind = 'mock' as const;

  execute(
    _input: RatingEngineInput,
    _options: { timeoutMs: number },
  ): Promise<unknown> {
    return new Promise((_, reject) => {
      setTimeout(() => {
        reject(new Error('delayed synthetic mock adapter failure'));
      }, 40);
    });
  }
}

describe('rating engine run lifecycle', () => {
  it('accepts a complete mock run bound to the input snapshot', async () => {
    const hold = new InMemoryPublicationHold();
    const result = await runRatingEngineContract({
      input: SYNTHETIC_RATING_ENGINE_INPUT,
      adapter: new MockRatingEngineAdapter('success'),
      timeoutMs: 50,
      hold,
      expectedAthleteIds: SYNTHETIC_EXPECTED_ATHLETE_IDS,
    });

    expect(result.accepted).toBe(true);
    expect(result.snapshotId).toBe('SYN-SNAP-001');
    expect(result.output?.athletes).toHaveLength(3);
    expect(result.runId).not.toBe(result.snapshotId);
  });

  it('does not call a successful publication path for invalid input', async () => {
    const hold = new InMemoryPublicationHold();
    hold.seedPublished({
      pool: 'folkstyle',
      activeRunId: 'PREV-RUN',
      publishedAt: '2026-01-01T00:00:00.000Z',
    });

    const result = await runRatingEngineContract({
      input: { snapshotId: 'SYN-SNAP-001' },
      adapter: new MockRatingEngineAdapter('success'),
      timeoutMs: 50,
      hold,
      expectedAthleteIds: SYNTHETIC_EXPECTED_ATHLETE_IDS,
    });

    expect(result.accepted).toBe(false);
    expect(hold.getPublished()?.activeRunId).toBe('PREV-RUN');
  });

  it('keeps the previous published pointer after timeout, failure, incomplete output, and snapshot mismatch', async () => {
    const hold = new InMemoryPublicationHold();
    hold.seedPublished({
      pool: 'folkstyle',
      activeRunId: 'PREV-RUN',
      publishedAt: '2026-01-01T00:00:00.000Z',
    });

    const timeout = await runRatingEngineContract({
      input: SYNTHETIC_RATING_ENGINE_INPUT,
      adapter: new MockRatingEngineAdapter('timeout'),
      timeoutMs: 10,
      hold,
      expectedAthleteIds: SYNTHETIC_EXPECTED_ATHLETE_IDS,
    });
    expect(timeout.accepted).toBe(false);
    expect(timeout.reasons).toContain('engine_timeout');

    const failure = await runRatingEngineContract({
      input: SYNTHETIC_RATING_ENGINE_INPUT,
      adapter: new MockRatingEngineAdapter('throw'),
      timeoutMs: 50,
      hold,
      expectedAthleteIds: SYNTHETIC_EXPECTED_ATHLETE_IDS,
    });
    expect(failure.reasons).toContain('engine_failure');

    const incomplete = await runRatingEngineContract({
      input: SYNTHETIC_RATING_ENGINE_INPUT,
      adapter: new MockRatingEngineAdapter('incomplete'),
      timeoutMs: 50,
      hold,
      expectedAthleteIds: SYNTHETIC_EXPECTED_ATHLETE_IDS,
    });
    expect(incomplete.accepted).toBe(false);
    expect(incomplete.reasons).toContain('incomplete_output');

    const mismatch = await runRatingEngineContract({
      input: SYNTHETIC_RATING_ENGINE_INPUT,
      adapter: new MockRatingEngineAdapter('snapshot_mismatch'),
      timeoutMs: 50,
      hold,
      expectedAthleteIds: SYNTHETIC_EXPECTED_ATHLETE_IDS,
    });
    expect(mismatch.reasons).toContain('snapshot_mismatch');

    expect(hold.getPublished()?.activeRunId).toBe('PREV-RUN');
  });

  it('allows a rerun of the same snapshot under a new candidate without replacing the published pointer', async () => {
    const hold = new InMemoryPublicationHold();
    hold.seedPublished({
      pool: 'folkstyle',
      activeRunId: 'PREV-RUN',
      publishedAt: '2026-01-01T00:00:00.000Z',
    });

    const first = await runRatingEngineContract({
      input: SYNTHETIC_RATING_ENGINE_INPUT,
      adapter: new MockRatingEngineAdapter('success'),
      timeoutMs: 50,
      hold,
      expectedAthleteIds: SYNTHETIC_EXPECTED_ATHLETE_IDS,
    });
    const second = await runRatingEngineContract({
      input: SYNTHETIC_RATING_ENGINE_INPUT,
      adapter: new MockRatingEngineAdapter('failure'),
      timeoutMs: 50,
      hold,
      expectedAthleteIds: SYNTHETIC_EXPECTED_ATHLETE_IDS,
    });

    expect(first.accepted).toBe(true);
    expect(second.accepted).toBe(false);
    expect(first.runId).not.toBe(second.runId);
    expect(first.snapshotId).toBe(second.snapshotId);
    expect(hold.getCandidates()).toHaveLength(2);
    expect(hold.getPublished()?.activeRunId).toBe('PREV-RUN');
  });

  it('assigns unique run ids to repeated successful synthetic runs of the same snapshot', async () => {
    const hold = new InMemoryPublicationHold();
    const adapter = new MockRatingEngineAdapter('success');

    const first = await runRatingEngineContract({
      input: SYNTHETIC_RATING_ENGINE_INPUT,
      adapter,
      timeoutMs: 50,
      hold,
      expectedAthleteIds: SYNTHETIC_EXPECTED_ATHLETE_IDS,
    });
    const second = await runRatingEngineContract({
      input: SYNTHETIC_RATING_ENGINE_INPUT,
      adapter,
      timeoutMs: 50,
      hold,
      expectedAthleteIds: SYNTHETIC_EXPECTED_ATHLETE_IDS,
    });

    expect(first.accepted).toBe(true);
    expect(second.accepted).toBe(true);
    expect(first.runId).not.toBe(second.runId);
    expect(first.snapshotId).toBe('SYN-SNAP-001');
    expect(second.snapshotId).toBe('SYN-SNAP-001');
  });

  it('does not overwrite a newer published pointer when a delayed failed run finishes', async () => {
    const hold = new InMemoryPublicationHold();
    hold.seedPublished({
      pool: 'folkstyle',
      activeRunId: 'PREV-RUN',
      publishedAt: '2026-01-01T00:00:00.000Z',
    });

    const pending = runRatingEngineContract({
      input: SYNTHETIC_RATING_ENGINE_INPUT,
      adapter: new DelayedFailureAdapter(),
      timeoutMs: 200,
      hold,
      expectedAthleteIds: SYNTHETIC_EXPECTED_ATHLETE_IDS,
    });

    await new Promise((resolve) => {
      setTimeout(resolve, 10);
    });
    hold.seedPublished({
      pool: 'folkstyle',
      activeRunId: 'NEWER-RUN',
      publishedAt: '2026-01-20T00:00:00.000Z',
    });

    const result = await pending;
    expect(result.accepted).toBe(false);
    expect(result.reasons).toContain('engine_failure');
    expect(hold.getPublished()?.activeRunId).toBe('NEWER-RUN');
  });
});
