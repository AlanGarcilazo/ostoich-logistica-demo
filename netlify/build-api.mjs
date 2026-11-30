import { execFileSync } from 'node:child_process';
import { copyFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { nodeFileTrace } from '@vercel/nft';

if (!process.env.DATABASE_URL) {
  if (process.env.CONTEXT === 'production') throw new Error('Falta DATABASE_URL para la base de producción.');
  console.log('Vista previa con datos de prueba independientes.');
} else {
  const npm = (args) => execFileSync('npm', ['--prefix', 'backend', ...args], { stdio: 'inherit' });
  npm(['install', '--include=dev', '--no-audit', '--no-fund']);
  npm(['run', 'build']);
  const entry = 'backend/dist/backend/src/serverless.js';
  const { fileList } = await nodeFileTrace([entry], { base: '.', processCwd: '.', mixedModules: true });
  const engine = 'backend/node_modules/.prisma/client/libquery_engine-rhel-openssl-3.0.x.so.node';
  const files = new Set([...fileList, entry, engine, 'backend/node_modules/.prisma/client/schema.prisma', 'backend/package.json']);
  for (const file of files) {
    if (!(file.startsWith('backend/dist/') || file.startsWith('backend/node_modules/') || file === 'backend/package.json')) continue;
    if (file.endsWith('.so.node') && file !== engine) continue;
    const target = resolve('netlify-runtime', file);
    await mkdir(dirname(target), { recursive: true });
    await copyFile(file, target);
  }
  if (process.env.CONTEXT === 'production') npm(['run', 'migrate']);
  console.log('API NestJS y cliente Prisma preparados para Netlify.');
}
