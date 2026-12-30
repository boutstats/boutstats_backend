import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';

const FICTIONAL_DATABASE_URL =
  'postgresql://synthetic:synthetic@203.0.113.10:5432/boutstats_isolated_fake';

describe('Synthetic runs (e2e)', () => {
  let app: INestApplication<App>;
  const originalDatabaseUrl = process.env.DATABASE_URL;

  beforeEach(async () => {
    process.env.DATABASE_URL = FICTIONAL_DATABASE_URL;
    process.env.BOUTSTATS_ISOLATE_DATABASE = '1';
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  it('runs the synthetic scenario and returns labeled test data', async () => {
    const health = await request(app.getHttpServer()).get('/api/health').expect(200);
    expect(health.body.database.configured).toBe(false);

    const response = await request(app.getHttpServer())
      .post('/api/synthetic-runs')
      .expect(201);

    expect(response.body.dataKind).toBe('synthetic-test-data');
    expect(response.body.label).toBe('Synthetic Test Data');
    expect(response.body.status).toBe('stopped');
    expect(response.body.library).toBe('cheerio-fetch');
    expect(response.body.storedCount).toBe(3);
    expect(response.body.duplicates).toBe(3);
    expect(response.body.corrections).toBe(1);
    expect(response.body.incomplete).toHaveLength(1);
    expect(response.body.ambiguous).toHaveLength(2);
    expect(
      response.body.errors.some(
        (error: { kind: string }) => error.kind === 'access-restricted',
      ),
    ).toBe(true);
    expect(
      response.body.errors.some(
        (error: { kind: string }) => error.kind === 'network',
      ),
    ).toBe(true);
    expect(response.body.comparison).toBeNull();
  });

  afterEach(async () => {
    await app.close();
    if (originalDatabaseUrl === undefined) {
      delete process.env.DATABASE_URL;
    } else {
      process.env.DATABASE_URL = originalDatabaseUrl;
    }
  });
});
