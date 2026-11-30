import { useState } from 'react';
import type { Dashboard as Data, Quote } from '../../core/types';
import {
  Icon,
  Empty,
  MonthPicker,
  Pill,
  amount,
  code,
  dateKey,
  day,
  duration,
  money,
  type IconName,
} from './ui';
import { RouteMap } from './RouteMap';

export function QuoteTable({ rows, open }: { rows: Quote[]; open: (q: Quote) => void }) {
  if (!rows.length) return <Empty>No hay cotizaciones para esta selección.</Empty>;
  return (
    <div className="table-wrap">
      <table className="quotes-table">
        <thead>
          <tr>
            <th>Cotización</th>
            <th>Cliente y recorrido</th>
            <th>Fecha</th>
            <th>Estado</th>
            <th className="numeric">Importe</th>
            <th>
              <span className="sr">Detalle</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((q) => (
            <tr key={q.number}>
              <td>
                <button className="quote-link" onClick={() => open(q)}>
                  {code(q.number)}
                </button>
              </td>
              <td>
                <strong>{q.clientName}</strong>
                <small>
                  {q.estimate.route.origin.name} → {q.estimate.route.destination.name}
                </small>
              </td>
              <td className="nowrap">{day(q.createdAt)}</td>
              <td>
                <Pill value={q.status} />
              </td>
              <td className="numeric money">{money(q.estimate.total)}</td>
              <td>
                <button
                  className="icon-btn subtle"
                  aria-label={'Ver ' + code(q.number)}
                  onClick={() => open(q)}
                >
                  <Icon name="right" size={15} />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Stat({
  icon,
  label,
  value,
  note,
}: {
  icon: IconName;
  label: string;
  value: string;
  note: string;
}) {
  return (
    <article className="stat">
      <div className="stat-label">
        <span>{label}</span>
        <span className="metric-icon">
          <Icon name={icon} size={16} />
        </span>
      </div>
      <strong>{value}</strong>
      <small>{note}</small>
    </article>
  );
}
function Activity({ quotes, month }: { quotes: Quote[]; month: string }) {
  const [mode, setMode] = useState<'amount' | 'count'>('amount');
  const [focus, setFocus] = useState<number | null>(null);
  const days = new Date(Number(month.slice(0, 4)), Number(month.slice(5)), 0).getDate();
  const bins = Array.from({ length: Math.ceil(days / 7) }, (_, i) => ({
    start: i * 7 + 1,
    end: Math.min(i * 7 + 7, days),
    all: 0,
    accepted: 0,
  }));
  for (const q of quotes) {
    const bucket = bins[Math.floor((Number(dateKey(q.createdAt).slice(-2)) - 1) / 7)];
    const v = mode === 'amount' ? q.estimate.total : 1;
    bucket.all += v;
    if (q.status === 'accepted') bucket.accepted += v;
  }
  const max = Math.max(1, ...bins.map((b) => b.all));
  const tick =
    mode === 'amount'
      ? Math.max(1000, 10 ** Math.floor(Math.log10(max)) * 0.5)
      : Math.max(1, Math.ceil(max / 4));
  const top = Math.max(tick * 2, Math.ceil(max / (tick * 2)) * tick * 2);
  const axis = (n: number) =>
    mode === 'count'
      ? String(n)
      : n >= 1000000
        ? (n / 1000000).toLocaleString('es-AR', { maximumFractionDigits: 1 }) + ' M'
        : n >= 1000
          ? (n / 1000).toLocaleString('es-AR', { maximumFractionDigits: 0 }) + ' mil'
          : String(n);
  const fmt = (n: number) => (mode === 'amount' ? money(n) : String(n));
  return (
    <section className="card activity">
      <div className="card-head">
        <h2>Actividad de cotizaciones</h2>
        <div className="segmented">
          {(['amount', 'count'] as const).map((k) => (
            <button
              key={k}
              aria-pressed={mode === k}
              onClick={() => {
                setMode(k);
                setFocus(null);
              }}
            >
              {k === 'amount' ? 'Importe' : 'Cantidad'}
            </button>
          ))}
        </div>
      </div>
      <div className="chart">
        <div className="axis">
          <span>{axis(top)}</span>
          <span>{axis(top / 2)}</span>
          <span>0</span>
        </div>
        <div className="plot">
          {bins.map((b, i) => (
            <button
              className="bar-group"
              key={i}
              onMouseEnter={() => setFocus(i)}
              onMouseLeave={() => setFocus(null)}
              onFocus={() => setFocus(i)}
              onBlur={() => setFocus(null)}
              onClick={() => setFocus(focus === i ? null : i)}
              aria-label={
                'Días ' +
                b.start +
                ' a ' +
                b.end +
                ', emitidas ' +
                fmt(b.all) +
                ', aceptadas ' +
                fmt(b.accepted)
              }
            >
              <span className="bars">
                <i style={{ height: (100 * b.all) / top + '%' }} />
                <i style={{ height: (100 * b.accepted) / top + '%' }} />
              </span>
              <span className="bar-caption">
                {b.start}–{b.end}
              </span>
            </button>
          ))}
        </div>
      </div>
      <div className="chart-foot">
        {focus !== null ? (
          <span>
            Días {bins[focus].start}–{bins[focus].end} · Emitidas {fmt(bins[focus].all)} · Aceptadas{' '}
            {fmt(bins[focus].accepted)}
          </span>
        ) : (
          <>
            <span>
              <i className="swatch dark" />
              Emitidas
            </span>
            <span>
              <i className="swatch lime" />
              Aceptadas
            </span>
            <small>Días del mes</small>
          </>
        )}
      </div>
    </section>
  );
}

export function Dashboard({
  data,
  month,
  changeMonth,
  open,
  all,
  create,
}: {
  data: Data;
  month: string;
  changeMonth: (s: string) => void;
  open: (q: Quote) => void;
  all: () => void;
  create: () => void;
}) {
  const rows = data.quotes.filter((q) => dateKey(q.createdAt).startsWith(month));
  const accepted = rows.filter((q) => q.status === 'accepted'),
    pending = rows.filter((q) => q.status === 'pending').length;
  const net = data.movements
    .filter((m) => m.date.startsWith(month))
    .reduce((s, m) => s + (m.kind === 'income' ? m.amount : -m.amount), 0);
  const latest = rows[0];
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Panel general</h1>
          <p>Seguimiento de cotizaciones y actividad de caja.</p>
        </div>
        <div className="head-actions">
          <MonthPicker value={month} change={changeMonth} />
          <button className="primary" onClick={create}>
            <Icon name="plus" size={17} />
            Nueva cotización
          </button>
        </div>
      </div>
      <div className="stats">
        <Stat
          label="Monto cotizado"
          icon="money"
          value={money(rows.reduce((v, q) => v + q.estimate.total, 0))}
          note="Total emitido en el período"
        />
        <Stat
          label="Cotizaciones"
          icon="quote"
          value={String(rows.length)}
          note={pending + ' pendientes de respuesta'}
        />
        <Stat
          label="Aceptadas"
          icon="check"
          value={String(accepted.length)}
          note={money(accepted.reduce((v, q) => v + q.estimate.total, 0)) + ' aprobados'}
        />
        <Stat
          label="Saldo de caja"
          icon="wallet"
          value={money(net)}
          note="Ingresos menos egresos del mes"
        />
      </div>
      <div className="analysis-row">
        <Activity quotes={rows} month={month} />
        <section className="route-card">
          <div className="route-head">
            <span>
              <Icon name="route" size={17} />
              Último recorrido
            </span>
            {latest && (
              <button
                onClick={() => open(latest)}
                className="dark-icon"
                aria-label="Ver cotización del recorrido"
              >
                <Icon name="expand" size={16} />
              </button>
            )}
          </div>
          {latest ? (
            <>
              <h2>
                {latest.estimate.route.origin.name} <span>→</span>{' '}
                {latest.estimate.route.destination.name}
              </h2>
              <RouteMap route={latest.estimate.route} />
              <footer>
                <span>
                  <Icon name="route" size={14} />
                  {amount(latest.estimate.route.km)} km
                </span>
                <span>
                  <Icon name="clock" size={14} />
                  {duration(latest.estimate.route.minutes)}
                </span>
                <small>
                  {latest.estimate.route.source === 'google' ? 'Google Routes' : 'Ruta de referencia'}
                </small>
              </footer>
            </>
          ) : (
            <div className="route-empty">El próximo recorrido del período aparecerá acá.</div>
          )}
        </section>
      </div>
      <section className="card recent">
        <div className="card-head">
          <div className="section-title">
            <h2>Cotizaciones recientes</h2>
            <span className="count">{rows.length}</span>
          </div>
          <button className="text-btn" onClick={all}>
            Ver todas <Icon name="arrow" size={15} />
          </button>
        </div>
        <QuoteTable rows={rows.slice(0, 5)} open={open} />
      </section>
    </>
  );
}
