import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { DatabaseModule } from './database/database.module.js';
import { shouldIsolateDatabase } from './load-env.js';
import { SyntheticCatalogModule } from './catalog-observations/synthetic-catalog.module.js';
import { RatingEngineModule } from './rating-engine/rating-engine.module.js';
import { SyntheticModule } from './synthetic/synthetic.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env.local', '.env'],
      ignoreEnvFile: shouldIsolateDatabase(),
    }),
    DatabaseModule,
    SyntheticModule,
    SyntheticCatalogModule,
    RatingEngineModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
