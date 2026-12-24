import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  getHealth(): { status: 'ok'; service: 'boutstats-backend' } {
    return { status: 'ok', service: 'boutstats-backend' };
  }
}
