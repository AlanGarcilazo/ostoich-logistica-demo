import { randomUUID } from 'node:crypto';
import { cities, referenceRoute, startingTariffs } from './routes.ts';
import { localDate, price } from './operations.ts';
import type { QuoteStatus, Repository } from './types.ts';

const companies = [
  ['Transporte del Litoral', 'Paula Molina'],
  ['Distribuidora Sur', 'Marcos Acosta'],
  ['Andina Alimentos', 'Sofía Bravo'],
  ['Pampa Insumos', 'Martín Pereyra'],
  ['Grupo Terral', 'Agustina Torres'],
  ['Mercado Central Norte', 'Nicolás Suárez'],
];
const shipments: [number, number, number, number, QuoteStatus][] = [
  [0, 0, 1, 0, 'pending'],
  [1, 1, 2, 1, 'accepted'],
  [2, 0, 3, 2, 'accepted'],
  [3, 2, 4, 0, 'pending'],
  [4, 4, 1, 0, 'declined'],
  [5, 1, 5, 2, 'accepted'],
  [2, 6, 1, 2, 'pending'],
  [0, 0, 2, 1, 'accepted'],
  [3, 3, 6, 0, 'accepted'],
  [4, 2, 5, 1, 'declined'],
  [5, 0, 4, 0, 'pending'],
  [1, 1, 0, 0, 'accepted'],
];

export async function initialize(store: Repository, demo: boolean, now = new Date()) {
  if (!(await store.tariffs()).length)
    for (const tariff of startingTariffs) await store.saveTariff(tariff);
  if (!demo || (await store.clients()).length) return;
  const today = localDate(now);
  const [year, month, day] = today.split('-').map(Number);
  const ids = companies.map(() => randomUUID());
  for (const [i, [name, contact]] of companies.entries()) {
    await store.saveClient({
      id: ids[i],
      name,
      contact,
      email: 'operaciones' + (i + 1) + '@example.com',
      phone: '',
      createdAt: now.toISOString(),
    });
  }
  // Insert chronologically so the newest quotation has the highest number.
  for (let i = shipments.length - 1; i >= 0; i--) {
    const [client, from, to, rate, status] = shipments[i];
    const daysAgo = i < 10 ? Math.round((i * (day - 1)) / 9) : day + (i - 10) * 5;
    const date = new Date(Date.UTC(year, month - 1, day - daysAgo, 12, 50 - i));
    const estimate = price(referenceRoute(cities[from], cities[to]), startingTariffs[rate], date);
    await store.saveEstimate(estimate);
    const quote = await store.insertQuote({
      clientId: ids[client],
      clientName: companies[client][0],
      status,
      createdAt: date.toISOString(),
      estimate,
      notes: '',
    });
    if (status === 'accepted' && i % 2 === 0) {
      await store.insertMovement({
        id: randomUUID(),
        kind: 'income',
        amount: estimate.total,
        quoteNumber: quote.number,
        date: localDate(date),
        concept: 'Cobro de cotización · ' + quote.clientName,
        createdAt: date.toISOString(),
      });
    }
  }
  await store.insertMovement({
    id: randomUUID(),
    kind: 'expense',
    concept: 'Combustible y peajes',
    amount: 48500,
    date: today,
    createdAt: now.toISOString(),
    quoteNumber: null,
  });
}
