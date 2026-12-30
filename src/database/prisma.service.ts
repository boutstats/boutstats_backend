import { Injectable, type OnModuleDestroy } from '@nestjs/common';
import { Pool } from 'pg';
import { shouldIsolateDatabase } from '../load-env.js';
import {
  createDatabaseClient,
  readDatabaseUrl,
  type DatabaseClient,
} from '../prisma/db.js';
import type {
  AthleteListItem,
  CatalogSnapshot,
  DatabaseHealth,
  MatchListItem,
} from './database.types.js';

const EXPECTED_TABLES = ['athlete', 'match'] as const;

@Injectable()
export class PrismaService implements OnModuleDestroy {
  private readonly databaseUrl = shouldIsolateDatabase()
    ? undefined
    : readDatabaseUrl();
  private readonly pool =
    this.databaseUrl && !shouldIsolateDatabase()
      ? new Pool({ connectionString: this.databaseUrl })
      : null;
  private readonly client: DatabaseClient | null =
    this.databaseUrl && !shouldIsolateDatabase()
      ? createDatabaseClient(this.databaseUrl)
      : null;

  isConfigured(): boolean {
    return this.databaseUrl !== undefined;
  }

  async getHealth(): Promise<DatabaseHealth> {
    if (!this.pool) {
      return {
        configured: false,
        reachable: false,
        schemaReady: false,
        tableCount: 0,
        tables: [],
        message: 'DATABASE_URL is not set',
      };
    }

    try {
      const tables = await this.listPublicTables();
      const schemaReady = EXPECTED_TABLES.every((table) => tables.includes(table));
      return {
        configured: true,
        reachable: true,
        schemaReady,
        tableCount: tables.length,
        tables,
        message: schemaReady
          ? 'Connected to PostgreSQL; application tables are present'
          : 'Connected to PostgreSQL; application tables are not created yet',
      };
    } catch (error) {
      return {
        configured: true,
        reachable: false,
        schemaReady: false,
        tableCount: 0,
        tables: [],
        message:
          error instanceof Error
            ? error.message
            : 'Unable to reach PostgreSQL',
      };
    }
  }

  async getCatalog(): Promise<CatalogSnapshot> {
    const health = await this.getHealth();
    if (!health.schemaReady || !this.client) {
      return {
        schemaReady: false,
        athletes: [],
        matches: [],
        athleteCount: 0,
        matchCount: 0,
        message: health.message,
      };
    }

    const athletes = await this.listAthletes();
    const matches = await this.listMatches();
    return {
      schemaReady: true,
      athletes,
      matches,
      athleteCount: athletes.length,
      matchCount: matches.length,
      message: 'Catalog loaded from PostgreSQL',
    };
  }

  async listAthletes(): Promise<AthleteListItem[]> {
    const health = await this.getHealth();
    if (!health.schemaReady || !this.client) {
      return [];
    }

    const rows = await this.client.orm.public.Athlete.select(
      'id',
      'givenName',
      'familyName',
    )
      .limit(100)
      .all();

    return rows.map((row) => ({
      id: String(row.id),
      givenName: row.givenName,
      familyName: row.familyName,
    }));
  }

  async listMatches(): Promise<MatchListItem[]> {
    const health = await this.getHealth();
    if (!health.schemaReady || !this.client) {
      return [];
    }

    const rows = await this.client.orm.public.Match.select(
      'id',
      'eventDate',
      'status',
      'outcome',
      'method',
      'athleteAId',
      'athleteBId',
      'winnerAthleteId',
    )
      .limit(100)
      .all();

    return rows.map((row) => ({
      id: String(row.id),
      eventDate: row.eventDate,
      status: row.status,
      outcome: row.outcome,
      method: row.method,
      athleteAId: String(row.athleteAId),
      athleteBId: String(row.athleteBId),
      winnerAthleteId: row.winnerAthleteId ? String(row.winnerAthleteId) : null,
    }));
  }

  async onModuleDestroy(): Promise<void> {
    await this.client?.close();
    await this.pool?.end();
  }

  private async listPublicTables(): Promise<string[]> {
    if (!this.pool) {
      return [];
    }

    const result = await this.pool.query<{ tablename: string }>(
      `SELECT tablename
       FROM pg_catalog.pg_tables
       WHERE schemaname = 'public'
       ORDER BY tablename`,
    );
    return result.rows.map((row) => row.tablename);
  }
}
