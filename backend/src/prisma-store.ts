import { Prisma } from '@prisma/client';
import type { Estimate as DbEstimate, Quote as DbQuote } from '@prisma/client';
import type {
  Client,
  Estimate,
  FreightRoute,
  Movement,
  Quote,
  QuoteStatus,
  Repository,
  Tariff,
} from '../../core/types.ts';
import { conflict } from '../../core/errors.ts';

function unpack(item: DbEstimate): Estimate {
  return {
    id: item.id,
    createdAt: item.createdAt.toISOString(),
    route: item.route as unknown as FreightRoute,
    tariff: { code: item.serviceCode, name: item.serviceName, base: item.base, perKm: item.perKm },
    distanceCharge: item.distanceCharge,
    total: item.total,
  };
}
function toQuote(item: DbQuote & { estimate: DbEstimate }): Quote {
  return {
    number: item.number,
    clientId: item.clientId,
    clientName: item.clientName,
    status: item.status as QuoteStatus,
    createdAt: item.createdAt.toISOString(),
    notes: item.notes,
    estimate: unpack(item.estimate),
  };
}
function unique(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}
export class PrismaStore implements Repository {
  private readonly db: Prisma.TransactionClient;
  constructor(db: Prisma.TransactionClient) {
    this.db = db;
  }

  async clients() {
    const rows = await this.db.client.findMany({ orderBy: { name: 'asc' } });
    return rows.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() }));
  }
  async saveClient(client: Client) {
    try {
      await this.db.client.upsert({ where: { id: client.id }, create: client, update: client });
    } catch (err) {
      if (unique(err)) conflict('Ya existe un cliente con ese nombre.');
      throw err;
    }
  }
  tariffs() {
    return this.db.tariff.findMany({ orderBy: { base: 'asc' } });
  }
  async saveTariff(tariff: Tariff) {
    await this.db.tariff.upsert({ where: { code: tariff.code }, create: tariff, update: tariff });
  }
  async saveEstimate(e: Estimate) {
    await this.db.estimate.create({
      data: {
        id: e.id,
        createdAt: e.createdAt,
        route: e.route as unknown as Prisma.InputJsonValue,
        serviceCode: e.tariff.code,
        serviceName: e.tariff.name,
        base: e.tariff.base,
        perKm: e.tariff.perKm,
        distanceCharge: e.distanceCharge,
        total: e.total,
      },
    });
  }
  async estimate(id: string) {
    const row = await this.db.estimate.findUnique({ where: { id } });
    return row ? unpack(row) : null;
  }
  async quotes() {
    return (
      await this.db.quote.findMany({ include: { estimate: true }, orderBy: { number: 'desc' } })
    ).map(toQuote);
  }
  async quote(number: number) {
    const row = await this.db.quote.findUnique({ where: { number }, include: { estimate: true } });
    return row ? toQuote(row) : null;
  }
  async quoteForEstimate(id: string) {
    const row = await this.db.quote.findUnique({
      where: { estimateId: id },
      include: { estimate: true },
    });
    return row ? toQuote(row) : null;
  }
  async insertQuote(data: Omit<Quote, 'number'>) {
    const { estimate, ...fields } = data;
    try {
      return toQuote(
        await this.db.quote.create({
          data: { ...fields, estimateId: estimate.id },
          include: { estimate: true },
        }),
      );
    } catch (err) {
      if (unique(err)) {
        const existing = await this.quoteForEstimate(estimate.id);
        if (existing) return existing;
      }
      throw err;
    }
  }
  async transition(number: number, status: QuoteStatus) {
    return (
      (await this.db.quote.updateMany({ where: { number, status: 'pending' }, data: { status } }))
        .count === 1
    );
  }
  async movements(): Promise<Movement[]> {
    const rows = await this.db.movement.findMany({ orderBy: [{ date: 'desc' }, { createdAt: 'desc' }] });
    return rows.map((row) => ({
      ...row,
      kind: row.kind as Movement['kind'],
      createdAt: row.createdAt.toISOString(),
    }));
  }
  async insertMovement(entry: Movement): Promise<Movement> {
    try {
      await this.db.movement.create({ data: entry });
      return entry;
    } catch (err) {
      if (unique(err)) {
        const row = await this.db.movement.findUnique({ where: { id: entry.id } });
        if (row)
          return { ...row, kind: row.kind as Movement['kind'], createdAt: row.createdAt.toISOString() };
        conflict('Ya se registró el cobro de esta cotización.');
      }
      throw err;
    }
  }
}
