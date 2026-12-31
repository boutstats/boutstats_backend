import type { RawCanonicalBout } from '../contract/types.js';
import {
  CONTRACT_VERSION,
  SYNTHETIC_CONTRACT_SOURCE,
} from '../contract/version.js';

const RETRIEVED_AT = '2026-01-12T10:00:00.000Z';
const SOURCE_URL = 'http://127.0.0.1/canonical/results';

export function canonicalRaw(
  overrides: Partial<RawCanonicalBout> = {},
): RawCanonicalBout {
  const base: RawCanonicalBout = {
    contractVersion: CONTRACT_VERSION,
    source: SYNTHETIC_CONTRACT_SOURCE,
    externalBoutId: 'SYN-CAN-001',
    tournamentName: 'Synthetic Canonical Open',
    tournamentExternalId: 'SYN-TOUR-001',
    eventDate: '2026-01-10',
    discipline: 'Folkstyle',
    ageDivision: 'U16',
    weightClass: '106 lb',
    athleteAName: 'Alex Rivera',
    athleteAExternalId: 'SYN-ATH-001',
    athleteAClub: 'North Mat Club',
    athleteBName: 'Jordan Hale',
    athleteBExternalId: 'SYN-ATH-002',
    athleteBClub: 'Eastfolk WC',
    winnerName: 'Alex Rivera',
    winnerExternalId: 'SYN-ATH-001',
    outcome: 'win',
    method: 'Decision',
    sourceUrl: SOURCE_URL,
    resultAvailableAt: null,
    retrievedAt: RETRIEVED_AT,
    importRunId: 'run-canonical-1',
    rawPayload: {},
  };

  const merged = { ...base, ...overrides };
  merged.rawPayload = {
    source: merged.source,
    externalBoutId: merged.externalBoutId,
    tournamentName: merged.tournamentName,
    tournamentExternalId: merged.tournamentExternalId,
    eventDate: merged.eventDate,
    discipline: merged.discipline,
    ageDivision: merged.ageDivision,
    weightClass: merged.weightClass,
    athleteAName: merged.athleteAName,
    athleteAExternalId: merged.athleteAExternalId,
    athleteAClub: merged.athleteAClub,
    athleteBName: merged.athleteBName,
    athleteBExternalId: merged.athleteBExternalId,
    athleteBClub: merged.athleteBClub,
    winnerName: merged.winnerName,
    winnerExternalId: merged.winnerExternalId,
    outcome: merged.outcome,
    method: merged.method,
    sourceUrl: merged.sourceUrl,
    resultAvailableAt: merged.resultAvailableAt,
    retrievedAt: merged.retrievedAt,
    importRunId: merged.importRunId,
    ...overrides.rawPayload,
  };
  return merged;
}

export const CANONICAL_FIXTURES = {
  complete: canonicalRaw(),
  reimport: canonicalRaw({ importRunId: 'run-canonical-2' }),
  correctedWinner: canonicalRaw({
    winnerName: 'Jordan Hale',
    winnerExternalId: 'SYN-ATH-002',
    importRunId: 'run-canonical-3',
  }),
  sameNameDifferentIds: [
    canonicalRaw({
      externalBoutId: 'SYN-CAN-010',
      athleteAName: 'Taylor Kim',
      athleteAExternalId: 'SYN-ATH-101',
      athleteAClub: 'North Mat Club',
      athleteBName: 'Drew Shaw',
      athleteBExternalId: 'SYN-ATH-102',
      winnerName: 'Taylor Kim',
      winnerExternalId: 'SYN-ATH-101',
    }),
    canonicalRaw({
      externalBoutId: 'SYN-CAN-011',
      athleteAName: 'Taylor Kim',
      athleteAExternalId: 'SYN-ATH-201',
      athleteAClub: 'Eastfolk WC',
      athleteBName: 'Avery Moss',
      athleteBExternalId: 'SYN-ATH-202',
      winnerName: 'Avery Moss',
      winnerExternalId: 'SYN-ATH-202',
    }),
  ],
  sameNameWithoutIds: canonicalRaw({
    externalBoutId: 'SYN-CAN-012',
    athleteAName: 'Taylor Kim',
    athleteAExternalId: null,
    athleteBName: 'Casey Nguyen',
    athleteBExternalId: 'SYN-ATH-004',
    winnerName: 'Taylor Kim',
    winnerExternalId: null,
  }),
  clubChangeSameAthlete: canonicalRaw({
    externalBoutId: 'SYN-CAN-020',
    athleteAClub: 'Lakeside Youth',
  }),
  missingBoutId: canonicalRaw({ externalBoutId: null }),
  missingDate: canonicalRaw({ eventDate: null }),
  missingWinner: canonicalRaw({ winnerName: null, winnerExternalId: null }),
  missingCategory: canonicalRaw({ ageDivision: null, weightClass: null }),
  winnerNotParticipant: canonicalRaw({
    winnerName: 'Morgan Ellis',
    winnerExternalId: null,
  }),
  unknownDiscipline: canonicalRaw({ discipline: 'Beach Wrestling' }),
  unknownMethod: canonicalRaw({ method: 'Wizardry' }),
  weightPounds: canonicalRaw({
    externalBoutId: 'SYN-CAN-030',
    weightClass: '113 lbs',
  }),
  weightKilograms: canonicalRaw({
    externalBoutId: 'SYN-CAN-031',
    weightClass: '48 kg',
  }),
  weightBareNumber: canonicalRaw({
    externalBoutId: 'SYN-CAN-032',
    weightClass: '120',
  }),
};
