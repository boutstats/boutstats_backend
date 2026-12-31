import { MockRatingEngineAdapter } from './mock-adapter.js';
import { RATING_ENGINE_PRISMA_MAPPINGS } from './prisma-mapping.js';
import {
  parseSerializedRatingEngineInput,
  parseSerializedRatingEngineOutput,
  serializeRatingEngineInput,
  serializeRatingEngineOutput,
} from './serialize.js';
import {
  SYNTHETIC_EXPECTED_ATHLETE_IDS,
  SYNTHETIC_MOCK_OUTPUT,
  SYNTHETIC_RATING_ENGINE_INPUT,
  syntheticOutputValidationContext,
} from './synthetic-fixtures.js';
import { validateRatingEngineInput } from './validate-input.js';
import { validateRatingEngineOutput } from './validate-output.js';
import { SYNTHETIC_MOCK_NOTICE } from './version.js';

const SYNTHETIC_OUTPUT_CONTEXT = syntheticOutputValidationContext();

describe('rating engine contract', () => {
  it('accepts a complete synthetic input and serializes it without calculating ratings', () => {
    const validated = validateRatingEngineInput(SYNTHETIC_RATING_ENGINE_INPUT);
    expect(validated.ok).toBe(true);

    const payload = serializeRatingEngineInput(SYNTHETIC_RATING_ENGINE_INPUT);
    const parsed = parseSerializedRatingEngineInput(payload);
    expect(parsed.snapshotId).toBe('SYN-SNAP-001');
    expect(parsed.matches).toHaveLength(2);
    expect(parsed.config.parameters.note).toBe('opaque-fixture-only');
  });

  it('rejects missing required input fields, duplicate matches, and a winner outside the bout', () => {
    expect(validateRatingEngineInput({}).ok).toBe(false);

    const duplicate = structuredClone(SYNTHETIC_RATING_ENGINE_INPUT);
    duplicate.matches[1].matchId = 'SYN-MATCH-001';
    const duplicateResult = validateRatingEngineInput(duplicate);
    expect(duplicateResult.ok).toBe(false);
    if (!duplicateResult.ok) {
      expect(duplicateResult.reasons).toContain(
        'matches[1].duplicate_match_id',
      );
    }

    const foreignWinner = structuredClone(SYNTHETIC_RATING_ENGINE_INPUT);
    foreignWinner.matches[0].winnerAthleteId = 'SYN-ATH-999';
    const winnerResult = validateRatingEngineInput(foreignWinner);
    expect(winnerResult.ok).toBe(false);
    if (!winnerResult.ok) {
      expect(winnerResult.reasons).toContain(
        'matches[0].winner_not_participant',
      );
    }
  });

  it('rejects incompatible versions, invalid identities, and dates after cutoff', () => {
    const incompatible = {
      ...SYNTHETIC_RATING_ENGINE_INPUT,
      contractVersion: '9.9.9',
    };
    const versionResult = validateRatingEngineInput(incompatible);
    expect(versionResult.ok).toBe(false);
    if (!versionResult.ok) {
      expect(versionResult.reasons).toContain('incompatible_contract_version');
    }

    const sameAthlete = structuredClone(SYNTHETIC_RATING_ENGINE_INPUT);
    sameAthlete.matches[0].athleteBId = 'SYN-ATH-001';
    sameAthlete.matches[0].loserAthleteId = 'SYN-ATH-001';
    const identityResult = validateRatingEngineInput(sameAthlete);
    expect(identityResult.ok).toBe(false);
    if (!identityResult.ok) {
      expect(identityResult.reasons).toContain(
        'matches[0].same_athlete_on_both_sides',
      );
    }

    const lateMatch = structuredClone(SYNTHETIC_RATING_ENGINE_INPUT);
    lateMatch.matches[0].eventDate = '2026-01-16';
    const cutoffResult = validateRatingEngineInput(lateMatch);
    expect(cutoffResult.ok).toBe(false);
    if (!cutoffResult.ok) {
      expect(cutoffResult.reasons).toContain(
        'matches[0].event_date_after_cutoff',
      );
    }
  });

  it('accepts a static mock output with fictional values and a synthetic notice', () => {
    const validated = validateRatingEngineOutput(
      SYNTHETIC_MOCK_OUTPUT,
      SYNTHETIC_OUTPUT_CONTEXT,
    );
    expect(validated.ok).toBe(true);
    if (!validated.ok) return;

    expect(validated.value.diagnostics.notice).toBe(SYNTHETIC_MOCK_NOTICE);
    expect(validated.value.athletes[0]?.rating).toBe('1111.11');
    expect(validated.value.athletes[2]?.rd).toBeNull();
    expect(validated.value.athletes.map((athlete) => athlete.athleteId)).toEqual(
      [...SYNTHETIC_EXPECTED_ATHLETE_IDS],
    );

    const payload = serializeRatingEngineOutput(
      SYNTHETIC_MOCK_OUTPUT,
      SYNTHETIC_OUTPUT_CONTEXT,
    );
    expect(
      parseSerializedRatingEngineOutput(payload, SYNTHETIC_OUTPUT_CONTEXT).runId,
    ).toBe('SYN-RUN-001');
  });

  it('rejects a mismatched snapshot, incomplete success, and a partial failed run', () => {
    const mismatch = validateRatingEngineOutput(
      { ...SYNTHETIC_MOCK_OUTPUT, snapshotId: 'SYN-SNAP-OTHER' },
      SYNTHETIC_OUTPUT_CONTEXT,
    );
    expect(mismatch.ok).toBe(false);
    if (!mismatch.ok) {
      expect(mismatch.reasons).toContain('snapshot_mismatch');
    }

    const incomplete = validateRatingEngineOutput(
      {
        runId: 'SYN-RUN-INCOMPLETE',
        snapshotId: 'SYN-SNAP-001',
        contractVersion: '0.1.0-proposed',
        algorithmVersion: 'synthetic-mock-0',
        status: 'succeeded',
        diagnostics: { synthetic: true },
        errors: [],
      },
      SYNTHETIC_OUTPUT_CONTEXT,
    );
    expect(incomplete.ok).toBe(false);
    if (!incomplete.ok) {
      expect(incomplete.reasons).toContain('incomplete_output');
    }

    const partialFailure = validateRatingEngineOutput(
      {
        ...SYNTHETIC_MOCK_OUTPUT,
        status: 'failed',
        errors: [{ code: 'failed', message: 'static failure' }],
      },
      SYNTHETIC_OUTPUT_CONTEXT,
    );
    expect(partialFailure.ok).toBe(false);
    if (!partialFailure.ok) {
      expect(partialFailure.reasons).toContain(
        'partial_result_on_unsuccessful_run',
      );
    }
  });

  it('rejects unexpected athlete ids and a partial succeeded result against the explicit expected set', () => {
    const unexpected = structuredClone(SYNTHETIC_MOCK_OUTPUT);
    unexpected.athletes[0].athleteId = 'SYN-ATH-999';
    const unexpectedResult = validateRatingEngineOutput(
      unexpected,
      SYNTHETIC_OUTPUT_CONTEXT,
    );
    expect(unexpectedResult.ok).toBe(false);
    if (!unexpectedResult.ok) {
      expect(unexpectedResult.reasons).toContain(
        'athletes[0].unexpected_athlete_id',
      );
      expect(unexpectedResult.reasons).toContain('incomplete_output');
    }

    const partial = structuredClone(SYNTHETIC_MOCK_OUTPUT);
    partial.athletes = partial.athletes.slice(0, 2);
    const partialResult = validateRatingEngineOutput(
      partial,
      SYNTHETIC_OUTPUT_CONTEXT,
    );
    expect(partialResult.ok).toBe(false);
    if (!partialResult.ok) {
      expect(partialResult.reasons).toContain('incomplete_output');
    }
  });

  it('does not treat completeness as confirmed when the expected result set is missing', () => {
    const withoutContext = validateRatingEngineOutput(
      SYNTHETIC_MOCK_OUTPUT,
      syntheticOutputValidationContext(null),
    );
    expect(withoutContext.ok).toBe(false);
    if (!withoutContext.ok) {
      expect(withoutContext.reasons).toContain('completeness_context_missing');
    }
  });

  it('rejects duplicate history dates and dates after the agreed cutoff', () => {
    const duplicateHistory = structuredClone(SYNTHETIC_MOCK_OUTPUT);
    duplicateHistory.athletes[1].history.push({
      eventDate: '2026-01-12',
      rating: '1222.22',
      rd: '233.33',
    });
    const duplicateResult = validateRatingEngineOutput(
      duplicateHistory,
      SYNTHETIC_OUTPUT_CONTEXT,
    );
    expect(duplicateResult.ok).toBe(false);
    if (!duplicateResult.ok) {
      expect(duplicateResult.reasons).toContain(
        'athletes[1].history[2].duplicate_history_event_date',
      );
    }

    const lateHistory = structuredClone(SYNTHETIC_MOCK_OUTPUT);
    lateHistory.athletes[0].history[0].eventDate = '2026-01-16';
    const lateHistoryResult = validateRatingEngineOutput(
      lateHistory,
      SYNTHETIC_OUTPUT_CONTEXT,
    );
    expect(lateHistoryResult.ok).toBe(false);
    if (!lateHistoryResult.ok) {
      expect(lateHistoryResult.reasons).toContain(
        'athletes[0].history[0].history_event_date_after_cutoff',
      );
    }

    const lateLastBout = structuredClone(SYNTHETIC_MOCK_OUTPUT);
    lateLastBout.athletes[0].lastBoutDate = '2026-01-16';
    const lateLastBoutResult = validateRatingEngineOutput(
      lateLastBout,
      SYNTHETIC_OUTPUT_CONTEXT,
    );
    expect(lateLastBoutResult.ok).toBe(false);
    if (!lateLastBoutResult.ok) {
      expect(lateLastBoutResult.reasons).toContain(
        'athletes[0].last_bout_date_after_cutoff',
      );
    }
  });

  it('rejects a runId that reuses the snapshot identifier', () => {
    const reused = validateRatingEngineOutput(
      { ...SYNTHETIC_MOCK_OUTPUT, runId: 'SYN-SNAP-001' },
      SYNTHETIC_OUTPUT_CONTEXT,
    );
    expect(reused.ok).toBe(false);
    if (!reused.ok) {
      expect(reused.reasons).toContain('run_id_equals_snapshot_id');
    }
  });

  it('maps output fields to existing Prisma rating entities without changing schema', () => {
    const fields = RATING_ENGINE_PRISMA_MAPPINGS.map(
      (mapping) => mapping.contractField,
    );
    expect(fields).toContain('runId');
    expect(fields).toContain('athletes[].rating');
    expect(fields).toContain('publication pointer');
    expect(
      RATING_ENGINE_PRISMA_MAPPINGS.find(
        (mapping) => mapping.contractField === 'contractVersion',
      )?.prismaField,
    ).toBe('none');
  });

  it('returns unique synthetic run ids for repeated successful adapter calls', async () => {
    const adapter = new MockRatingEngineAdapter('success');
    const first = await adapter.execute(SYNTHETIC_RATING_ENGINE_INPUT, {
      timeoutMs: 50,
    });
    const second = await adapter.execute(SYNTHETIC_RATING_ENGINE_INPUT, {
      timeoutMs: 50,
    });
    const firstValidated = validateRatingEngineOutput(
      first,
      SYNTHETIC_OUTPUT_CONTEXT,
    );
    const secondValidated = validateRatingEngineOutput(
      second,
      SYNTHETIC_OUTPUT_CONTEXT,
    );
    expect(firstValidated.ok).toBe(true);
    expect(secondValidated.ok).toBe(true);
    if (!firstValidated.ok || !secondValidated.ok) return;

    expect(firstValidated.value.algorithmVersion).toBe('synthetic-mock-0');
    expect(firstValidated.value.athletes.map((athlete) => athlete.rating)).toEqual(
      ['1111.11', '1222.22', '1333.33'],
    );
    expect(firstValidated.value.runId).not.toBe(secondValidated.value.runId);
    expect(firstValidated.value.snapshotId).toBe('SYN-SNAP-001');
    expect(secondValidated.value.snapshotId).toBe('SYN-SNAP-001');
    expect(firstValidated.value.runId).not.toBe(firstValidated.value.snapshotId);
  });
});
