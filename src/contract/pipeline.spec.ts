import { extractResultsPage } from '../ingestion/html-extractor.js';
import { SYNTHETIC_PAGES } from '../fixtures/synthetic-pages.js';
import {
  CANONICAL_FIXTURES,
  canonicalRaw,
} from '../fixtures/canonical-bouts.js';
import { rawCanonicalFromNormalizedBout } from './from-synthetic.js';
import { boutIdentityKey } from './identity.js';
import { importRawBouts, processRawBout } from './pipeline.js';
import { PRISMA_FIELD_MAPPINGS } from './prisma-mapping.js';
import { CanonicalInMemoryStore } from './store.js';
import { SYNTHETIC_CONTRACT_SOURCE } from './version.js';

describe('canonical data contract', () => {
  it('validates a complete synthetic bout without inventing availability', () => {
    const processed = processRawBout(CANONICAL_FIXTURES.complete);

    expect(processed.disposition).toBe('validated');
    if (processed.disposition !== 'validated') return;
    expect(processed.bout.identityKey).toBe(
      boutIdentityKey(SYNTHETIC_CONTRACT_SOURCE, 'SYN-CAN-001'),
    );
    expect(processed.bout.resultAvailableAt).toBeNull();
    expect(processed.bout.raw.rawPayload.winnerName).toBe('Alex Rivera');
    expect(processed.bout.winnerExternalId).toBe('SYN-ATH-001');
    expect(processed.bout.weightClass).toEqual({
      raw: '106 lb',
      value: 106,
      unit: 'lb',
    });
  });

  it('does not create duplicates on reimport of the same identity', () => {
    const store = new CanonicalInMemoryStore();
    store.startRun('run-canonical-1', SYNTHETIC_CONTRACT_SOURCE);
    const first = importRawBouts(store, [CANONICAL_FIXTURES.complete]);
    store.finishRun('run-canonical-1', 'completed');

    store.startRun('run-canonical-2', SYNTHETIC_CONTRACT_SOURCE);
    const second = importRawBouts(store, [CANONICAL_FIXTURES.reimport]);
    store.finishRun('run-canonical-2', 'completed');

    expect(first.summary.inserted).toBe(1);
    expect(second.summary.duplicates).toBe(1);
    expect(store.size()).toBe(1);
    expect(store.list()[0]?.version).toBe(1);
  });

  it('tracks a corrected winner as a new revision of the same identity', () => {
    const store = new CanonicalInMemoryStore();
    store.startRun('run-canonical-1', SYNTHETIC_CONTRACT_SOURCE);
    importRawBouts(store, [CANONICAL_FIXTURES.complete]);
    store.finishRun('run-canonical-1', 'completed');

    store.startRun('run-canonical-3', SYNTHETIC_CONTRACT_SOURCE);
    const correction = importRawBouts(store, [
      CANONICAL_FIXTURES.correctedWinner,
    ]);

    expect(correction.summary.corrections).toBe(1);
    expect(store.size()).toBe(1);
    expect(store.list()[0]?.winnerName).toBe('Jordan Hale');
    expect(store.list()[0]?.version).toBe(2);
    expect(store.listRevisions()[0]?.previousWinner).toBe('Alex Rivera');
    expect(store.listRevisions()[0]?.identityKey).toBe(
      boutIdentityKey(SYNTHETIC_CONTRACT_SOURCE, 'SYN-CAN-001'),
    );
  });

  it('keeps same-name athletes distinct when source IDs differ', () => {
    const store = new CanonicalInMemoryStore();
    store.startRun('run-canonical-1', SYNTHETIC_CONTRACT_SOURCE);
    const imported = importRawBouts(
      store,
      CANONICAL_FIXTURES.sameNameDifferentIds,
    );

    expect(imported.summary.inserted).toBe(2);
    expect(store.listAthletes().map((athlete) => athlete.identityKey)).toEqual([
      `${SYNTHETIC_CONTRACT_SOURCE}::athlete::SYN-ATH-101`,
      `${SYNTHETIC_CONTRACT_SOURCE}::athlete::SYN-ATH-102`,
      `${SYNTHETIC_CONTRACT_SOURCE}::athlete::SYN-ATH-201`,
      `${SYNTHETIC_CONTRACT_SOURCE}::athlete::SYN-ATH-202`,
    ]);
  });

  it('quarantines athletes without an external ID instead of merging by name', () => {
    const processed = processRawBout(CANONICAL_FIXTURES.sameNameWithoutIds);

    expect(processed.disposition).toBe('quarantine');
    if (processed.disposition !== 'quarantine') return;
    expect(processed.reasons).toContain('missing_athlete_a_external_id');
    expect(processed.raw.athleteAName).toBe('Taylor Kim');
    expect(processed.raw.rawPayload.athleteAExternalId).toBeNull();
  });

  it('treats a club change as an observation of the same athlete identity', () => {
    const store = new CanonicalInMemoryStore();
    store.startRun('run-canonical-1', SYNTHETIC_CONTRACT_SOURCE);
    importRawBouts(store, [
      CANONICAL_FIXTURES.complete,
      CANONICAL_FIXTURES.clubChangeSameAthlete,
    ]);

    const alex = store
      .listAthletes()
      .find(
        (athlete) =>
          athlete.identityKey ===
          `${SYNTHETIC_CONTRACT_SOURCE}::athlete::SYN-ATH-001`,
      );
    expect(alex?.clubs).toEqual(['North Mat Club', 'Lakeside Youth']);
    expect(store.listAthletes()).toHaveLength(2);
  });

  it('quarantines missing bout ID, date, winner, and category', () => {
    expect(processRawBout(CANONICAL_FIXTURES.missingBoutId).disposition).toBe(
      'quarantine',
    );
    expect(processRawBout(CANONICAL_FIXTURES.missingDate).disposition).toBe(
      'quarantine',
    );
    expect(processRawBout(CANONICAL_FIXTURES.missingWinner).disposition).toBe(
      'quarantine',
    );
    const missingCategory = processRawBout(CANONICAL_FIXTURES.missingCategory);
    expect(missingCategory.disposition).toBe('quarantine');
    if (missingCategory.disposition !== 'quarantine') return;
    expect(missingCategory.reasons).toEqual(
      expect.arrayContaining(['missing_age_division', 'missing_weight_class']),
    );
  });

  it('quarantines a winner who is not a participant', () => {
    const processed = processRawBout(CANONICAL_FIXTURES.winnerNotParticipant);
    expect(processed.disposition).toBe('quarantine');
    if (processed.disposition !== 'quarantine') return;
    expect(processed.reasons).toContain('winner_not_participant');
  });

  it('quarantines unknown discipline and method without rewriting them', () => {
    const unknownDiscipline = processRawBout(
      CANONICAL_FIXTURES.unknownDiscipline,
    );
    const unknownMethod = processRawBout(CANONICAL_FIXTURES.unknownMethod);

    expect(unknownDiscipline.disposition).toBe('quarantine');
    expect(unknownMethod.disposition).toBe('quarantine');
    if (unknownDiscipline.disposition === 'quarantine') {
      expect(unknownDiscipline.reasons).toContain('unknown_discipline');
      expect(unknownDiscipline.normalized?.disciplineRaw).toBe('Beach Wrestling');
      expect(unknownDiscipline.normalized?.discipline).toBeNull();
    }
    if (unknownMethod.disposition === 'quarantine') {
      expect(unknownMethod.reasons).toContain('unknown_method');
      expect(unknownMethod.normalized?.methodRaw).toBe('Wizardry');
      expect(unknownMethod.normalized?.method).toBeNull();
    }
  });

  it('parses pound and kilogram labels and quarantines a bare weight number', () => {
    const pounds = processRawBout(CANONICAL_FIXTURES.weightPounds);
    const kilograms = processRawBout(CANONICAL_FIXTURES.weightKilograms);
    const bare = processRawBout(CANONICAL_FIXTURES.weightBareNumber);

    expect(pounds.disposition).toBe('validated');
    expect(kilograms.disposition).toBe('validated');
    if (pounds.disposition === 'validated') {
      expect(pounds.bout.weightClass.unit).toBe('lb');
    }
    if (kilograms.disposition === 'validated') {
      expect(kilograms.bout.weightClass).toEqual({
        raw: '48 kg',
        value: 48,
        unit: 'kg',
      });
    }
    expect(bare.disposition).toBe('quarantine');
    if (bare.disposition === 'quarantine') {
      expect(bare.reasons).toContain('unknown_weight_unit');
      expect(bare.normalized?.weightClass?.raw).toBe('120');
      expect(bare.normalized?.weightClass?.unit).toBeNull();
    }
  });

  it('resumes a failed import run without duplicating already stored identities', () => {
    const store = new CanonicalInMemoryStore();
    store.startRun('run-weekly-1', SYNTHETIC_CONTRACT_SOURCE);
    importRawBouts(store, [
      canonicalRaw({ importRunId: 'run-weekly-1' }),
    ]);
    store.finishRun('run-weekly-1', 'failed');

    store.startRun('run-weekly-1', SYNTHETIC_CONTRACT_SOURCE);
    const resumed = importRawBouts(store, [
      canonicalRaw({ importRunId: 'run-weekly-1' }),
      canonicalRaw({ externalBoutId: 'SYN-CAN-002', importRunId: 'run-weekly-1' }),
    ]);
    store.finishRun('run-weekly-1', 'completed');

    expect(resumed.summary.duplicates).toBe(1);
    expect(resumed.summary.inserted).toBe(1);
    expect(store.size()).toBe(2);
    expect(store.getRun('run-weekly-1')?.status).toBe('completed');
  });

  it('does not treat current synthetic HTML rows as validated canonical records', () => {
    const page = extractResultsPage(
      SYNTHETIC_PAGES.page1,
      'http://127.0.0.1/results',
    );
    const raw = rawCanonicalFromNormalizedBout(page.complete[0]!, {
      retrievedAt: '2026-01-12T10:00:00.000Z',
      importRunId: 'run-from-html',
    });
    const processed = processRawBout(raw);

    expect(processed.disposition).toBe('quarantine');
    if (processed.disposition !== 'quarantine') return;
    expect(processed.reasons).toEqual(
      expect.arrayContaining([
        'missing_discipline',
        'missing_age_division',
        'unknown_weight_unit',
      ]),
    );
    expect(processed.raw.rawPayload.boutId).toBe('SYN-BOUT-001');
  });

  it('maps canonical fields onto the current Prisma entities', () => {
    const entities = new Set(
      PRISMA_FIELD_MAPPINGS.flatMap((row) =>
        row.prismaEntity.split('/').map((item) => item.trim()),
      ),
    );

    expect(PRISMA_FIELD_MAPPINGS.length).toBeGreaterThan(10);
    expect(entities.has('Match')).toBe(true);
    expect(entities.has('MatchRevision')).toBe(true);
    expect(entities.has('ImportRun')).toBe(true);
    expect(entities.has('ReviewItem')).toBe(true);
    expect(entities.has('ExternalAthleteIdentity')).toBe(true);
  });
});
