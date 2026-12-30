import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';

const FICTIONAL_DATABASE_URL =
  'postgresql://synthetic:synthetic@203.0.113.10:5432/boutstats_isolated_fake';

describe('AppController (e2e)', () => {
  let app: INestApplication<App>;
  const originalDatabaseUrl = process.env.DATABASE_URL;

  beforeEach(async () => {
    process.env.DATABASE_URL = '';
    process.env.BOUTSTATS_ISOLATE_DATABASE = '1';
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  it('/api/health (GET)', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/health')
      .expect(200);

    expect(response.body.status).toBe('ok');
    expect(response.body.service).toBe('boutstats-backend');
    expect(response.body.database).toMatchObject({
      configured: false,
      reachable: false,
      schemaReady: false,
    });
  });

  it('/api/catalog (GET) returns an empty catalog when the database is not configured', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/catalog')
      .expect(200);

    expect(response.body.schemaReady).toBe(false);
    expect(response.body.athletes).toEqual([]);
    expect(response.body.matches).toEqual([]);
  });

  it('/api/synthetic-runs/latest (GET) starts idle with synthetic label', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/synthetic-runs/latest')
      .expect(200);

    expect(response.body.dataKind).toBe('synthetic-test-data');
    expect(response.body.label).toBe('Synthetic Test Data');
    expect(response.body.status).toBe('idle');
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

describe('isolated database access (e2e)', () => {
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

  it('does not connect when a fictional DATABASE_URL is already present', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/health')
      .expect(200);

    expect(response.body.database).toMatchObject({
      configured: false,
      reachable: false,
      schemaReady: false,
    });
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
