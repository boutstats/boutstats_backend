import { Controller, Get } from '@nestjs/common';
import { PrismaService } from './prisma.service.js';
import type {
  AthleteListItem,
  CatalogSnapshot,
  DatabaseHealth,
  MatchListItem,
} from './database.types.js';

@Controller('api')
export class DatabaseController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('database/status')
  getStatus(): Promise<DatabaseHealth> {
    return this.prisma.getHealth();
  }

  @Get('catalog')
  getCatalog(): Promise<CatalogSnapshot> {
    return this.prisma.getCatalog();
  }

  @Get('athletes')
  getAthletes(): Promise<AthleteListItem[]> {
    return this.prisma.listAthletes();
  }

  @Get('matches')
  getMatches(): Promise<MatchListItem[]> {
    return this.prisma.listMatches();
  }
}
