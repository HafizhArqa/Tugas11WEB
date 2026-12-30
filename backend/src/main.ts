import { NestFactory } from '@nestjs/core';
import { configureApp } from './app.factory';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const allowedOrigins = configureApp(app);

  const port = Number(process.env.PORT) || 3001;
  const host = process.env.HOST || '0.0.0.0';

  await app.listen(port, host);
  console.log(
    `TaskVault API berjalan di http://${host}:${port}/api (CORS origins: ${allowedOrigins.join(', ')})`,
  );
}

bootstrap();
