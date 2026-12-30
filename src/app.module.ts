import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { DatabaseModule } from './database/database.module.js';
import { shouldIsolateDatabase } from './load-env.js';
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
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
