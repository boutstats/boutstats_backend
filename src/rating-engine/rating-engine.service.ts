import { Injectable } from '@nestjs/common';
import { InMemoryPublicationHold, runRatingEngineContract } from './lifecycle.js';
import { MockRatingEngineAdapter } from './mock-adapter.js';
import { RATING_ENGINE_PRISMA_MAPPINGS } from './prisma-mapping.js';
import { serializeRatingEngineInput } from './serialize.js';
import {
  SYNTHETIC_EXPECTED_ATHLETE_IDS,
  SYNTHETIC_RATING_ENGINE_INPUT,
} from './synthetic-fixtures.js';
import type { CandidateRatingRun } from './types.js';

@Injectable()
export class RatingEngineService {
  private readonly hold = new InMemoryPublicationHold();
  private readonly adapter = new MockRatingEngineAdapter('success');

  getPrismaMappings() {
    return RATING_ENGINE_PRISMA_MAPPINGS;
  }

  serializeSyntheticInput(): string {
    return serializeRatingEngineInput(SYNTHETIC_RATING_ENGINE_INPUT);
  }

  async runSyntheticMock(timeoutMs = 50): Promise<CandidateRatingRun> {
    return runRatingEngineContract({
      input: SYNTHETIC_RATING_ENGINE_INPUT,
      adapter: this.adapter,
      timeoutMs,
      hold: this.hold,
      expectedAthleteIds: SYNTHETIC_EXPECTED_ATHLETE_IDS,
    });
  }
}
