import { NestFactory } from '@nestjs/core';
import type { IncomingMessage, ServerResponse } from 'http';
import { configureApp } from './app.factory';
import { AppModule } from './app.module';

type RequestHandler = (req: IncomingMessage, res: ServerResponse) => void;

let cachedHandlerPromise: Promise<RequestHandler> | null = null;

async function bootstrapServerless(): Promise<RequestHandler> {
  const app = await NestFactory.create(AppModule, {
    logger: ['error', 'warn', 'log'],
  });
  configureApp(app);
  await app.init();
  return app.getHttpAdapter().getInstance() as RequestHandler;
}

export async function handler(
  req: IncomingMessage,
  res: ServerResponse,
): Promise<void> {
  if (!cachedHandlerPromise) {
    cachedHandlerPromise = bootstrapServerless().catch((err) => {
      // Reset cache agar request berikutnya dapat mencoba ulang inisialisasi
      cachedHandlerPromise = null;
      throw err;
    });
  }

  const expressApp = await cachedHandlerPromise;
  expressApp(req, res);
}

export default handler;
