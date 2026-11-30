import { createHash, randomBytes } from 'node:crypto';
import type { PrismaClient } from '@prisma/client';
import { initialize } from '../../core/seed.ts';
import { DomainError } from '../../core/errors.ts';
import { PrismaStore } from './prisma-store.ts';

const cookieName = '__Host-ostoich-pg';
const lifetime = 7 * 24 * 60 * 60;
const digest = (token: string) => createHash('sha256').update(token).digest('hex');

export async function visitor(prisma: PrismaClient, request: Request, mayCreate: boolean) {
  const token = /(?:^|;\s*)__Host-ostoich-pg=([a-f0-9]{64})(?:;|$)/.exec(request.headers.get('cookie') ?? '')?.[1];
  if (token) {
    const id = digest(token);
    const workspace = await prisma.workspace.findUnique({ where: { id }, select: { expiresAt: true } });
    if (workspace?.expiresAt && workspace.expiresAt.getTime() > Date.now()) return { id };
  }
  if (!mayCreate) throw new DomainError(409, 'La sesión de prueba venció. Volvé a cargar el panel.');

  const next = randomBytes(32).toString('hex');
  const id = digest(next);
  const expiresAt = new Date(Date.now() + lifetime * 1000);
  await prisma.$transaction(async (tx) => {
    await tx.workspace.create({ data: { id, expiresAt } });
    await initialize(new PrismaStore(tx, id), true);
  }, { maxWait: 10000, timeout: 45000 });
  return { id, cookie: cookieName + '=' + next + '; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=' + lifetime };
}
