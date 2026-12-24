import { Controller, Get, Post } from '@nestjs/common';
import { SyntheticService } from './synthetic.service.js';
import type { SyntheticRunSnapshot } from './synthetic.types.js';

@Controller('api/synthetic-runs')
export class SyntheticController {
  constructor(private readonly syntheticService: SyntheticService) {}

  @Get('latest')
  getLatest(): SyntheticRunSnapshot {
    return this.syntheticService.getLatest();
  }

  @Post()
  runScenario(): Promise<SyntheticRunSnapshot> {
    return this.syntheticService.runScenario();
  }
}
