import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service.js';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get('api/health')
  getHealth(): { status: 'ok'; service: 'boutstats-backend' } {
    return this.appService.getHealth();
  }
}
