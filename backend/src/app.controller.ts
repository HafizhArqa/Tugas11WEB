import { Controller, Get } from '@nestjs/common';
import { isProductionEnv } from './config/env.util';

@Controller('health')
export class AppController {
  @Get()
  getHealth() {
    const isProd = isProductionEnv();
    return {
      status: 'ok',
      service: 'THE FORGE · TaskVault API (NestJS + PostgreSQL)',
      environment: isProd ? 'production' : process.env.NODE_ENV || 'development',
      platform: process.env.VERCEL === '1' ? 'Vercel Serverless' : 'Node.js',
      database: {
        provider: process.env.DATABASE_URL ? 'Managed PostgreSQL (Neon)' : 'Local PostgreSQL',
        synchronize: !isProd && process.env.DB_SYNCHRONIZE === 'true',
      },
      security: {
        jwtAuth: true,
        passwordHashing: 'bcrypt',
        securityHeaders: 'helmet',
        rateLimiting: 'throttler',
        aiDraftHumanInTheLoop: true,
      },
      timestamp: new Date().toISOString(),
    };
  }
}
