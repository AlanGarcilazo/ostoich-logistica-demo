import { randomUUID } from 'node:crypto';
import { cities } from './routes.ts';
import type { RouteProvider } from './routes.ts';
import type { Client, Dashboard, Estimate, Movement, Quote, Repository, Tariff } from './types.ts';
import { conflict, invalid, missing } from './errors.ts';

export type Input = Record<string, unknown>;
export const localDate = (value = new Date()) =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Argentina/Buenos_Aires' }).format(value);

function field(input: Input, key: string, limit: number, required = true): string {
  const value = input[key] ?? '';
  if (typeof value !== 'string') invalid('Revisá el campo ' + key + '.');
  const trimmed = (value as string).trim();
  if ((required && !trimmed) || trimmed.length > limit)
    invalid('El campo ' + key + ' está vacío o es demasiado largo.');
  return trimmed;
}
function integer(value: unknown, min: number, max: number, label: string): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < min || value > max) {
    invalid('Revisá ' + label + '. Se espera un número entero entre ' + min + ' y ' + max + '.');
  }
  return value as number;
}
function dateField(input: Input): string {
  const date = field(input, 'date', 10);
  const parsed = new Date(date + 'T12:00:00Z');
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    Number.isNaN(+parsed) ||
    parsed.toISOString().slice(0, 10) !== date
  )
    invalid('Elegí una fecha válida.');
  return date;
}
function uuidField(input: Input, key: string): string {
  const value = field(input, key, 36);
  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value)) invalid('Identificador inválido.');
  return value;
}
export function price(route: Estimate['route'], tariff: Tariff, at = new Date()): Estimate {
  const distanceCharge = Math.round(route.km * tariff.perKm);
  const total = tariff.base + distanceCharge;
  if (!Number.isSafeInteger(total) || total <= 0 || total > 2147483647) {
    invalid('El importe calculado queda fuera del rango admitido en pesos.');
  }
  return {
    id: randomUUID(),
    createdAt: at.toISOString(),
    route,
    tariff: { ...tariff },
    distanceCharge,
    total,
  };
}
export function sameMovement(a: Movement, b: Movement): boolean {
  return (
    a.kind === b.kind &&
    a.amount === b.amount &&
    a.concept === b.concept &&
    a.date === b.date &&
    a.quoteNumber === b.quoteNumber
  );
}
export class Operations {
  readonly store: Repository;
  private readonly route: RouteProvider;
  readonly routeMode: Dashboard['routeMode'];
  constructor(store: Repository, route: RouteProvider, routeMode: Dashboard['routeMode']) {
    this.store = store;
    this.route = route;
    this.routeMode = routeMode;
  }
  async dashboard(): Promise<Dashboard> {
    const [clients, quotes, movements, tariffs] = await Promise.all([
      this.store.clients(),
      this.store.quotes(),
      this.store.movements(),
      this.store.tariffs(),
    ]);
    return { clients, quotes, movements, tariffs, cities, routeMode: this.routeMode };
  }
  async client(input: Input, id?: string): Promise<Client> {
    const previous = id ? (await this.store.clients()).find((item) => item.id === id) : undefined;
    if (id && !previous) missing('El cliente no existe.');
    const name = field(input, 'name', 100);
    if (name.length < 2) invalid('El nombre del cliente debe tener al menos dos caracteres.');
    const email = field(input, 'email', 150, false);
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) invalid('Revisá el correo electrónico.');
    const client = {
      id: previous?.id ?? randomUUID(),
      createdAt: previous?.createdAt ?? new Date().toISOString(),
      name,
      email,
      phone: field(input, 'phone', 40, false),
      contact: field(input, 'contact', 100, false),
    };
    await this.store.saveClient(client);
    return client;
  }
  async updateTariff(code: string, input: Input): Promise<Tariff> {
    const tariff = (await this.store.tariffs()).find((item) => item.code === code);
    if (!tariff) return missing('El servicio no existe.');
    const updated = {
      ...tariff,
      base: integer(input.base, 0, 1000000, 'el cargo base'),
      perKm: integer(input.perKm, 1, 50000, 'el precio por kilómetro'),
    };
    await this.store.saveTariff(updated);
    return updated;
  }
  async estimate(input: Input): Promise<Estimate> {
    const from = field(input, 'origin', 180);
    const to = field(input, 'destination', 180);
    if (from.localeCompare(to, 'es', { sensitivity: 'base' }) === 0)
      return invalid('Elegí dos localidades o direcciones diferentes.');
    const origin = cities.find((city) => city.id === from) ?? from;
    const destination = cities.find((city) => city.id === to) ?? to;
    if (
      this.routeMode === 'reference' &&
      (typeof origin === 'string' || typeof destination === 'string')
    )
      return invalid('Elegí dos localidades del catálogo de referencia.');
    const tariff = (await this.store.tariffs()).find((item) => item.code === input.service);
    if (!tariff) return invalid('Elegí un tipo de servicio.');
    const result = price(await this.route(origin, destination), tariff);
    await this.store.saveEstimate(result);
    return result;
  }
  async createQuote(input: Input): Promise<Quote> {
    const estimateId = uuidField(input, 'estimateId');
    const clientId = uuidField(input, 'clientId');
    const notes = field(input, 'notes', 800, false);
    const previous = await this.store.quoteForEstimate(estimateId);
    if (previous) {
      if (previous.clientId !== clientId || previous.notes !== notes)
        conflict('Este cálculo ya se guardó con otros datos.');
      return previous;
    }
    const estimate = await this.store.estimate(estimateId);
    if (!estimate) return missing('Volvé a calcular el recorrido.');
    if (Date.now() - Date.parse(estimate.createdAt) > 30 * 60000)
      conflict('El cálculo venció. Volvé a calcular la cotización.');
    const client = (await this.store.clients()).find((item) => item.id === clientId);
    if (!client) return invalid('Elegí un cliente existente.');
    const quote = await this.store.insertQuote({
      estimate,
      clientId,
      clientName: client.name,
      notes,
      status: 'pending',
      createdAt: new Date().toISOString(),
    });
    if (quote.clientId !== clientId || quote.notes !== notes)
      conflict('Este cálculo ya se guardó con otros datos.');
    return quote;
  }
  async changeStatus(number: number, input: Input): Promise<Quote> {
    const status = input.status;
    if (status !== 'accepted' && status !== 'declined') return invalid('Estado de cotización inválido.');
    const quote = await this.store.quote(number);
    if (!quote) return missing('La cotización no existe.');
    if (quote.status === status) return quote;
    if (!(await this.store.transition(number, status))) {
      const current = await this.store.quote(number);
      if (current?.status === status) return current;
      conflict('La cotización ya está cerrada.');
    }
    return { ...quote, status };
  }
  async movement(input: Input): Promise<Movement> {
    const id = uuidField(input, 'id');
    const date = dateField(input);
    const kind = input.kind;
    if (kind !== 'income' && kind !== 'expense') return invalid('Elegí ingreso o egreso.');
    let amount: number,
      concept: string,
      quoteNumber: number | null = null;
    if (input.quoteNumber != null) {
      quoteNumber = integer(input.quoteNumber, 1, 2147483647, 'la cotización');
      const quote = await this.store.quote(quoteNumber);
      if (!quote || quote.status !== 'accepted' || kind !== 'income')
        return invalid('Solo se pueden cobrar cotizaciones aceptadas.');
      amount = quote.estimate.total;
      concept = 'Cobro de cotización · ' + quote.clientName;
    } else {
      amount = integer(input.amount, 1, 500000000, 'el importe en pesos');
      concept = field(input, 'concept', 140);
    }
    const entry: Movement = {
      id,
      kind,
      concept,
      amount,
      date,
      quoteNumber,
      createdAt: new Date().toISOString(),
    };
    const stored = await this.store.insertMovement(entry);
    if (!sameMovement(entry, stored)) conflict('El movimiento ya fue registrado con otros datos.');
    return stored;
  }
}
