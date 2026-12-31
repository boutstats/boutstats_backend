import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { vi } from 'vitest';
import { AppModule } from './../src/app.module.js';

describe('Synthetic tournament catalog (e2e)', () => {
  let app: INestApplication<App>;
  const originalDatabaseUrl = process.env.DATABASE_URL;

  beforeEach(async () => {
    process.env.DATABASE_URL = '';
    process.env.BOUTSTATS_ISOLATE_DATABASE = '1';
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  afterEach(async () => {
    await app.close();
    if (originalDatabaseUrl === undefined) {
      delete process.env.DATABASE_URL;
    } else {
      process.env.DATABASE_URL = originalDatabaseUrl;
    }
  });

  it('returns labeled synthetic tournaments without scraping or touching PostgreSQL', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');

    const health = await request(app.getHttpServer())
      .get('/api/health')
      .expect(200);
    expect(health.body.database.configured).toBe(false);

    const response = await request(app.getHttpServer())
      .get('/api/synthetic/tournaments')
      .expect(200);

    expect(response.body.dataKind).toBe('synthetic-test-data');
    expect(response.body.label).toBe('Synthetic Test Data');
    expect(response.body.total).toBe(8);
    expect(response.body.page).toBe(1);
    expect(response.body.pageSize).toBe(10);
    expect(response.body.items).toHaveLength(8);
    expect(response.body.items[0]).toMatchObject({
      dataKind: 'synthetic-test-data',
      source: 'usaw-results',
      tournamentExternalId: '910000001',
      tournamentName: 'Synthetic Harbor Open',
      eventDate: '2026-01-10',
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it('supports search, date filters, sorting, and pagination', async () => {
    const search = await request(app.getHttpServer())
      .get('/api/synthetic/tournaments')
      .query({ q: 'Harbor' })
      .expect(200);
    expect(search.body.total).toBe(2);
    expect(
      search.body.items.map(
        (item: { tournamentExternalId: string }) => item.tournamentExternalId,
      ),
    ).toEqual(['910000001', '910000006']);

    const dates = await request(app.getHttpServer())
      .get('/api/synthetic/tournaments')
      .query({ dateFrom: '2026-02-01', dateTo: '2026-02-28' })
      .expect(200);
    expect(dates.body.total).toBe(2);
    expect(
      dates.body.items.map((item: { eventDate: string }) => item.eventDate),
    ).toEqual(['2026-02-07', '2026-02-14']);

    const sorted = await request(app.getHttpServer())
      .get('/api/synthetic/tournaments')
      .query({ sort: 'tournamentName', order: 'desc', pageSize: '3' })
      .expect(200);
    expect(sorted.body.total).toBe(8);
    expect(sorted.body.items).toHaveLength(3);
    expect(sorted.body.items[0].tournamentName).toBe(
      'Synthetic Valley Folkstyle',
    );

    const page = await request(app.getHttpServer())
      .get('/api/synthetic/tournaments')
      .query({ page: '2', pageSize: '3' })
      .expect(200);
    expect(page.body.page).toBe(2);
    expect(page.body.pageSize).toBe(3);
    expect(page.body.total).toBe(8);
    expect(page.body.items).toHaveLength(3);
    expect(page.body.items[0].tournamentExternalId).toBe('910000004');
  });

  it('returns an empty page and rejects invalid query parameters', async () => {
    const empty = await request(app.getHttpServer())
      .get('/api/synthetic/tournaments')
      .query({ q: 'No Such Synthetic Event' })
      .expect(200);
    expect(empty.body.items).toEqual([]);
    expect(empty.body.total).toBe(0);
    expect(empty.body.label).toBe('Synthetic Test Data');

    await request(app.getHttpServer())
      .get('/api/synthetic/tournaments')
      .query({ dateFrom: '2026-13-01' })
      .expect(400);
    await request(app.getHttpServer())
      .get('/api/synthetic/tournaments')
      .query({ pageSize: '100' })
      .expect(400);
    await request(app.getHttpServer())
      .get('/api/synthetic/tournaments')
      .query({ sort: 'rating' })
      .expect(400);
    await request(app.getHttpServer())
      .get('/api/synthetic/tournaments')
      .query({ page: '9007199254740993' })
      .expect(400);
    await request(app.getHttpServer())
      .get('/api/synthetic/tournaments')
      .query({ page: `1${'0'.repeat(400)}` })
      .expect(400);
    await request(app.getHttpServer())
      .get('/api/synthetic/tournaments')
      .query({ page: String(Number.MAX_SAFE_INTEGER), pageSize: '10' })
      .expect(400);

    const beyond = await request(app.getHttpServer())
      .get('/api/synthetic/tournaments')
      .query({ page: '99', pageSize: '10' })
      .expect(200);
    expect(beyond.body.items).toEqual([]);
    expect(beyond.body.total).toBe(8);
    expect(beyond.body.page).toBe(99);
  });

  it('does not change the existing synthetic demo endpoints', async () => {
    const latest = await request(app.getHttpServer())
      .get('/api/synthetic-runs/latest')
      .expect(200);
    expect(latest.body.label).toBe('Synthetic Test Data');
    expect(latest.body.status).toBe('idle');
  });
});
