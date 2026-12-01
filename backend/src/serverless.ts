import { AsyncLocalStorage } from 'node:async_hooks';
import { Scope } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import serverless from 'serverless-http';
import { DomainError } from '../../core/errors.ts';
import { routing } from '../../core/google.ts';
import { Operations } from '../../core/operations.ts';
import { createApi } from './app.ts';
import { PrismaStore } from './prisma-store.ts';
import { visitor } from './visitors.ts';

const prisma = new PrismaClient();
const current = new AsyncLocalStorage<Operations>();
const mapsKey = process.env.GOOGLE_ROUTES_API_KEY;
async function start() {
  const app = await createApi(
    { provide: Operations, scope: Scope.REQUEST, useFactory: () => current.getStore() },
    { bodyParser: false },
  );
  await app.init();
  return serverless(app.getHttpAdapter().getInstance(), {
    // The Lambda adapter supplies a completed request with a Buffer instead of
    // an open HTTP stream. Decode it before Nest reads the @Body parameter.
    request(incoming: { method: string; body: unknown }) {
      if (incoming.method === 'GET') return;
      try {
        if (Buffer.isBuffer(incoming.body)) {
          incoming.body = JSON.parse(incoming.body.toString('utf8'));
          return;
        }
      } catch {
        // An empty or malformed form gets the same validation message.
      }
      throw new DomainError(400, 'El formulario no tiene un formato válido.');
    },
  });
}
let ready: ReturnType<typeof start> | undefined;

interface GatewayResponse {
  statusCode: number;
  body: string;
  headers?: Record<string, string>;
}

export async function handleRequest(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname.replace(/^\/\.netlify\/functions\/logistics(?=\/)/, '/api');
  const read = request.method === 'GET';
  const headers = { 'cache-control': 'private, no-store', vary: 'Cookie', 'x-content-type-options': 'nosniff' };
  try {
    const origin = request.headers.get('origin');
    if (!read && origin && origin !== url.origin) throw new DomainError(403, 'Origen no permitido.');
    if (read && path === '/api/health') {
      await prisma.$queryRaw`SELECT 1`;
      return Response.json({ app: 'ostoich', status: 'ok', database: 'postgresql', api: 'nestjs' }, { headers });
    }
    const body = read ? undefined : await request.text();
    if (body && Buffer.byteLength(body) > 16384) throw new DomainError(413, 'El formulario es demasiado grande.');
    const workspace = await visitor(prisma, request, read && path === '/api/dashboard');
    const operations = new Operations(new PrismaStore(prisma, workspace.id), routing(mapsKey), mapsKey ? 'google' : 'reference');
    const handler = await (ready ??= start().catch((error) => { ready = undefined; throw error; }));
    const event = {
      version: '2.0', rawPath: path, rawQueryString: url.search.slice(1), body, isBase64Encoded: false,
      headers: {
        'content-type': request.headers.get('content-type') || 'application/json',
        ...(body === undefined ? {} : { 'content-length': String(Buffer.byteLength(body)) }),
        host: url.host,
      },
      requestContext: { http: { method: request.method, path, protocol: 'HTTP/1.1', sourceIp: '127.0.0.1' } },
    };
    const reply = await current.run(operations, () => handler(event, {})) as GatewayResponse;
    const out = new Headers({ ...reply.headers, ...headers });
    if (workspace.cookie) out.set('set-cookie', workspace.cookie);
    return new Response(reply.body, { status: reply.statusCode, headers: out });
  } catch (error) {
    if (error instanceof DomainError) return Response.json({ message: error.message }, { status: error.status, headers });
    console.error('Ostoich: error de servicio', error instanceof Error ? error.name : 'unknown');
    return Response.json({ message: 'No se pudo abrir el espacio de prueba. Volvé a intentar.' }, { status: 503, headers });
  }
}

export async function removeExpiredVisits() {
  return prisma.workspace.deleteMany({ where: { expiresAt: { lt: new Date() } } });
}
