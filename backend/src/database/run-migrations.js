/**
 * Explicit Versioned Database Migration Runner (Production-Safe)
 *
 * Perbedaan Production vs Lokal:
 * - Lokal: dapat memakai DB_SYNCHRONIZE=true untuk iterasi cepat.
 * - Production: TypeORM synchronize WAJIB false. Skema dikelola lewat file SQL
 *   berversi di `src/database/migrations/*.sql`, dieksekusi di dalam transaksi
 *   menggunakan koneksi direct/unpooled (`DATABASE_URL_UNPOOLED`), dan dicatat
 *   pada tabel `public.schema_migrations` agar idempotent & dapat diaudit.
 */

const fs = require('node:fs');
const path = require('node:path');
const { Client } = require('pg');

function loadLocalEnvIfPresent() {
  const envPath = path.resolve(__dirname, '../../.env');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim();
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

function buildClientConfig() {
  // Prioritaskan DATABASE_URL_UNPOOLED (direct connection) untuk DDL migrasi Neon
  const connectionString = (
    process.env.DATABASE_URL_UNPOOLED ||
    process.env.DATABASE_URL ||
    ''
  ).trim();

  const useSsl =
    process.env.DB_SSL === 'true' ||
    connectionString.includes('sslmode=require') ||
    process.env.NODE_ENV === 'production';

  if (connectionString) {
    return {
      connectionString,
      ssl: useSsl ? { rejectUnauthorized: false } : false,
    };
  }

  return {
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || '5432'),
    user: process.env.DB_USERNAME,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    ssl: useSsl ? { rejectUnauthorized: false } : false,
  };
}

async function runMigrations() {
  loadLocalEnvIfPresent();
  const migrationsDir = path.join(__dirname, 'migrations');
  const files = fs
    .readdirSync(migrationsDir)
    .filter((file) => file.endsWith('.sql'))
    .sort();

  const client = new Client(buildClientConfig());
  await client.connect();

  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS public.schema_migrations (
        version TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    const appliedRes = await client.query(
      'SELECT version FROM public.schema_migrations ORDER BY version ASC',
    );
    const applied = new Set(appliedRes.rows.map((r) => r.version));

    let executedCount = 0;
    for (const file of files) {
      if (applied.has(file)) {
        console.log(`[SKIP] Migrasi sudah diterapkan: ${file}`);
        continue;
      }

      const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
      console.log(`[RUN ] Menerapkan migrasi: ${file}`);

      await client.query('BEGIN');
      try {
        await client.query(sql);
        await client.query(
          'INSERT INTO public.schema_migrations (version) VALUES ($1)',
          [file],
        );
        await client.query('COMMIT');
        executedCount += 1;
        console.log(`[OK  ] Berhasil menerapkan migrasi: ${file}`);
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      }
    }

    console.log(
      `Migrasi selesai. Total file baru dijalankan: ${executedCount} (total tercatat: ${applied.size + executedCount}).`,
    );
  } finally {
    await client.end();
  }
}

runMigrations().catch((err) => {
  console.error('Migrasi database gagal:', err.message);
  process.exit(1);
});
