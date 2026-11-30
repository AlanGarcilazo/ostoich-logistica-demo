import { existsSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { SQLiteStore } from '../local/sqlite-store.mjs';
import { buildServer } from '../local/http.mjs';
import { initialize } from '../core/seed.ts';
import { Operations } from '../core/operations.ts';
import { routing } from '../core/google.ts';

const root = fileURLToPath(new URL('../', import.meta.url));
const staticRoot = resolve(root, 'frontend/dist');
if (!existsSync(resolve(staticRoot, 'index.html'))) {
  throw new Error('Primero compilá el frontend con npm --prefix frontend install y npm run build:web.');
}
const file = resolve(process.env.OSTOICH_DATA_FILE || resolve(root, '.local/ostoich.sqlite'));
mkdirSync(dirname(file), { recursive: true });
const store = new SQLiteStore(file);
store.db.exec('BEGIN IMMEDIATE');
try {
  await initialize(store, process.env.DEMO_SEED !== 'false');
  store.db.exec('COMMIT');
} catch (err) {
  store.db.exec('ROLLBACK');
  store.close();
  throw err;
}
const key = process.env.GOOGLE_ROUTES_API_KEY;
const server = buildServer(
  new Operations(store, routing(key), key ? 'google' : 'reference'),
  staticRoot,
);
const port = Number(process.env.PORT || 4317);
export const localUrl = await new Promise((ready, fail) => {
  server.once('error', fail);
  server.listen(port, '127.0.0.1', () => {
    server.removeListener('error', fail);
    ready('http://127.0.0.1:' + server.address().port);
  });
}).catch((err) => {
  store.close();
  throw err;
});
console.log('Sistema Ostoich disponible en ' + localUrl + '\nBase local: ' + file);
for (const signal of ['SIGINT', 'SIGTERM'])
  process.on(signal, () =>
    server.close(() => {
      store.close();
      process.exit(0);
    }),
  );
