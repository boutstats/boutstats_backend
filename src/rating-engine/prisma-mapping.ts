import type { PrismaRatingFieldMapping } from './types.js';

export const RATING_ENGINE_PRISMA_MAPPINGS: PrismaRatingFieldMapping[] = [
  {
    contractField: 'runId',
    prismaEntity: 'RatingRun',
    prismaField: 'id',
    notes:
      'PROPOSED mapping: Prisma creates an internal UUID for RatingRun.id. RatingEngineOutput.runId identifies one engine execution and is not snapshotId. Until agreed, store the external runId separately from the internal UUID.',
  },
  {
    contractField: 'snapshotId',
    prismaEntity: 'RatingRun',
    prismaField: 'snapshotId',
    notes: 'There is no separate snapshot composition entity.',
  },
  {
    contractField: 'cutoffAt',
    prismaEntity: 'RatingRun',
    prismaField: 'cutoffAt',
    notes: 'Stored on the run, not on the engine output contract.',
  },
  {
    contractField: 'algorithmVersion',
    prismaEntity: 'RatingRun',
    prismaField: 'algorithmVersion',
    notes: 'Value is supplied by the external engine.',
  },
  {
    contractField: 'config',
    prismaEntity: 'RatingRun',
    prismaField: 'params',
    notes: 'Json payload. Parameter schema is OPEN.',
  },
  {
    contractField: 'diagnostics',
    prismaEntity: 'RatingRun',
    prismaField: 'diagnostics',
    notes: 'Json payload.',
  },
  {
    contractField: 'status',
    prismaEntity: 'RatingRun',
    prismaField: 'status',
    notes: 'Free-form string; allowed values are not constrained.',
  },
  {
    contractField: 'contractVersion',
    prismaEntity: 'RatingRun',
    prismaField: 'none',
    notes: 'RatingRun has no contractVersion column.',
  },
  {
    contractField: 'dataVersion',
    prismaEntity: 'RatingRun',
    prismaField: 'none',
    notes: 'Snapshot data version is not stored on RatingRun.',
  },
  {
    contractField: 'athletes[].athleteId',
    prismaEntity: 'CurrentRating / RatingHistory',
    prismaField: 'athleteId',
    notes: 'Internal athlete identifier.',
  },
  {
    contractField: 'athletes[].pool',
    prismaEntity: 'CurrentRating / RatingHistory',
    prismaField: 'pool',
    notes: 'Pool semantics remain OPEN (D-001).',
  },
  {
    contractField: 'athletes[].rating',
    prismaEntity: 'CurrentRating',
    prismaField: 'rating',
    notes: 'Decimal stored as string. Backend must not compute this value.',
  },
  {
    contractField: 'athletes[].rd',
    prismaEntity: 'CurrentRating',
    prismaField: 'rd',
    notes: 'Nullable. Support must be confirmed by the math developer.',
  },
  {
    contractField: 'athletes[].lastBoutDate',
    prismaEntity: 'CurrentRating',
    prismaField: 'lastBoutDate',
    notes: 'Nullable Date.',
  },
  {
    contractField: 'athletes[].eligibility',
    prismaEntity: 'CurrentRating',
    prismaField: 'eligibility',
    notes:
      'Required string in Prisma, while eligibility policy remains OPEN (D-002, D-006).',
  },
  {
    contractField: 'athletes[].history[]',
    prismaEntity: 'RatingHistory',
    prismaField: 'eventDate / rating / rd',
    notes: 'Unique (runId, athleteId, pool, eventDate).',
  },
  {
    contractField: 'athletes[].rank / tier / percentile',
    prismaEntity: 'PublishedRatingSnapshot',
    prismaField: 'values',
    notes:
      'No dedicated columns. DATABASE.md does not place tier in the math core. D-007 OPEN.',
  },
  {
    contractField: 'publication pointer',
    prismaEntity: 'PublishedRatingVersion',
    prismaField: 'pool / activeRunId / publishedAt',
    notes: 'One active run per pool. Production publication is out of scope.',
  },
  {
    contractField: 'published snapshot values',
    prismaEntity: 'PublishedRatingSnapshot',
    prismaField: 'publishedRunId / snapshotDate / athleteId / values',
    notes: 'values is untyped Json. Distinct from reconstructed RatingHistory.',
  },
];
