import { PrismaService } from './prisma.service.js';

const FICTIONAL_DATABASE_URL =
  'postgresql://synthetic:synthetic@203.0.113.10:5432/boutstats_isolated_fake';

const poolState = vi.hoisted(() => ({
  constructed: 0,
}));

vi.mock('pg', () => ({
  Pool: class {
    constructor() {
      poolState.constructed += 1;
      throw new Error('PostgreSQL Pool must not be created in isolated mode');
    }
  },
}));

describe('PrismaService', () => {
  const originalUrl = process.env.DATABASE_URL;
  const originalIsolateFlag = process.env.BOUTSTATS_ISOLATE_DATABASE;

  beforeEach(() => {
    poolState.constructed = 0;
    process.env.BOUTSTATS_ISOLATE_DATABASE = '1';
  });

  afterEach(() => {
    restoreEnv('DATABASE_URL', originalUrl);
    restoreEnv('BOUTSTATS_ISOLATE_DATABASE', originalIsolateFlag);
  });

  it('reports that the database is not configured when DATABASE_URL is missing', async () => {
    process.env.DATABASE_URL = '';
    const service = new PrismaService();

    await expect(service.getHealth()).resolves.toEqual({
      configured: false,
      reachable: false,
      schemaReady: false,
      tableCount: 0,
      tables: [],
      message: 'DATABASE_URL is not set',
    });
    await expect(service.getCatalog()).resolves.toMatchObject({
      schemaReady: false,
      athletes: [],
      matches: [],
    });
    expect(poolState.constructed).toBe(0);

    await service.onModuleDestroy();
  });

  it('does not open PostgreSQL when a fictional DATABASE_URL is already set', async () => {
    process.env.DATABASE_URL = FICTIONAL_DATABASE_URL;
    const service = new PrismaService();

    expect(service.isConfigured()).toBe(false);
    expect(poolState.constructed).toBe(0);
    await expect(service.getHealth()).resolves.toMatchObject({
      configured: false,
      reachable: false,
      schemaReady: false,
    });
    await expect(service.listAthletes()).resolves.toEqual([]);
    await expect(service.listMatches()).resolves.toEqual([]);

    await service.onModuleDestroy();
  });
});

function restoreEnv(name: string, value: string | undefined): void {
  if (value === undefined) {
    delete process.env[name];
  } else {
    process.env[name] = value;
  }
}
