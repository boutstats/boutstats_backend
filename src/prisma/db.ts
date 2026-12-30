import { shouldIsolateDatabase } from '../load-env.js';
import postgres from '@prisma/orm-postgres/runtime';
import { contractFromJson } from '@prisma/orm-postgres/static';
import type { Contract } from './contract.d.js';
import contractJson from './contract.json' with { type: 'json' };

export const contract = contractFromJson<Contract>(contractJson);

export type DatabaseClient = ReturnType<typeof postgres<Contract>>;

export function readDatabaseUrl(): string | undefined {
  if (shouldIsolateDatabase()) {
    return undefined;
  }

  const value = process.env['DATABASE_URL']?.trim();
  return value ? value : undefined;
}

export function createDatabaseClient(url: string): DatabaseClient {
  if (shouldIsolateDatabase()) {
    throw new Error('Database access is isolated in this process');
  }

  return postgres({
    contract,
    url,
  });
}
