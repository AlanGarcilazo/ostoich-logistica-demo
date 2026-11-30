import { request } from 'node:http';
import { randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildServer } from '../local/http.mjs';

// Exercise the real HTTP handlers on a private local socket, including on hosts
// where TCP ports are reserved by other applications.
export async function serveTestApp(operations, staticRoot) {
  const name = 'ostoich-' + randomUUID();
  const socketPath =
    process.platform === 'win32' ? '\\\\.\\pipe\\LOCAL\\' + name : join(tmpdir(), name + '.sock');
  const server = buildServer(operations, staticRoot);
  await new Promise((ok, fail) => {
    server.once('error', fail);
    server.listen(socketPath, ok);
  });
  return {
    async send(path, { method = 'GET', headers = {}, body } = {}) {
      return new Promise((ok, fail) => {
        const req = request(
          { socketPath, path, method, headers: { host: 'ostoich.test', ...headers } },
          (res) => {
            const chunks = [];
            res.on('data', (chunk) => chunks.push(chunk));
            res.on('end', () =>
              ok({ status: res.statusCode, headers: res.headers, buffer: Buffer.concat(chunks) }),
            );
          },
        );
        req.on('error', fail);
        req.end(body);
      });
    },
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}
