import { PrismaClient } from '@prisma/client';
import { Operations } from '../../core/operations.ts';
import { initialize } from '../../core/seed.ts';
import { routing } from '../../core/google.ts';
import { PrismaStore } from './prisma-store.ts';
import { createApi } from './app.ts';

const prisma = new PrismaClient();
const store = new PrismaStore(prisma);
const key = process.env.GOOGLE_ROUTES_API_KEY;

async function main() {
  await prisma.$transaction(
    async (tx) => {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(12985417)::text AS locked`;
      await initialize(new PrismaStore(tx), process.env.DEMO_SEED === 'true');
    },
    { timeout: 30000 },
  );
  const app = await createApi({
    provide: Operations,
    useValue: new Operations(store, routing(key), key ? 'google' : 'reference'),
  });
  app.enableCors({ origin: process.env.WEB_ORIGIN ?? 'http://localhost:5173' });
  app.enableShutdownHooks();
  await app.listen(Number(process.env.PORT ?? 4318), process.env.HOST ?? '127.0.0.1');
}
main().catch(async (err) => {
  console.error(err);
  await prisma.$disconnect();
  process.exitCode = 1;
});
