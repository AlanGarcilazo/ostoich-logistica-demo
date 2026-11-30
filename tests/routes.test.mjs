import test from 'node:test';
import assert from 'node:assert/strict';
import { routing } from '../core/google.ts';
import { cities } from '../core/routes.ts';

test('Google Routes acepta direcciones y convierte metros y segundos para el cotizador', async (t) => {
  let payload;
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    assert.equal(new URL(url).hostname, 'routes.googleapis.com');
    payload = JSON.parse(init.body);
    return Response.json({
      routes: [
        {
          distanceMeters: 12840,
          duration: '1120s',
          polyline: {
            geoJsonLinestring: {
              type: 'LineString',
              coordinates: [
                [-58.4, -34.6],
                [-58.5, -34.7],
              ],
            },
          },
        },
      ],
    });
  });
  const result = await routing('test-key')('Dirección de prueba, Buenos Aires', cities[0]);
  assert.deepEqual(payload.origin, { address: 'Dirección de prueba, Buenos Aires' });
  assert.equal(payload.destination.location.latLng.longitude, cities[0].position[0]);
  assert.equal(result.km, 12.8);
  assert.equal(result.minutes, 19);
  assert.deepEqual(result.origin.position, [-58.4, -34.6]);
  assert.equal(result.source, 'google');
});
test('Una caída del proveedor se informa para que el operador pueda reintentar', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response('', { status: 503 }));
  await assert.rejects(
    () => routing('test-key')(cities[0], cities[1]),
    (e) => e.status === 503,
  );
});
