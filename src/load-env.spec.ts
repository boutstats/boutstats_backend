import { createDatabaseClient, readDatabaseUrl } from './prisma/db.js';
import { shouldIsolateDatabase } from './load-env.js';

const FICTIONAL_DATABASE_URL =
  'postgresql://synthetic:synthetic@203.0.113.10:5432/boutstats_isolated_fake';

describe('test database isolation', () => {
  const originalDatabaseUrl = process.env.DATABASE_URL;
  const originalNodeEnv = process.env.NODE_ENV;
  const originalIsolateFlag = process.env.BOUTSTATS_ISOLATE_DATABASE;

  afterEach(() => {
    restoreEnv('DATABASE_URL', originalDatabaseUrl);
    restoreEnv('NODE_ENV', originalNodeEnv);
    restoreEnv('BOUTSTATS_ISOLATE_DATABASE', originalIsolateFlag);
  });

  it('does not load DATABASE_URL from local env files', () => {
    expect(shouldIsolateDatabase()).toBe(true);
    expect(Boolean(readDatabaseUrl())).toBe(false);
  });

  it('ignores a fictional DATABASE_URL already present in the process environment', () => {
    process.env.DATABASE_URL = FICTIONAL_DATABASE_URL;
    process.env.BOUTSTATS_ISOLATE_DATABASE = '1';

    expect(shouldIsolateDatabase()).toBe(true);
    expect(readDatabaseUrl()).toBeUndefined();
  });

  it('does not create a Prisma client while isolation is enabled', () => {
    process.env.DATABASE_URL = FICTIONAL_DATABASE_URL;
    process.env.NODE_ENV = 'test';

    expect(() => createDatabaseClient(FICTIONAL_DATABASE_URL)).toThrow(
      'Database access is isolated in this process',
    );
  });

  it('reads DATABASE_URL when isolation is disabled', () => {
    process.env.NODE_ENV = 'production';
    delete process.env.BOUTSTATS_ISOLATE_DATABASE;
    process.env.DATABASE_URL = FICTIONAL_DATABASE_URL;

    expect(shouldIsolateDatabase()).toBe(false);
    expect(readDatabaseUrl()).toBe(FICTIONAL_DATABASE_URL);
  });
});

function restoreEnv(name: string, value: string | undefined): void {
  if (value === undefined) {
    delete process.env[name];
  } else {
    process.env[name] = value;
  }
}
