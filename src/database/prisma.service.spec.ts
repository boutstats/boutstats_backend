import { PrismaService } from './prisma.service.js';

describe('PrismaService', () => {
  const originalUrl = process.env.DATABASE_URL;

  afterEach(() => {
    if (originalUrl === undefined) {
      delete process.env.DATABASE_URL;
    } else {
      process.env.DATABASE_URL = originalUrl;
    }
  });

  it('reports that the database is not configured when DATABASE_URL is missing', async () => {
    delete process.env.DATABASE_URL;
    const service = new PrismaService();

    await expect(service.getHealth()).resolves.toEqual({
      configured: false,
      reachable: false,
      schemaReady: false,
      tableCount: 0,
      tables: [],
      message: 'DATABASE_URL is not set',
    });
    await expect(service.getCatalog()).resolves.toMatchObject({
      schemaReady: false,
      athletes: [],
      matches: [],
    });

    await service.onModuleDestroy();
  });
});
