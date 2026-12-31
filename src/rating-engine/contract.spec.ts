import { MockRatingEngineAdapter } from './mock-adapter.js';
import { RATING_ENGINE_PRISMA_MAPPINGS } from './prisma-mapping.js';
import {
  parseSerializedRatingEngineInput,
  parseSerializedRatingEngineOutput,
  serializeRatingEngineInput,
  serializeRatingEngineOutput,
} from './serialize.js';
import {
  SYNTHETIC_MOCK_OUTPUT,
  SYNTHETIC_RATING_ENGINE_INPUT,
} from './synthetic-fixtures.js';
import { validateRatingEngineInput } from './validate-input.js';
import { validateRatingEngineOutput } from './validate-output.js';
import { SYNTHETIC_MOCK_NOTICE } from './version.js';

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
      'SYN-SNAP-001',
    );
    expect(validated.ok).toBe(true);
    if (!validated.ok) return;

    expect(validated.value.diagnostics.notice).toBe(SYNTHETIC_MOCK_NOTICE);
    expect(validated.value.athletes[0]?.rating).toBe('1111.11');
    expect(validated.value.athletes[2]?.rd).toBeNull();

    const payload = serializeRatingEngineOutput(
      SYNTHETIC_MOCK_OUTPUT,
      'SYN-SNAP-001',
    );
    expect(parseSerializedRatingEngineOutput(payload, 'SYN-SNAP-001').runId).toBe(
      'SYN-RUN-001',
    );
  });

  it('rejects a mismatched snapshot, incomplete success, and a partial failed run', () => {
    const mismatch = validateRatingEngineOutput(
      { ...SYNTHETIC_MOCK_OUTPUT, snapshotId: 'SYN-SNAP-OTHER' },
      'SYN-SNAP-001',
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
      'SYN-SNAP-001',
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
      'SYN-SNAP-001',
    );
    expect(partialFailure.ok).toBe(false);
    if (!partialFailure.ok) {
      expect(partialFailure.reasons).toContain(
        'partial_result_on_unsuccessful_run',
      );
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

  it('returns the static mock payload from the adapter without computing ratings', async () => {
    const adapter = new MockRatingEngineAdapter('success');
    const raw = await adapter.execute(SYNTHETIC_RATING_ENGINE_INPUT, {
      timeoutMs: 50,
    });
    const validated = validateRatingEngineOutput(raw, 'SYN-SNAP-001');
    expect(validated.ok).toBe(true);
    if (!validated.ok) return;
    expect(validated.value.algorithmVersion).toBe('synthetic-mock-0');
    expect(validated.value.athletes.map((athlete) => athlete.rating)).toEqual([
      '1111.11',
      '1222.22',
      '1333.33',
    ]);
  });
});
