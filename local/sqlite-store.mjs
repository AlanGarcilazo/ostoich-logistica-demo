import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { conflict } from '../core/errors.ts';

const quoteQuery =
  'SELECT q.*, e.createdAt AS calculatedAt, e.route, e.tariff, e.distanceCharge, e.total FROM quote q JOIN estimate e ON e.id=q.estimateId';
function estimateRow(row) {
  return (
    row && {
      id: row.id,
      createdAt: row.createdAt,
      route: JSON.parse(row.route),
      tariff: JSON.parse(row.tariff),
      distanceCharge: row.distanceCharge,
      total: row.total,
    }
  );
}
function quoteRow(row) {
  if (!row) return null;
  return {
    number: row.number,
    clientId: row.clientId,
    clientName: row.clientName,
    status: row.status,
    notes: row.notes,
    createdAt: row.createdAt,
    estimate: estimateRow({ ...row, id: row.estimateId, createdAt: row.calculatedAt }),
  };
}
export class SQLiteStore {
  constructor(filename, schema = readFileSync(new URL('./schema.sql', import.meta.url), 'utf8')) {
    this.db = new DatabaseSync(filename);
    this.db.exec(schema);
  }
  async clients() {
    return this.db.prepare('SELECT * FROM client ORDER BY name COLLATE NOCASE').all();
  }
  async saveClient(c) {
    try {
      this.db
        .prepare(
          'INSERT INTO client VALUES (?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name, contact=excluded.contact, email=excluded.email, phone=excluded.phone',
        )
        .run(c.id, c.name, c.contact, c.email, c.phone, c.createdAt);
    } catch (err) {
      if (err.message.includes('UNIQUE constraint failed: client.name'))
        conflict('Ya existe un cliente con ese nombre.');
      throw err;
    }
  }
  async tariffs() {
    return this.db.prepare('SELECT * FROM tariff ORDER BY base').all();
  }
  async saveTariff(t) {
    this.db
      .prepare(
        'INSERT INTO tariff VALUES (?,?,?,?) ON CONFLICT(code) DO UPDATE SET name=excluded.name, base=excluded.base, perKm=excluded.perKm',
      )
      .run(t.code, t.name, t.base, t.perKm);
  }
  async saveEstimate(e) {
    this.db
      .prepare('INSERT INTO estimate VALUES (?,?,?,?,?,?)')
      .run(
        e.id,
        e.createdAt,
        JSON.stringify(e.route),
        JSON.stringify(e.tariff),
        e.distanceCharge,
        e.total,
      );
  }
  async estimate(id) {
    return estimateRow(this.db.prepare('SELECT * FROM estimate WHERE id=?').get(id)) ?? null;
  }
  async quotes() {
    return this.db
      .prepare(quoteQuery + ' ORDER BY q.number DESC')
      .all()
      .map(quoteRow);
  }
  async quote(number) {
    return quoteRow(this.db.prepare(quoteQuery + ' WHERE q.number=?').get(number));
  }
  async quoteForEstimate(id) {
    return quoteRow(this.db.prepare(quoteQuery + ' WHERE q.estimateId=?').get(id));
  }
  async insertQuote(q) {
    this.db
      .prepare(
        'INSERT INTO quote (estimateId,clientId,clientName,status,notes,createdAt) VALUES (?,?,?,?,?,?) ON CONFLICT(estimateId) DO NOTHING',
      )
      .run(q.estimate.id, q.clientId, q.clientName, q.status, q.notes, q.createdAt);
    return this.quoteForEstimate(q.estimate.id);
  }
  async transition(number, status) {
    return (
      this.db
        .prepare("UPDATE quote SET status=? WHERE number=? AND status='pending'")
        .run(status, number).changes === 1
    );
  }
  async movements() {
    return this.db.prepare('SELECT * FROM movement ORDER BY date DESC, createdAt DESC').all();
  }
  async insertMovement(m) {
    try {
      this.db
        .prepare(
          'INSERT INTO movement (id,kind,concept,amount,date,createdAt,quoteNumber) VALUES (?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING',
        )
        .run(m.id, m.kind, m.concept, m.amount, m.date, m.createdAt, m.quoteNumber);
    } catch (err) {
      if (err.message.includes('movement.quoteNumber'))
        conflict('Ya se registró el cobro de esta cotización.');
      throw err;
    }
    return this.db.prepare('SELECT * FROM movement WHERE id=?').get(m.id);
  }
  close() {
    this.db.close();
  }
}
