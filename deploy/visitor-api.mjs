import { createHash, randomBytes } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DomainError } from '../core/errors.ts';
import { routing } from '../core/google.ts';
import { Operations } from '../core/operations.ts';
import { initialize } from '../core/seed.ts';
import { matchOperation, parseForm } from '../local/endpoints.mjs';
import { SQLiteStore } from '../local/sqlite-store.mjs';

const cookieName = '__Host-ostoich';
const week = 7 * 24 * 60 * 60;
const staleSession = () => new DomainError(409, 'La sesión de prueba venció. Volvé a cargar el panel.');

function keyFor(token) {
  return token.slice(0, 10) + '/' + createHash('sha256').update(token).digest('hex');
}

function sessionCookie(request) {
  const match = /(?:^|;\s*)__Host-ostoich=(\d{4}-\d{2}-\d{2}\.[\da-f]{64})(?:;|$)/.exec(request.headers.get('cookie') || '');
  return match?.[1];
}

function reply(value, status, token) {
  const headers = { 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff', vary: 'Cookie' };
  if (token) headers['set-cookie'] = cookieName + '=' + token + '; Path=/; Max-Age=' + week + '; HttpOnly; Secure; SameSite=Lax';
  return Response.json(value, { status, headers });
}

// Each invocation uses its own SQLite file. Closing the only connection checkpoints
// the WAL before persisting the file. Competing requests must match the version they read.
async function runOperation(saved, schema, run, input, key) {
  const dir = await mkdtemp(join(tmpdir(), 'ostoich-'));
  const file = join(dir, 'demo.sqlite');
  try {
    if (saved) await writeFile(file, new Uint8Array(saved.data));
    const db = new SQLiteStore(file, schema);
    let data;
    try {
      if (!saved) await initialize(db, true);
      data = await run(new Operations(db, routing(key), key ? 'google' : 'reference'), input);
    } finally {
      db.close();
    }
    return { data, bytes: await readFile(file) };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

export async function handleVisitor(request, bucket, schema, routesKey) {
  try {
    const url = new URL(request.url);
    const path = url.pathname.replace(/^\/(?:api|\.netlify\/functions\/logistics)\//, '');
    const write = request.method !== 'GET';
    const origin = request.headers.get('origin');
    if (write && origin && origin !== url.origin) throw new DomainError(403, 'Origen no permitido.');
    if (!write && path === 'health')
      return reply({ app: 'ostoich', status: 'ok', database: 'sqlite', persistence: 'netlify-blobs' }, 200);
    const run = matchOperation(request.method, path);
    const input = write ? parseForm(await request.text()) : {};
    const cookie = sessionCookie(request);
    if (write && !cookie) throw staleSession();
    let key = cookie && keyFor(cookie);
    let token;
    for (let attempt = 0; attempt < 4; attempt++) {
      let saved = key && (await bucket.getWithMetadata(key, { type: 'arrayBuffer', consistency: 'strong' }));
      if (!saved || Number(saved.metadata?.expiresAt) <= Date.now()) {
        if (write) throw staleSession();
        saved = null;
        token = new Date().toISOString().slice(0, 10) + '.' + randomBytes(32).toString('hex');
        key = keyFor(token);
      }
      const { data, bytes } = await runOperation(saved, schema, run, input, routesKey);
      if (!write && saved) return reply(data, 200);
      if (bytes.length > 1024 * 1024)
        throw new DomainError(409, 'Este espacio de prueba alcanzó su capacidad.');
      const expiresAt = saved?.metadata.expiresAt ?? Date.now() + week * 1000;
      const condition = saved ? { onlyIfMatch: saved.etag } : { onlyIfNew: true };
      const { modified } = await bucket.set(key, bytes, { ...condition, metadata: { expiresAt } });
      if (modified) return reply(data, request.method === 'POST' ? 201 : 200, token);
    }
    throw new DomainError(409, 'El espacio de prueba cambió. Volvé a intentar la operación.');
  } catch (error) {
    if (error instanceof DomainError) return reply({ message: error.message }, error.status);
    console.error('Ostoich: error al acceder al espacio de prueba.', error.name);
    return reply({ message: 'No se pudo abrir el espacio de prueba. Volvé a intentar.' }, 503);
  }
}
