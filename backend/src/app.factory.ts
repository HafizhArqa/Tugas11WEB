import { INestApplication, ValidationPipe } from '@nestjs/common';
import helmet from 'helmet';
import { isProductionEnv, parseCorsOrigins } from './config/env.util';

/**
 * Konfigurasi terpusat NestJS (dipakai bersama oleh main.ts lokal dan vercel.ts serverless)
 * agar Security Headers, CORS lintas origin, Trust Proxy, dan ValidationPipe selalu identik.
 */
export function configureApp(app: INestApplication): string[] {
  const isProd = isProductionEnv();

  // Percayai reverse proxy cloud (Vercel/Render) agar rate limiter membaca IP klien asli
  const httpAdapter = app.getHttpAdapter();
  const instance = httpAdapter.getInstance();
  if (typeof instance?.set === 'function') {
    instance.set('trust proxy', 1);
  }

  // Prefix global API agar seluruh endpoint berada di bawah /api
  app.setGlobalPrefix('api');

  // Security Headers menggunakan Helmet
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:'],
          connectSrc: ["'self'"],
        },
      },
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  // Konfigurasi CORS eksplisit lintas origin dari environment variable
  const allowedOrigins = parseCorsOrigins(
    process.env.CORS_ORIGINS || process.env.FRONTEND_URL,
    isProd,
  );

  app.enableCors({
    origin: allowedOrigins,
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: false, // Autentikasi via Bearer JWT header (mitigasi CSRF)
    optionsSuccessStatus: 204,
  });

  // Validasi DTO global
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  return allowedOrigins;
}
