import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import helmet from 'helmet';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Prefix global API agar semua endpoint berada di bawah /api
  app.setGlobalPrefix('api');

  // Keamanan Dasar #1: Security Headers menggunakan Helmet
  // Memasang X-Content-Type-Options, X-Frame-Options, Content-Security-Policy,
  // Referrer-Policy, Strict-Transport-Security, serta menghapus X-Powered-By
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

  // Konfigurasi CORS ketat (membatasi origin hanya ke frontend yang diizinkan)
  const allowedOrigins = (process.env.FRONTEND_URL || 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.enableCors({
    origin: allowedOrigins,
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: false, // Autentikasi menggunakan Bearer JWT header, bukan cookie (mitigasi CSRF)
  });

  // Validasi DTO global: menolak field tidak terdaftar & menormalkan tipe data
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const port = Number(process.env.PORT) || 3001;
  await app.listen(port);
  console.log(`TaskVault API berjalan di http://localhost:${port}/api`);
}

bootstrap();
