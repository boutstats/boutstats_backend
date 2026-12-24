import { Module } from '@nestjs/common';
import { SyntheticController } from './synthetic.controller.js';
import { SyntheticService } from './synthetic.service.js';

@Module({
  controllers: [SyntheticController],
  providers: [SyntheticService],
})
export class SyntheticModule {}
