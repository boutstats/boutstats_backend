import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';

describe('AppController (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  it('/api/health (GET)', () => {
    return request(app.getHttpServer())
      .get('/api/health')
      .expect(200)
      .expect({ status: 'ok', service: 'boutstats-backend' });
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
  });
});
