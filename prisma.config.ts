import { config } from 'dotenv';

const isolateDatabase =
  process.env.BOUTSTATS_ISOLATE_DATABASE === '1' ||
  process.env.NODE_ENV === 'test';

if (!isolateDatabase) {
  config({ path: '.env.local' });
  config({ path: '.env' });
}
import { defineConfig as ormConfig } from '@prisma/orm-postgres/config';
import { definePrismaConfig } from 'prisma/config';

export default definePrismaConfig({
  orm: ormConfig({
    contract: "./src/prisma/contract.prisma",
    db: {
      connection: isolateDatabase ? undefined : process.env['DATABASE_URL'],
    },
  }),
});
