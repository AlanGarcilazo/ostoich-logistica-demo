import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

const base = process.env.OSTOICH_TEST_URL;
if (!base) throw new Error('Indicá OSTOICH_TEST_URL para una instancia de prueba con PostgreSQL.');
async function request(path, method = 'GET', body) {
  const response = await fetch(new URL('/api/' + path, base), {
    method,
    headers: { 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json();
  assert.ok(response.ok, method + ' ' + path + ': ' + JSON.stringify(data));
  return data;
}
assert.equal((await request('health')).database, 'postgresql');
const customer = await request('clients', 'POST', { name: 'Verificación ' + randomUUID() });
const estimate = await request('estimates', 'POST', {
  origin: 'bue',
  destination: 'ros',
  service: 'standard',
});
const payload = { clientId: customer.id, estimateId: estimate.id };
const [quote, duplicate] = await Promise.all([
  request('quotes', 'POST', payload),
  request('quotes', 'POST', payload),
]);
assert.equal(quote.number, duplicate.number);
await request('quotes/' + quote.number + '/status', 'PATCH', { status: 'accepted' });
const entry = await request('movements', 'POST', {
  id: randomUUID(),
  quoteNumber: quote.number,
  kind: 'income',
  date: new Date().toISOString().slice(0, 10),
});
assert.equal(entry.amount, estimate.total);
assert.ok((await request('dashboard')).quotes.some((q) => q.number === quote.number));
console.log('PostgreSQL: cliente, cálculo, cotización concurrente, aceptación y cobro verificados.');
