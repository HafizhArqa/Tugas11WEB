import { ConfigService } from '@nestjs/config';

const FORBIDDEN_PROD_SECRETS = new Set([
  'taskvault-super-secret-jwt-key-pekan11-ubah-di-production',
  'changeme',
  'secret',
  'your_jwt_secret_here',
]);

export function isProductionEnv(config?: ConfigService): boolean {
  const nodeEnv = config
    ? config.get<string>('NODE_ENV')
    : process.env.NODE_ENV;
  const vercelFlag = config ? config.get<string>('VERCEL') : process.env.VERCEL;
  return nodeEnv === 'production' || vercelFlag === '1';
}

export function getRequiredEnv(config: ConfigService, key: string): string {
  const value = (config.get<string>(key) || '').trim();
  if (!value) {
    throw new Error(
      `Konfigurasi environment variable wajib "${key}" belum diset. Pastikan nilai tersedia di .env (lokal) atau Dashboard Hosting (production).`,
    );
  }
  return value;
}

export function getJwtSecret(config: ConfigService): string {
  const secret = getRequiredEnv(config, 'JWT_SECRET');
  if (isProductionEnv(config)) {
    if (secret.length < 32 || FORBIDDEN_PROD_SECRETS.has(secret)) {
      throw new Error(
        'JWT_SECRET di production harus berupa string acak kuat minimal 32 karakter dan bukan nilai contoh/default.',
      );
    }
  }
  return secret;
}

export function parseCorsOrigins(
  rawOrigins: string | undefined,
  isProd: boolean,
): string[] {
  const cleaned = (rawOrigins || '')
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  if (cleaned.length === 0) {
    if (isProd) {
      throw new Error(
        'CORS_ORIGINS atau FRONTEND_URL wajib diset pada environment production agar komunikasi lintas origin terkonfigurasi secara eksplisit.',
      );
    }
    return ['http://localhost:5173'];
  }

  return cleaned;
}
