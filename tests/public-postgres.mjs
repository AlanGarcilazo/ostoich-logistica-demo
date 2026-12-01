// Piped into Node inside the API container, using the same entry point as Netlify.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { handleRequest } from './dist/backend/src/serverless.js';

function call(path, { method = 'GET', cookie, input } = {}) {
  const headers = { 'content-type': 'application/json' };
  if (cookie) headers.cookie = cookie;
  return handleRequest(new Request('https://demo.example/api/' + path, {
    method, headers, body: input === undefined ? undefined : JSON.stringify(input),
  }));
}
async function value(response, status = 200) {
  const data = await response.json();
  assert.equal(response.status, status, JSON.stringify(data));
  return data;
}
const health = await value(await call('health'));
assert.equal(health.api, 'nestjs');
assert.equal(health.database, 'postgresql');
const first = await call('dashboard');
const cookie = first.headers.get('set-cookie')?.split(';')[0];
assert.ok(cookie);
assert.equal((await value(first)).quotes.length, 12);
const second = await call('dashboard');
const other = second.headers.get('set-cookie')?.split(';')[0];
assert.ok(other && other !== cookie);
assert.equal((await value(second)).clients.length, 6);
const name = 'Prueba en Netlify';
const invalid = await handleRequest(new Request('https://demo.example/api/clients', {
  method: 'POST', headers: { cookie, 'content-type': 'application/json' }, body: '{',
}));
assert.equal(invalid.status, 400);
const client = await value(await call('clients', { method: 'POST', cookie, input: { name } }), 201);
await value(await call('clients', { method: 'POST', cookie: other, input: { name } }), 201);
assert.equal((await call('clients/' + client.id, { method: 'PUT', cookie: other, input: { name } })).status, 404);
const estimate = await value(await call('estimates', { method: 'POST', cookie, input: {
  origin: 'bue', destination: 'ros', service: 'standard',
} }), 201);
assert.equal(estimate.total, 200000);
const quote = await value(await call('quotes', { method: 'POST', cookie, input: { clientId: client.id, estimateId: estimate.id } }), 201);
assert.equal((await call('quotes/' + quote.number + '/status', { method: 'PATCH', cookie: other, input: { status: 'accepted' } })).status, 404);
await value(await call('quotes/' + quote.number + '/status', { method: 'PATCH', cookie, input: { status: 'accepted' } }));
const id = randomUUID();
await value(await call('movements', { method: 'POST', cookie, input: { id, kind: 'income', date: '2026-11-30', quoteNumber: quote.number } }), 201);
// The same client-generated operation ID is independent in another workspace.
await value(await call('movements', { method: 'POST', cookie: other, input: { id, kind: 'expense', date: '2026-11-30', concept: 'Peaje', amount: 1000 } }), 201);
const mine = await value(await call('dashboard', { cookie }));
const theirs = await value(await call('dashboard', { cookie: other }));
assert.ok(mine.movements.some((row) => row.id === id && row.amount === 200000));
assert.ok(theirs.movements.some((row) => row.id === id && row.amount === 1000));
assert.ok(!theirs.quotes.some((row) => row.number === quote.number));
assert.equal((await call('clients', { method: 'POST', input: { name } })).status, 409);
console.log('Netlify + NestJS + PostgreSQL: dos sesiones, cotización, cobro y aislamiento verificados.');
