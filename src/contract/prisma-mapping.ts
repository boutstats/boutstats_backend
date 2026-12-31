import type { PrismaFieldMapping } from './types.js';

export const PRISMA_FIELD_MAPPINGS: PrismaFieldMapping[] = [
  {
    canonicalField: 'source',
    prismaEntity: 'MatchRevision / ImportRun / External*Identity',
    prismaField: 'source',
    notes: 'Match itself has no source column.',
  },
  {
    canonicalField: 'externalBoutId',
    prismaEntity: 'MatchRevision',
    prismaField: 'externalKey',
    notes:
      'Nullable and not globally unique. Match has no external identity column.',
  },
  {
    canonicalField: 'tournamentName',
    prismaEntity: 'Tournament',
    prismaField: 'name',
    notes: 'normalizedName must be derived without inventing source IDs.',
  },
  {
    canonicalField: 'tournamentExternalId',
    prismaEntity: 'ExternalTournamentIdentity',
    prismaField: 'sourceKey',
    notes: 'Unique per (source, sourceKey). USA Wrestling ID is UNKNOWN.',
  },
  {
    canonicalField: 'eventDate',
    prismaEntity: 'Match',
    prismaField: 'eventDate',
    notes: 'Nullable in Prisma; validated contract requires a date.',
  },
  {
    canonicalField: 'discipline',
    prismaEntity: 'Discipline / Match',
    prismaField: 'code / disciplineId',
    notes: 'Dictionary of source aliases is OPEN (D-001).',
  },
  {
    canonicalField: 'ageDivision',
    prismaEntity: 'Division / Match',
    prismaField: 'code / divisionId',
    notes: 'Prisma Division is the closest age-category entity.',
  },
  {
    canonicalField: 'weightClass',
    prismaEntity: 'WeightClass / Match',
    prismaField: 'code / weightClassId',
    notes: 'No unit column; lb/kg cannot be stored separately today.',
  },
  {
    canonicalField: 'athlete displayName',
    prismaEntity: 'Athlete',
    prismaField: 'givenName / familyName',
    notes: 'No displayName. Name splitting is OPEN and must not be guessed.',
  },
  {
    canonicalField: 'athlete externalId',
    prismaEntity: 'ExternalAthleteIdentity',
    prismaField: 'sourceKey',
    notes: 'Unique per (source, sourceKey). Name is not a key.',
  },
  {
    canonicalField: 'club',
    prismaEntity: 'Club / AthleteClub',
    prismaField: 'name / athleteId+clubId',
    notes: 'Club.name is not unique. Club change is a new AthleteClub observation.',
  },
  {
    canonicalField: 'winnerName / winnerExternalId',
    prismaEntity: 'Match / ExternalAthleteIdentity',
    prismaField: 'winnerAthleteId / sourceKey',
    notes:
      'Winner is a result field, not part of match identity. Prefer the participant external ID; a name is accepted only when it matches exactly one participant.',
  },
  {
    canonicalField: 'outcome',
    prismaEntity: 'Match',
    prismaField: 'outcome',
    notes: 'Outcome vocabulary is OPEN (D-006).',
  },
  {
    canonicalField: 'method',
    prismaEntity: 'Match',
    prismaField: 'method',
    notes: 'Unknown methods must not be rewritten.',
  },
  {
    canonicalField: 'sourceUrl',
    prismaEntity: 'Tournament / MatchRevision',
    prismaField: 'sourceUrl / provenance',
    notes: 'Match has no source URL column.',
  },
  {
    canonicalField: 'resultAvailableAt',
    prismaEntity: 'MatchRevision',
    prismaField: 'availableAt',
    notes: 'Must stay null when unknown; do not copy eventDate.',
  },
  {
    canonicalField: 'retrievedAt',
    prismaEntity: 'ImportRun',
    prismaField: 'startedAt',
    notes: 'No per-record retrievedAt column.',
  },
  {
    canonicalField: 'recordVersion',
    prismaEntity: 'MatchRevision',
    prismaField: 'version',
    notes: 'Unique per (matchId, version). Previous payload is not stored.',
  },
  {
    canonicalField: 'importRunId',
    prismaEntity: 'ImportRun',
    prismaField: 'id',
    notes: 'ReviewItem is not linked to ImportRun.',
  },
  {
    canonicalField: 'quarantine reasons',
    prismaEntity: 'ReviewItem',
    prismaField: 'reason / entityType / entityKey',
    notes: 'No raw payload, importRunId, or contractVersion.',
  },
];
