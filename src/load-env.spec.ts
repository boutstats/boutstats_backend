import { readDatabaseUrl } from './prisma/db.js';
import { shouldIsolateDatabase } from './load-env.js';

describe('test database isolation', () => {
  it('does not load DATABASE_URL from local env files', () => {
    expect(shouldIsolateDatabase()).toBe(true);
    expect(Boolean(readDatabaseUrl())).toBe(false);
  });
});
