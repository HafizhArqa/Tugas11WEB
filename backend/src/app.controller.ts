import { Controller, Get } from '@nestjs/common';

@Controller('health')
export class AppController {
  @Get()
  getHealth() {
    return {
      status: 'ok',
      service: 'TaskVault API (NestJS + PostgreSQL)',
      security: {
        jwtAuth: true,
        passwordHashing: 'bcrypt',
        securityHeaders: 'helmet',
        rateLimiting: 'throttler',
      },
      timestamp: new Date().toISOString(),
    };
  }
}
