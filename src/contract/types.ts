import type { CONTRACT_VERSION } from './version.js';

export type ContractVersion = typeof CONTRACT_VERSION;

export type FieldPresence = 'required' | 'optional';

export type SourceEvidence = 'SYNTHETIC_CONFIRMED' | 'UNKNOWN' | 'PROPOSED';

export type RecordDisposition = 'validated' | 'quarantine';

export type ImportRecordOutcome =
  | 'inserted'
  | 'duplicate'
  | 'corrected'
  | 'identity_conflict';

export type ImportRunStatus = 'running' | 'completed' | 'failed';

export type WeightUnit = 'lb' | 'kg';

export interface RawCanonicalBout {
  contractVersion: ContractVersion;
  source: string | null;
  externalBoutId: string | null;
  tournamentName: string | null;
  tournamentExternalId: string | null;
  eventDate: string | null;
  discipline: string | null;
  ageDivision: string | null;
  weightClass: string | null;
  athleteAName: string | null;
  athleteAExternalId: string | null;
  athleteAClub: string | null;
  athleteBName: string | null;
  athleteBExternalId: string | null;
  athleteBClub: string | null;
  winnerName: string | null;
  winnerExternalId: string | null;
  outcome: string | null;
  method: string | null;
  sourceUrl: string | null;
  resultAvailableAt: string | null;
  retrievedAt: string | null;
  importRunId: string | null;
  rawPayload: Record<string, string | null>;
}

export interface NormalizedAthlete {
  displayName: string;
  externalId: string | null;
  clubName: string | null;
  identityKey: string | null;
}

export interface NormalizedWeightClass {
  raw: string;
  value: number | null;
  unit: WeightUnit | null;
}

export interface NormalizedCanonicalBout {
  contractVersion: ContractVersion;
  source: string;
  externalBoutId: string | null;
  identityKey: string | null;
  tournamentName: string | null;
  tournamentExternalId: string | null;
  tournamentIdentityKey: string | null;
  eventDate: string | null;
  disciplineRaw: string | null;
  discipline: string | null;
  ageDivisionRaw: string | null;
  ageDivision: string | null;
  weightClass: NormalizedWeightClass | null;
  athleteA: NormalizedAthlete | null;
  athleteB: NormalizedAthlete | null;
  winnerName: string | null;
  winnerExternalId: string | null;
  winnerIdentityKey: string | null;
  outcomeRaw: string | null;
  outcome: string | null;
  methodRaw: string | null;
  method: string | null;
  sourceUrl: string | null;
  resultAvailableAt: string | null;
  retrievedAt: string | null;
  importRunId: string | null;
  contentHash: string;
  raw: RawCanonicalBout;
}

export interface ValidatedCanonicalBout extends NormalizedCanonicalBout {
  externalBoutId: string;
  identityKey: string;
  tournamentName: string;
  eventDate: string;
  discipline: string;
  ageDivision: string;
  weightClass: NormalizedWeightClass & { value: number; unit: WeightUnit };
  athleteA: NormalizedAthlete & { identityKey: string; externalId: string };
  athleteB: NormalizedAthlete & { identityKey: string; externalId: string };
  winnerName: string;
  winnerExternalId: string;
  winnerIdentityKey: string;
  method: string;
  sourceUrl: string;
  retrievedAt: string;
  importRunId: string;
}

export interface QuarantineRecord {
  disposition: 'quarantine';
  reasons: string[];
  raw: RawCanonicalBout;
  normalized: NormalizedCanonicalBout | null;
}

export interface ValidatedRecord {
  disposition: 'validated';
  bout: ValidatedCanonicalBout;
}

export type PipelineRecord = ValidatedRecord | QuarantineRecord;

export interface StoredCanonicalBout extends ValidatedCanonicalBout {
  version: number;
  firstSeenAt: string;
  lastSeenAt: string;
  firstImportRunId: string;
  lastImportRunId: string;
}

export interface CanonicalRevision {
  identityKey: string;
  previousVersion: number;
  nextVersion: number;
  previousHash: string;
  nextHash: string;
  previousWinner: string;
  nextWinner: string;
  previousMethod: string;
  nextMethod: string;
  importRunId: string;
  detectedAt: string;
}

export interface AthleteObservation {
  identityKey: string;
  displayName: string;
  clubs: string[];
}

export interface ImportRunRecord {
  id: string;
  source: string;
  contractVersion: ContractVersion;
  status: ImportRunStatus;
  startedAt: string;
  finishedAt: string | null;
  inserted: number;
  duplicates: number;
  corrections: number;
  quarantined: number;
}

export interface CanonicalImportSummary {
  inserted: number;
  duplicates: number;
  corrections: number;
  quarantined: number;
}

export interface PrismaFieldMapping {
  canonicalField: string;
  prismaEntity: string;
  prismaField: string;
  notes: string;
}
