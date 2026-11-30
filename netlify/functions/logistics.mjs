import { getStore } from '@netlify/blobs';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { handleVisitor } from '../../deploy/visitor-api.mjs';
import { loadPostgresApi } from '../postgres.mjs';

const schema = readFileSync(resolve('local/schema.sql'), 'utf8');

export default async function logistics(request) {
  if (process.env.DATABASE_URL) return (await loadPostgresApi()).handleRequest(request);
  const bucket = getStore({ name: 'ostoich-visitors-v1', consistency: 'strong' });
  return handleVisitor(request, bucket, schema, process.env.GOOGLE_ROUTES_API_KEY);
}
