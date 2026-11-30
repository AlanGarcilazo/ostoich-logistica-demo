import 'reflect-metadata';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { PrismaClient } from '@prisma/client';
import { DomainError } from '../../core/errors.ts';
import { Operations } from '../../core/operations.ts';
import { initialize } from '../../core/seed.ts';
import { routing } from '../../core/google.ts';
import { PrismaStore } from './prisma-store.ts';
import { LogisticsController } from './logistics.controller.ts';
import { ApiErrors } from './api-errors.filter.ts';

const prisma = new PrismaClient();
const store = new PrismaStore(prisma);
const key = process.env.GOOGLE_ROUTES_API_KEY;
@Module({
  controllers: [LogisticsController],
  providers: [
    { provide: Operations, useValue: new Operations(store, routing(key), key ? 'google' : 'reference') },
  ],
})
class AppModule {}

async function main() {
  await prisma.$transaction(
    async (tx) => {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(12985417)::text AS locked`;
      await initialize(new PrismaStore(tx), process.env.DEMO_SEED === 'true');
    },
    { timeout: 30000 },
  );
  const app = await NestFactory.create(AppModule);
  app.useGlobalPipes({
    transform(value, metadata) {
      if (metadata.type === 'body' && (!value || typeof value !== 'object' || Array.isArray(value))) {
        throw new DomainError(400, 'El formulario no tiene un formato válido.');
      }
      return value;
    },
  });
  app.useGlobalFilters(new ApiErrors());
  app.enableCors({ origin: process.env.WEB_ORIGIN ?? 'http://localhost:5173' });
  app.enableShutdownHooks();
  await app.listen(Number(process.env.PORT ?? 4318), process.env.HOST ?? '127.0.0.1');
}
main().catch(async (err) => {
  console.error(err);
  await prisma.$disconnect();
  process.exitCode = 1;
});
