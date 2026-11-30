import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export function loadPostgresApi() {
  const root = resolve('netlify-runtime/backend');
  process.env.PRISMA_QUERY_ENGINE_LIBRARY = resolve(root, 'node_modules/.prisma/client/libquery_engine-rhel-openssl-3.0.x.so.node');
  return import(pathToFileURL(resolve(root, 'dist/backend/src/serverless.js')).href);
}
