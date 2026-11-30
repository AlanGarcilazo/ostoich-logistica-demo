import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SQLiteStore } from '../local/sqlite-store.mjs';
import { serveTestApp } from './http-fixture.mjs';
import { Operations, localDate } from '../core/operations.ts';
import { initialize } from '../core/seed.ts';
import { cities, referenceRoute } from '../core/routes.ts';
import { routing } from '../core/google.ts';

async function fixture(t, file = ':memory:') {
  const db = new SQLiteStore(file);
  t.after(() => db.close());
  await initialize(db, false);
  const ops = new Operations(db, routing(), 'reference');
  const client = await ops.client({ name: 'Cliente de prueba' });
  const estimate = await ops.estimate({ origin: 'bue', destination: 'ros', service: 'standard' });
  const draft = { estimateId: estimate.id, clientId: client.id };
  return { db, ops, client, estimate, draft };
}
const fails = (status) => (err) => err.status === status;

test('Todos los corredores tienen distancia, duración y extremos coherentes', () => {
  for (const a of cities)
    for (const b of cities.filter((item) => item !== a)) {
      const route = referenceRoute(a, b);
      assert.deepEqual(route.path[0], a.position);
      assert.deepEqual(route.path.at(-1), b.position);
      assert.equal(route.km, referenceRoute(b, a).km);
      assert.ok(route.km > 0 && route.minutes > 0);
    }
});
test('La tarifa y el cliente quedan fijados al emitir la cotización', async (t) => {
  const { ops, client, estimate, draft } = await fixture(t);
  assert.equal(estimate.total, 32000 + 300 * 560);
  await ops.updateTariff('standard', { base: 40000, perKm: 800 });
  const q = await ops.createQuote({ ...draft, total: 1 });
  await ops.client({ name: 'Cliente renombrado' }, client.id);
  const [historic] = (await ops.dashboard()).quotes;
  assert.equal(historic.estimate.total, 200000);
  assert.equal(historic.clientName, 'Cliente de prueba');
  assert.equal(q.number, historic.number);
  assert.equal(
    (await ops.estimate({ origin: 'bue', destination: 'ros', service: 'standard' })).total,
    280000,
  );
});
test('Dos envíos simultáneos del mismo cálculo generan una sola cotización', async (t) => {
  const { ops, draft } = await fixture(t);
  const [a, b] = await Promise.all([ops.createQuote(draft), ops.createQuote(draft)]);
  assert.equal(a.number, b.number);
  assert.equal((await ops.dashboard()).quotes.length, 1);
  await assert.rejects(() => ops.createQuote({ ...draft, notes: 'Cambio posterior' }), fails(409));
});
test('Una decisión comercial terminal se aplica una sola vez', async (t) => {
  const { ops, draft } = await fixture(t);
  const q = await ops.createQuote(draft);
  const outcomes = await Promise.allSettled([
    ops.changeStatus(q.number, { status: 'accepted' }),
    ops.changeStatus(q.number, { status: 'declined' }),
  ]);
  assert.equal(outcomes.filter((r) => r.status === 'fulfilled').length, 1);
  assert.equal(outcomes.find((r) => r.status === 'rejected').reason.status, 409);
});
test('Cobrar exige una cotización aceptada y evita dos ingresos por el mismo viaje', async (t) => {
  const { ops, draft, estimate } = await fixture(t);
  const q = await ops.createQuote(draft);
  const body = {
    id: randomUUID(),
    kind: 'income',
    date: '2026-11-30',
    quoteNumber: q.number,
    amount: 1,
  };
  await assert.rejects(() => ops.movement(body), fails(400));
  await ops.changeStatus(q.number, { status: 'accepted' });
  const m = await ops.movement(body);
  assert.equal(m.amount, estimate.total);
  assert.equal((await ops.movement(body)).id, m.id);
  await assert.rejects(() => ops.movement({ ...body, id: randomUUID() }), fails(409));
  assert.equal((await ops.dashboard()).movements.length, 1);
});
test('Caja valida importes y fechas y hace idempotente un reintento', async (t) => {
  const { ops } = await fixture(t);
  const valid = {
    id: randomUUID(),
    date: '2026-11-20',
    amount: 3000,
    kind: 'expense',
    concept: 'Peaje',
  };
  await assert.rejects(() => ops.movement({ ...valid, amount: 0 }), fails(400));
  await assert.rejects(() => ops.movement({ ...valid, date: '2026-02-31' }), fails(400));
  await ops.movement(valid);
  await assert.rejects(() => ops.movement({ ...valid, amount: 5000 }), fails(409));
  assert.equal((await ops.dashboard()).movements.length, 1);
});
test('Rutas, clientes y cálculos vencidos producen errores recuperables', async (t) => {
  const { ops, db, client, estimate } = await fixture(t);
  await assert.rejects(
    () => ops.estimate({ origin: 'bue', destination: 'bue', service: 'standard' }),
    fails(400),
  );
  await assert.rejects(() => ops.client({ name: 'Cliente de prueba' }), fails(409));
  await assert.rejects(() => ops.client({ name: 'Otro', email: 'incompleto' }), fails(400));
  const old = {
    ...estimate,
    id: randomUUID(),
    createdAt: new Date(Date.now() - 31 * 60000).toISOString(),
  };
  await db.saveEstimate(old);
  await assert.rejects(() => ops.createQuote({ estimateId: old.id, clientId: client.id }), fails(409));
});
test('La base conserva los datos al cerrar, volver a abrir e inicializar', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'ostoich-db-'));
  const filename = join(folder, 'data.sqlite');
  let store = new SQLiteStore(filename);
  try {
    await initialize(store, true);
    const ids = (await store.quotes()).map((q) => q.number);
    store.close();
    store = new SQLiteStore(filename);
    await initialize(store, true);
    assert.equal((await store.clients()).length, 6);
    assert.equal(ids.length, 12);
    assert.deepEqual(
      (await store.quotes()).map((q) => q.number),
      ids,
    );
  } finally {
    store.close();
    await rm(folder, { recursive: true, force: true });
  }
});
test('El día operativo sigue la zona horaria argentina', () => {
  assert.equal(localDate(new Date('2026-12-01T01:10:00Z')), '2026-11-30');
});
test('La API responde desde HTTP y rechaza cuerpos inválidos y escrituras de otro origen', async (t) => {
  const { ops } = await fixture(t);
  const server = await serveTestApp(ops, process.cwd());
  t.after(server.close);
  assert.equal(JSON.parse((await server.send('/api/dashboard')).buffer).clients.length, 1);
  const invalid = await server.send('/api/clients', { method: 'POST', body: 'bad' });
  assert.equal(invalid.status, 400);
  const external = await server.send('/api/clients', {
    method: 'POST',
    headers: { Origin: 'https://example.com' },
    body: '{}',
  });
  assert.equal(external.status, 403);
});
