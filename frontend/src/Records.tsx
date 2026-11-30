import { useState } from 'react';
import type { Client, Dashboard, Movement, Quote, QuoteStatus, Tariff } from '../../core/types';
import {
  Empty,
  Icon,
  SearchBox,
  MonthPicker,
  amount,
  day,
  initials,
  money,
  normalized,
  stateLabel,
} from './ui';
import { QuoteTable, Stat } from './Dashboard';

export function QuotesPage({
  rows,
  open,
  create,
}: {
  rows: Quote[];
  open: (q: Quote) => void;
  create: () => void;
}) {
  const [query, setQuery] = useState(''),
    [status, setStatus] = useState<QuoteStatus | 'all'>('all');
  const filtered = rows.filter(
    (q) =>
      (status === 'all' || q.status === status) &&
      normalized(
        [
          q.number,
          'CT-' + String(q.number).padStart(4, '0'),
          q.clientName,
          q.estimate.route.origin.name,
          q.estimate.route.destination.name,
        ].join(' '),
      ).includes(normalized(query)),
  );
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Cotizaciones</h1>
          <p>Historial comercial de fletes y recorridos.</p>
        </div>
        <button className="primary" onClick={create}>
          <Icon name="plus" />
          Nueva cotización
        </button>
      </div>
      <section className="card">
        <div className="toolbar">
          <SearchBox value={query} onChange={setQuery} label="Buscar cliente, recorrido o número" />
          <label className="filter-select">
            <span>Estado</span>
            <select value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>
              <option value="all">Todos</option>
              {Object.entries(stateLabel).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </label>
        </div>
        <QuoteTable rows={filtered} open={open} />
        <div className="table-foot">
          {filtered.length} de {rows.length} cotizaciones
        </div>
      </section>
    </>
  );
}
export function ClientsPage({
  data,
  open,
  create,
}: {
  data: Dashboard;
  open: (c: Client) => void;
  create: () => void;
}) {
  const [query, setQuery] = useState('');
  const rows = data.clients.filter((c) =>
    normalized([c.name, c.contact, c.email].join(' ')).includes(normalized(query)),
  );
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Clientes</h1>
          <p>Contactos comerciales y cotizaciones por cliente.</p>
        </div>
        <button className="primary" onClick={create}>
          <Icon name="plus" />
          Nuevo cliente
        </button>
      </div>
      <section className="card">
        <div className="toolbar">
          <SearchBox value={query} onChange={setQuery} label="Buscar empresa o contacto" />
          <small>{rows.length} clientes</small>
        </div>
        {!rows.length ? (
          <Empty>No se encontraron clientes.</Empty>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Cliente</th>
                  <th>Contacto</th>
                  <th>Correo</th>
                  <th className="numeric">Cotizaciones</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <button className="company" onClick={() => open(c)}>
                        <span className="avatar">{initials(c.name)}</span>
                        <strong>{c.name}</strong>
                      </button>
                    </td>
                    <td>{c.contact || '—'}</td>
                    <td>{c.email || '—'}</td>
                    <td className="numeric">{data.quotes.filter((q) => q.clientId === c.id).length}</td>
                    <td>
                      <button className="icon-btn" aria-label={'Ver ' + c.name} onClick={() => open(c)}>
                        <Icon name="right" size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
export function CashPage({
  entries,
  month,
  changeMonth,
  create,
}: {
  entries: Movement[];
  month: string;
  changeMonth: (m: string) => void;
  create: () => void;
}) {
  const [kind, setKind] = useState('all'),
    [date, setDate] = useState('');
  const monthRows = entries.filter((m) => m.date.startsWith(month));
  const income = monthRows.filter((m) => m.kind === 'income').reduce((s, m) => s + m.amount, 0);
  const expense = monthRows.filter((m) => m.kind === 'expense').reduce((s, m) => s + m.amount, 0);
  const rows = monthRows.filter(
    (m) => (kind === 'all' || m.kind === kind) && (!date || m.date === date),
  );
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Caja y balances</h1>
          <p>Ingresos, egresos y saldo del período.</p>
        </div>
        <div className="head-actions">
          <MonthPicker
            value={month}
            change={(m) => {
              setDate('');
              changeMonth(m);
            }}
          />
          <button className="primary" onClick={create}>
            <Icon name="plus" />
            Nuevo movimiento
          </button>
        </div>
      </div>
      <div className="stats three">
        <Stat
          icon="trend"
          label="Ingresos del mes"
          value={money(income)}
          note="Cobros y otros ingresos"
        />
        <Stat icon="money" label="Egresos del mes" value={money(expense)} note="Gastos registrados" />
        <Stat
          icon="wallet"
          label="Saldo del mes"
          value={money(income - expense)}
          note="Ingresos menos egresos"
        />
      </div>
      <section className="card">
        <div className="card-head">
          <h2>Movimientos de caja</h2>
        </div>
        <div className="toolbar">
          <label className="filter-select">
            <span>Tipo</span>
            <select value={kind} onChange={(e) => setKind(e.target.value)}>
              <option value="all">Todos</option>
              <option value="income">Ingresos</option>
              <option value="expense">Egresos</option>
            </select>
          </label>
          <label className="filter-select">
            <span>Día</span>
            <input
              type="date"
              value={date}
              min={month + '-01'}
              max={
                month + '-' + new Date(Number(month.slice(0, 4)), Number(month.slice(5)), 0).getDate()
              }
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
          {date && (
            <button className="text-btn" onClick={() => setDate('')}>
              Ver mes completo
            </button>
          )}
        </div>
        {!rows.length ? (
          <Empty>No hay movimientos para este filtro.</Empty>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Concepto</th>
                  <th>Tipo</th>
                  <th className="numeric">Importe</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((m) => (
                  <tr key={m.id}>
                    <td>{day(m.date)}</td>
                    <td>
                      <strong>{m.concept}</strong>
                    </td>
                    <td>
                      <span className={'pill ' + (m.kind === 'income' ? 'accepted' : 'declined')}>
                        <i />
                        {m.kind === 'income' ? 'Ingreso' : 'Egreso'}
                      </span>
                    </td>
                    <td className={'numeric money ' + (m.kind === 'income' ? 'positive' : '')}>
                      {m.kind === 'income' ? '+' : '−'} {money(m.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="table-foot spread">
          <span>{rows.length} movimientos</span>
          <strong>
            Saldo de la selección{' '}
            {money(rows.reduce((n, m) => n + (m.kind === 'income' ? m.amount : -m.amount), 0))}
          </strong>
        </div>
      </section>
    </>
  );
}
export function TariffsPage({ rows, edit }: { rows: Tariff[]; edit: (t: Tariff) => void }) {
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Tarifas</h1>
          <p>Los nuevos cálculos toman el cargo base y el valor por kilómetro vigentes.</p>
        </div>
      </div>
      <section className="card">
        <div className="card-head">
          <h2>Servicios de transporte</h2>
          <span className="unit">Pesos argentinos</span>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Servicio</th>
                <th className="numeric">Cargo base</th>
                <th className="numeric">Precio por km</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((t) => (
                <tr key={t.code}>
                  <td>
                    <strong>{t.name}</strong>
                  </td>
                  <td className="numeric">{money(t.base)}</td>
                  <td className="numeric">{'$ ' + amount(t.perKm)}</td>
                  <td className="numeric">
                    <button className="text-btn" onClick={() => edit(t)}>
                      <Icon name="edit" size={15} />
                      Editar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
