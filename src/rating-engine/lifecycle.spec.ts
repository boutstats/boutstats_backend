import {
  InMemoryPublicationHold,
  runRatingEngineContract,
} from './lifecycle.js';
import { MockRatingEngineAdapter } from './mock-adapter.js';
import { SYNTHETIC_RATING_ENGINE_INPUT } from './synthetic-fixtures.js';

describe('rating engine run lifecycle', () => {
  it('accepts a complete mock run bound to the input snapshot', async () => {
    const hold = new InMemoryPublicationHold();
    const result = await runRatingEngineContract({
      input: SYNTHETIC_RATING_ENGINE_INPUT,
      adapter: new MockRatingEngineAdapter('success'),
      timeoutMs: 50,
      hold,
    });

    expect(result.accepted).toBe(true);
    expect(result.snapshotId).toBe('SYN-SNAP-001');
    expect(result.output?.athletes).toHaveLength(3);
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
    });
    expect(timeout.accepted).toBe(false);
    expect(timeout.reasons).toContain('engine_timeout');

    const failure = await runRatingEngineContract({
      input: SYNTHETIC_RATING_ENGINE_INPUT,
      adapter: new MockRatingEngineAdapter('throw'),
      timeoutMs: 50,
      hold,
    });
    expect(failure.reasons).toContain('engine_failure');

    const incomplete = await runRatingEngineContract({
      input: SYNTHETIC_RATING_ENGINE_INPUT,
      adapter: new MockRatingEngineAdapter('incomplete'),
      timeoutMs: 50,
      hold,
    });
    expect(incomplete.accepted).toBe(false);
    expect(incomplete.reasons).toContain('incomplete_output');

    const mismatch = await runRatingEngineContract({
      input: SYNTHETIC_RATING_ENGINE_INPUT,
      adapter: new MockRatingEngineAdapter('snapshot_mismatch'),
      timeoutMs: 50,
      hold,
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
    });
    const second = await runRatingEngineContract({
      input: SYNTHETIC_RATING_ENGINE_INPUT,
      adapter: new MockRatingEngineAdapter('failure'),
      timeoutMs: 50,
      hold,
    });

    expect(first.accepted).toBe(true);
    expect(second.accepted).toBe(false);
    expect(hold.getCandidates()).toHaveLength(2);
    expect(hold.getPublished()?.activeRunId).toBe('PREV-RUN');
  });
});
