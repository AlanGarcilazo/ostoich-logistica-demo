import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { resolve, sep, extname } from 'node:path';
import { DomainError } from '../core/errors.ts';

const types = {
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.html': 'text/html',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
};
async function body(req) {
  let length = 0;
  const chunks = [];
  for await (const chunk of req) {
    length += chunk.length;
    if (length > 16384) throw new DomainError(413, 'El formulario es demasiado grande.');
    chunks.push(chunk);
  }
  try {
    const data = JSON.parse(Buffer.concat(chunks).toString());
    if (data && typeof data === 'object' && !Array.isArray(data)) return data;
  } catch {
    /* Use the same feedback for an incomplete body and invalid JSON. */
  }
  throw new DomainError(400, 'El formulario no tiene un formato válido.');
}
export function buildServer(ops, staticRoot) {
  const routes = [
    ['GET', /^\/api\/health$/, () => ({ app: 'ostoich', status: 'ok', database: 'sqlite' })],
    ['GET', /^\/api\/dashboard$/, () => ops.dashboard()],
    ['POST', /^\/api\/clients$/, (data) => ops.client(data)],
    ['PUT', /^\/api\/clients\/([\w-]+)$/, (data, id) => ops.client(data, id)],
    ['PUT', /^\/api\/tariffs\/([\w-]+)$/, (data, code) => ops.updateTariff(code, data)],
    ['POST', /^\/api\/estimates$/, (data) => ops.estimate(data)],
    ['POST', /^\/api\/quotes$/, (data) => ops.createQuote(data)],
    [
      'PATCH',
      /^\/api\/quotes\/(\d+)\/status$/,
      (data, number) => ops.changeStatus(Number(number), data),
    ],
    ['POST', /^\/api\/movements$/, (data) => ops.movement(data)],
  ];
  return createServer(async (req, res) => {
    const json = (status, value) => {
      res.writeHead(status, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      });
      res.end(JSON.stringify(value));
    };
    try {
      const path = new URL(req.url, 'http://localhost').pathname;
      if (path.startsWith('/api/')) {
        if (
          !['GET', 'HEAD'].includes(req.method) &&
          req.headers.origin &&
          new URL(req.headers.origin).host !== req.headers.host
        ) {
          throw new DomainError(403, 'Origen no permitido.');
        }
        for (const [method, pattern, run] of routes) {
          const match = pattern.exec(path);
          if (req.method === method && match)
            return json(
              method === 'POST' ? 201 : 200,
              await run(method === 'GET' ? {} : await body(req), match[1]),
            );
        }
        throw new DomainError(404, 'La operación no existe.');
      }
      if (!['GET', 'HEAD'].includes(req.method)) throw new DomainError(405, 'Método no permitido.');
      const file = resolve(staticRoot, '.' + decodeURIComponent(path === '/' ? '/index.html' : path));
      if (!file.startsWith(resolve(staticRoot) + sep))
        throw new DomainError(404, 'Archivo inexistente.');
      const info = await stat(file).catch(() => null);
      if (!info?.isFile())
        throw new DomainError(
          404,
          'El archivo no está disponible. Compilá el frontend si falta index.html.',
        );
      res.writeHead(200, {
        'Content-Type': types[extname(file)] ?? 'application/octet-stream',
        'X-Content-Type-Options': 'nosniff',
      });
      res.end(req.method === 'HEAD' ? undefined : await readFile(file));
    } catch (err) {
      if (!(err instanceof DomainError)) console.error(err);
      json(err instanceof DomainError ? err.status : 500, {
        message: err instanceof DomainError ? err.message : 'Ocurrió un error al procesar la operación.',
      });
    }
  });
}
