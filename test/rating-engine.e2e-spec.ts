import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { AppModule } from './../src/app.module.js';
import { RatingEngineService } from './../src/rating-engine/rating-engine.service.js';
import { SYNTHETIC_MOCK_NOTICE } from './../src/rating-engine/version.js';

describe('Rating engine contract (e2e)', () => {
  let app: INestApplication;

  beforeEach(async () => {
    process.env.DATABASE_URL = '';
    process.env.BOUTSTATS_ISOLATE_DATABASE = '1';
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('runs the synthetic mock adapter without publishing ratings over HTTP', async () => {
    const service = app.get(RatingEngineService);
    const serialized = service.serializeSyntheticInput();
    expect(serialized).toContain('SYN-SNAP-001');

    const result = await service.runSyntheticMock();
    expect(result.accepted).toBe(true);
    expect(result.output?.diagnostics.notice).toBe(SYNTHETIC_MOCK_NOTICE);
    expect(result.output?.athletes[0]?.rating).toBe('1111.11');
    expect(result.output?.athletes).toHaveLength(3);
    expect(result.runId).not.toBe(result.snapshotId);
    expect(service.getPrismaMappings().length).toBeGreaterThan(0);
  });
});
