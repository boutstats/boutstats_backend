import { Injectable } from '@nestjs/common';
import { PrismaService } from './database/prisma.service.js';
import type { DatabaseHealth } from './database/database.types.js';

export interface HealthResponse {
  status: 'ok';
  service: 'boutstats-backend';
  database: DatabaseHealth;
}

@Injectable()
export class AppService {
  constructor(private readonly prisma: PrismaService) {}

  async getHealth(): Promise<HealthResponse> {
    return {
      status: 'ok',
      service: 'boutstats-backend',
      database: await this.prisma.getHealth(),
    };
  }
}
