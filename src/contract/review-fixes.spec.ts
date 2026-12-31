import {
  CANONICAL_FIXTURES,
  canonicalRaw,
} from '../fixtures/canonical-bouts.js';
import { lookupAlias, PROPOSED_DISCIPLINE_ALIASES } from './dictionaries.js';
import { importRawBouts, processRawBout } from './pipeline.js';
import { CanonicalInMemoryStore } from './store.js';
import { parseIsoDateTime } from './text.js';
import { SYNTHETIC_CONTRACT_SOURCE } from './version.js';

describe('BOUT-002 review fixes', () => {
  it('identifies the winner by participant external ID when names collide', () => {
    const processed = processRawBout(
      canonicalRaw({
        athleteAName: 'Taylor Kim',
        athleteAExternalId: 'SYN-ATH-101',
        athleteBName: 'Taylor Kim',
        athleteBExternalId: 'SYN-ATH-201',
        winnerName: 'Taylor Kim',
        winnerExternalId: 'SYN-ATH-201',
      }),
    );

    expect(processed.disposition).toBe('validated');
    if (processed.disposition !== 'validated') return;
    expect(processed.bout.winnerExternalId).toBe('SYN-ATH-201');
    expect(processed.bout.winnerIdentityKey).toBe(
      `${SYNTHETIC_CONTRACT_SOURCE}::athlete::SYN-ATH-201`,
    );
  });

  it('quarantines a name-only winner when both participants share that name', () => {
    const processed = processRawBout(
      canonicalRaw({
        athleteAName: 'Taylor Kim',
        athleteAExternalId: 'SYN-ATH-101',
        athleteBName: 'Taylor Kim',
        athleteBExternalId: 'SYN-ATH-201',
        winnerName: 'Taylor Kim',
        winnerExternalId: null,
      }),
    );

    expect(processed.disposition).toBe('quarantine');
    if (processed.disposition !== 'quarantine') return;
    expect(processed.reasons).toContain('ambiguous_winner');
  });

  it('accepts a name-only winner only when exactly one participant matches', () => {
    const processed = processRawBout(
      canonicalRaw({ winnerExternalId: null }),
    );

    expect(processed.disposition).toBe('validated');
    if (processed.disposition !== 'validated') return;
    expect(processed.bout.winnerExternalId).toBe('SYN-ATH-001');
  });

  it('quarantines a bout identity conflict and keeps the accepted record', () => {
    const store = new CanonicalInMemoryStore();
    store.startRun('run-canonical-1', SYNTHETIC_CONTRACT_SOURCE);
    importRawBouts(store, [CANONICAL_FIXTURES.complete]);

    const conflict = importRawBouts(store, [
      canonicalRaw({
        athleteAExternalId: 'SYN-ATH-999',
        athleteAName: 'Alex Rivera',
        winnerExternalId: 'SYN-ATH-999',
      }),
    ]);

    expect(conflict.records[0]?.disposition).toBe('quarantine');
    if (conflict.records[0]?.disposition !== 'quarantine') return;
    expect(conflict.records[0].reasons).toContain('bout_identity_conflict');
    expect(conflict.summary.quarantined).toBe(1);
    expect(store.size()).toBe(1);
    expect(store.list()[0]?.athleteA.externalId).toBe('SYN-ATH-001');
    expect(store.list()[0]?.version).toBe(1);
    expect(store.listRevisions()).toHaveLength(0);
  });

  it('still treats a winner change with the same participants as a correction', () => {
    const store = new CanonicalInMemoryStore();
    store.startRun('run-canonical-1', SYNTHETIC_CONTRACT_SOURCE);
    importRawBouts(store, [CANONICAL_FIXTURES.complete]);
    store.finishRun('run-canonical-1', 'completed');

    store.startRun('run-canonical-3', SYNTHETIC_CONTRACT_SOURCE);
    const correction = importRawBouts(store, [
      CANONICAL_FIXTURES.correctedWinner,
    ]);

    expect(correction.summary.corrections).toBe(1);
    expect(store.list()[0]?.winnerExternalId).toBe('SYN-ATH-002');
    expect(store.list()[0]?.version).toBe(2);
  });

  it('does not create a new version for equivalent pound labels or technical metadata', () => {
    const first = processRawBout(canonicalRaw({ weightClass: '106 lb' }));
    const pounds = processRawBout(
      canonicalRaw({
        weightClass: '106 lbs',
        sourceUrl: 'http://127.0.0.1/canonical/results?obs=2',
        retrievedAt: '2026-01-13T10:00:00.000Z',
        athleteAClub: 'Lakeside Youth',
      }),
    );

    expect(first.disposition).toBe('validated');
    expect(pounds.disposition).toBe('validated');
    if (first.disposition !== 'validated' || pounds.disposition !== 'validated') {
      return;
    }
    expect(pounds.bout.weightClass.raw).toBe('106 lbs');
    expect(pounds.bout.contentHash).toBe(first.bout.contentHash);

    const store = new CanonicalInMemoryStore();
    store.startRun('run-canonical-1', SYNTHETIC_CONTRACT_SOURCE);
    importRawBouts(store, [canonicalRaw({ weightClass: '106 lb' })]);
    store.finishRun('run-canonical-1', 'completed');
    store.startRun('run-canonical-2', SYNTHETIC_CONTRACT_SOURCE);
    const reimport = importRawBouts(store, [
      canonicalRaw({
        weightClass: '106 lbs',
        importRunId: 'run-canonical-2',
        sourceUrl: 'http://127.0.0.1/canonical/results?obs=2',
      }),
    ]);

    expect(reimport.summary.duplicates).toBe(1);
    expect(store.list()[0]?.version).toBe(1);
  });

  it('rejects import of an accepted record without an active ImportRun', () => {
    const store = new CanonicalInMemoryStore();
    expect(() => importRawBouts(store, [CANONICAL_FIXTURES.complete])).toThrow(
      /active ImportRun/,
    );
    expect(store.size()).toBe(0);
  });

  it('quarantines a record whose source does not match the ImportRun', () => {
    const store = new CanonicalInMemoryStore();
    store.startRun('run-canonical-1', SYNTHETIC_CONTRACT_SOURCE);
    const imported = importRawBouts(store, [
      canonicalRaw({ source: 'other-synthetic-source' }),
    ]);

    expect(imported.records[0]?.disposition).toBe('quarantine');
    if (imported.records[0]?.disposition !== 'quarantine') return;
    expect(imported.records[0].reasons).toContain('import_run_source_mismatch');
    expect(store.size()).toBe(0);
    expect(store.getRun('run-canonical-1')?.quarantined).toBe(1);
    expect(imported.summary).toEqual(store.summarizeRun('run-canonical-1'));
  });

  it('keeps ImportSummary aligned with ImportRun after a failed retry', () => {
    const store = new CanonicalInMemoryStore();
    store.startRun('run-weekly-1', SYNTHETIC_CONTRACT_SOURCE);
    const first = importRawBouts(store, [
      canonicalRaw({ importRunId: 'run-weekly-1' }),
    ]);
    store.finishRun('run-weekly-1', 'failed');

    expect(first.summary).toEqual({
      inserted: 1,
      duplicates: 0,
      corrections: 0,
      quarantined: 0,
    });
    expect(store.summarizeRun('run-weekly-1')).toEqual(first.summary);

    store.startRun('run-weekly-1', SYNTHETIC_CONTRACT_SOURCE);
    const beforeRetry = store.summarizeRun('run-weekly-1');
    const resumed = importRawBouts(store, [
      canonicalRaw({ importRunId: 'run-weekly-1' }),
      canonicalRaw({
        externalBoutId: 'SYN-CAN-002',
        importRunId: 'run-weekly-1',
      }),
    ]);
    store.finishRun('run-weekly-1', 'completed');

    expect(resumed.summary).toEqual({
      inserted: 1,
      duplicates: 1,
      corrections: 0,
      quarantined: 0,
    });
    expect(store.summarizeRun('run-weekly-1')).toEqual({
      inserted: beforeRetry.inserted + resumed.summary.inserted,
      duplicates: beforeRetry.duplicates + resumed.summary.duplicates,
      corrections: beforeRetry.corrections + resumed.summary.corrections,
      quarantined: beforeRetry.quarantined + resumed.summary.quarantined,
    });
    expect(store.size()).toBe(2);
  });

  it('quarantines zero and non-finite weights, invalid URLs, and impossible datetimes', () => {
    const zero = processRawBout(canonicalRaw({ weightClass: '0 lb' }));
    const infinite = processRawBout(
      canonicalRaw({ weightClass: `${'9'.repeat(400)} lb` }),
    );
    const badUrl = processRawBout(canonicalRaw({ sourceUrl: 'not-a-url' }));
    const badDateTime = processRawBout(
      canonicalRaw({ resultAvailableAt: '2026-02-31T10:00:00.000Z' }),
    );

    expect(zero.disposition).toBe('quarantine');
    expect(infinite.disposition).toBe('quarantine');
    expect(badUrl.disposition).toBe('quarantine');
    expect(badDateTime.disposition).toBe('quarantine');
    if (zero.disposition === 'quarantine') {
      expect(zero.reasons).toContain('invalid_weight_value');
    }
    if (infinite.disposition === 'quarantine') {
      expect(infinite.reasons).toContain('invalid_weight_value');
    }
    if (badUrl.disposition === 'quarantine') {
      expect(badUrl.reasons).toContain('invalid_source_url');
    }
    if (badDateTime.disposition === 'quarantine') {
      expect(badDateTime.reasons).toContain('invalid_result_available_at');
      expect(badDateTime.normalized?.resultAvailableAt).toBeNull();
    }
    expect(parseIsoDateTime('2026-02-31T10:00:00.000Z')).toBeNull();
  });

  it('does not accept inherited Object aliases as dictionary values', () => {
    expect(lookupAlias(PROPOSED_DISCIPLINE_ALIASES, 'constructor')).toBeNull();
    expect(lookupAlias(PROPOSED_DISCIPLINE_ALIASES, 'toString')).toBeNull();

    const processed = processRawBout(canonicalRaw({ discipline: 'constructor' }));
    expect(processed.disposition).toBe('quarantine');
    if (processed.disposition !== 'quarantine') return;
    expect(processed.reasons).toContain('unknown_discipline');
    expect(processed.normalized?.discipline).toBeNull();
  });
});
