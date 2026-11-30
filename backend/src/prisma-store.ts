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
  constructor(private readonly db: Prisma.TransactionClient, private readonly workspaceId = 'local') {}

  async clients() {
    const rows = await this.db.client.findMany({
      where: { workspaceId: this.workspaceId }, omit: { workspaceId: true }, orderBy: { name: 'asc' },
    });
    return rows.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() }));
  }
  async saveClient(client: Client) {
    try {
      await this.db.client.upsert({
        where: { workspaceId_id: { workspaceId: this.workspaceId, id: client.id } },
        create: { ...client, workspaceId: this.workspaceId }, update: client,
      });
    } catch (err) {
      if (unique(err)) conflict('Ya existe un cliente con ese nombre.');
      throw err;
    }
  }
  tariffs() {
    return this.db.tariff.findMany({
      where: { workspaceId: this.workspaceId }, omit: { workspaceId: true }, orderBy: { base: 'asc' },
    });
  }
  async saveTariff(tariff: Tariff) {
    await this.db.tariff.upsert({
      where: { workspaceId_code: { workspaceId: this.workspaceId, code: tariff.code } },
      create: { ...tariff, workspaceId: this.workspaceId }, update: tariff,
    });
  }
  async saveEstimate(e: Estimate) {
    await this.db.estimate.create({
      data: {
        workspaceId: this.workspaceId,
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
    const row = await this.db.estimate.findUnique({ where: { id, workspaceId: this.workspaceId } });
    return row ? unpack(row) : null;
  }
  async quotes() {
    return (
      await this.db.quote.findMany({ where: { workspaceId: this.workspaceId }, include: { estimate: true }, orderBy: { number: 'desc' } })
    ).map(toQuote);
  }
  async quote(number: number) {
    const row = await this.db.quote.findUnique({ where: { number, workspaceId: this.workspaceId }, include: { estimate: true } });
    return row ? toQuote(row) : null;
  }
  async quoteForEstimate(id: string) {
    const row = await this.db.quote.findUnique({
      where: { workspaceId_estimateId: { workspaceId: this.workspaceId, estimateId: id } },
      include: { estimate: true },
    });
    return row ? toQuote(row) : null;
  }
  async insertQuote(data: Omit<Quote, 'number'>) {
    const { estimate, ...fields } = data;
    try {
      return toQuote(
        await this.db.quote.create({
          data: { ...fields, workspaceId: this.workspaceId, estimateId: estimate.id },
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
      (await this.db.quote.updateMany({ where: { workspaceId: this.workspaceId, number, status: 'pending' }, data: { status } }))
        .count === 1
    );
  }
  async movements(): Promise<Movement[]> {
    const rows = await this.db.movement.findMany({
      where: { workspaceId: this.workspaceId }, omit: { workspaceId: true }, orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
    });
    return rows.map((row) => ({
      ...row,
      kind: row.kind as Movement['kind'],
      createdAt: row.createdAt.toISOString(),
    }));
  }
  async insertMovement(entry: Movement): Promise<Movement> {
    try {
      await this.db.movement.create({ data: { ...entry, workspaceId: this.workspaceId } });
      return entry;
    } catch (err) {
      if (unique(err)) {
        const row = await this.db.movement.findUnique({
          where: { workspaceId_id: { workspaceId: this.workspaceId, id: entry.id } }, omit: { workspaceId: true },
        });
        if (row)
          return { ...row, kind: row.kind as Movement['kind'], createdAt: row.createdAt.toISOString() };
        conflict('Ya se registró el cobro de esta cotización.');
      }
      throw err;
    }
  }
}
