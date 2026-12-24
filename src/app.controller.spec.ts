import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { PrismaService } from './database/prisma.service.js';

describe('AppController', () => {
  let appController: AppController;

  beforeEach(async () => {
    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [
        AppService,
        {
          provide: PrismaService,
          useValue: {
            getHealth: async () => ({
              configured: false,
              reachable: false,
              schemaReady: false,
              tableCount: 0,
              tables: [],
              message: 'DATABASE_URL is not set',
            }),
          },
        },
      ],
    }).compile();

    appController = app.get<AppController>(AppController);
  });

  it('returns health status', async () => {
    await expect(appController.getHealth()).resolves.toEqual({
      status: 'ok',
      service: 'boutstats-backend',
      database: {
        configured: false,
        reachable: false,
        schemaReady: false,
        tableCount: 0,
        tables: [],
        message: 'DATABASE_URL is not set',
      },
    });
  });
});
