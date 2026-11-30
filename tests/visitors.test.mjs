import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setImmediate } from 'node:timers/promises';
import test from 'node:test';
import { handleVisitor } from '../deploy/visitor-api.mjs';

const schema = readFileSync(new URL('../local/schema.sql', import.meta.url), 'utf8');

function demo() {
  const snapshots = new Map();
  const bucket = {
    async getWithMetadata(key) {
      return snapshots.get(key) ?? null;
    },
    async set(key, bytes, condition) {
      await setImmediate();
      const saved = snapshots.get(key);
      if (condition.onlyIfNew ? saved : saved?.etag !== condition.onlyIfMatch)
        return { modified: false };
      snapshots.set(key, {
        data: Uint8Array.from(bytes).buffer,
        metadata: condition.metadata,
        etag: String(Number(saved?.etag ?? 0) + 1),
      });
      return { modified: true };
    },
  };
  return async (path = 'dashboard', { cookie, method = 'GET', body, origin } = {}) => {
    const headers = {};
    if (cookie) headers.cookie = cookie;
    if (origin) headers.origin = origin;
    return handleVisitor(new Request('https://demo.example/api/' + path, {
      method, headers, body: body && JSON.stringify(body),
    }), bucket, schema);
  };
}

test('Cada visita recupera solo sus datos después de cerrar la conexión SQLite', async () => {
  const request = demo();
  const first = await request();
  assert.equal((await first.json()).clients.length, 6);
  const setCookie = first.headers.get('set-cookie');
  assert.match(setCookie, /HttpOnly; Secure; SameSite=Lax/);
  const cookie = setCookie.split(';')[0];
  const second = await request();
  const otherCookie = second.headers.get('set-cookie').split(';')[0];
  assert.notEqual(cookie, otherCookie);
  const send = (name) => request('clients', { method: 'POST', cookie, body: { name } });
  const results = await Promise.all([send('Prueba Norte'), send('Prueba Sur')]);
  assert.deepEqual(results.map((result) => result.status), [201, 201]);
  const clients = (await (await request('dashboard', { cookie })).json()).clients;
  assert.ok(clients.some((client) => client.name === 'Prueba Norte'));
  assert.ok(clients.some((client) => client.name === 'Prueba Sur'));
  assert.equal((await (await request('dashboard', { cookie: otherCookie })).json()).clients.length, 6);
  const oneId = clients.find((client) => client.name === 'Prueba Norte').id;
  assert.equal((await request('clients/' + oneId, { cookie: otherCookie, method: 'PUT', body: { name: 'Otro' } })).status, 404);
});

test('Una escritura necesita una sesión válida y el mismo origen', async () => {
  const request = demo();
  const options = { method: 'POST', body: { name: 'Ejemplo' } };
  assert.equal((await request('clients', options)).status, 409);
  const cookie = (await request()).headers.get('set-cookie').split(';')[0];
  assert.equal((await request('clients', { ...options, cookie, origin: 'https://otro.example' })).status, 403);
  assert.equal((await request('clients', { ...options, cookie, body: [] })).status, 400);
});
