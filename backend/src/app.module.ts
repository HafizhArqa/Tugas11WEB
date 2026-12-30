import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AiModule } from './ai/ai.module';
import { AppController } from './app.controller';
import { AuthModule } from './auth/auth.module';
import { getRequiredEnv, isProductionEnv } from './config/env.util';
import { Task } from './tasks/entities/task.entity';
import { TasksModule } from './tasks/tasks.module';
import { User } from './users/entities/user.entity';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
      ignoreEnvFile: process.env.VERCEL === '1',
    }),

    // Audit Konfigurasi & Database Production (Pekan 14):
    // - Mendukung DATABASE_URL terkelola (Neon PostgreSQL + SSL + connection pooling)
    // - Menghapus seluruh hard-coded fallback password/host
    // - Memaksa synchronize: false di production agar skema dikelola lewat migrasi eksplisit
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const prod = isProductionEnv(config);
        const databaseUrl = (config.get<string>('DATABASE_URL') || '').trim();
        const useSsl =
          config.get<string>('DB_SSL') === 'true' ||
          databaseUrl.includes('sslmode=require') ||
          prod;

        // Di production, TypeORM synchronize WAJIB false (skema hanya via migration:run)
        const allowSynchronize =
          !prod && config.get<string>('DB_SYNCHRONIZE', 'false') === 'true';

        const poolMax = Number(config.get<string>('DB_POOL_MAX') || '5');
        const baseConfig = {
          type: 'postgres' as const,
          entities: [User, Task],
          synchronize: allowSynchronize,
          ssl: useSsl ? { rejectUnauthorized: false } : false,
          extra: {
            max: Number.isFinite(poolMax) && poolMax > 0 ? poolMax : 5,
            connectionTimeoutMillis: 10000,
          },
        };

        if (databaseUrl) {
          return {
            ...baseConfig,
            url: databaseUrl,
          };
        }

        return {
          ...baseConfig,
          host: getRequiredEnv(config, 'DB_HOST'),
          port: Number(getRequiredEnv(config, 'DB_PORT')),
          username: getRequiredEnv(config, 'DB_USERNAME'),
          password: getRequiredEnv(config, 'DB_PASSWORD'),
          database: getRequiredEnv(config, 'DB_NAME'),
        };
      },
    }),

    // Rate Limiting menggunakan @nestjs/throttler
    ThrottlerModule.forRoot({
      throttlers: [
        {
          name: 'default',
          ttl: 60000,
          limit: 60,
        },
      ],
      errorMessage:
        'Terlalu banyak percobaan request. Silakan coba lagi setelah 1 menit.',
    }),

    UsersModule,
    AuthModule,
    TasksModule,
    AiModule,
  ],
  controllers: [AppController],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
