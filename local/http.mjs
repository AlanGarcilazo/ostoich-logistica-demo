import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { resolve, sep, extname } from 'node:path';
import { DomainError } from '../core/errors.ts';
import { matchOperation, parseForm } from './endpoints.mjs';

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
  return parseForm(Buffer.concat(chunks).toString());
}
export function buildServer(ops, staticRoot) {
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
        if (req.method === 'GET' && path === '/api/health')
          return json(200, { app: 'ostoich', status: 'ok', database: 'sqlite' });
        const run = matchOperation(req.method, path.slice('/api/'.length));
        return json(req.method === 'POST' ? 201 : 200, await run(ops, req.method === 'GET' ? {} : await body(req)));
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
