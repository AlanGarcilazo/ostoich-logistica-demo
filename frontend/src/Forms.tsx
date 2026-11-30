import { useState, type FormEvent } from 'react';
import type { Client, Dashboard, Estimate, Movement, Quote, Tariff } from '../../core/types';
import {
  Empty,
  Icon,
  Modal,
  Notice,
  Pill,
  amount,
  api,
  code,
  dateKey,
  day,
  duration,
  money,
} from './ui';
import { QuoteTable } from './Dashboard';
import { RouteMap } from './RouteMap';

function useAction() {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo completar la operación.');
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, run };
}
type Done<T> = (saved: T) => void;
export function ClientForm({
  client,
  close,
  done,
}: {
  client?: Client;
  close: () => void;
  done: Done<Client>;
}) {
  const action = useAction();
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.currentTarget));
    await action.run(async () =>
      done(
        await api<Client>(client ? 'clients/' + client.id : 'clients', client ? 'PUT' : 'POST', body),
      ),
    );
  }
  return (
    <Modal title={client ? 'Editar cliente' : 'Nuevo cliente'} close={close}>
      <form onSubmit={submit} className="form-body">
        <label>
          Nombre o razón social
          <input
            name="name"
            autoFocus
            defaultValue={client?.name}
            required
            minLength={2}
            maxLength={100}
            placeholder="Nombre de la empresa"
          />
        </label>
        <label>
          Persona de contacto
          <input name="contact" defaultValue={client?.contact} maxLength={100} />
        </label>
        <div className="form-grid">
          <label>
            Correo electrónico
            <input name="email" type="email" defaultValue={client?.email} maxLength={150} />
          </label>
          <label>
            Teléfono
            <input name="phone" type="tel" defaultValue={client?.phone} maxLength={40} />
          </label>
        </div>
        <Notice text={action.error} />
        <div className="form-actions">
          <button type="button" className="secondary" onClick={close}>
            Cancelar
          </button>
          <button disabled={action.busy} className="primary">
            Guardar cliente
          </button>
        </div>
      </form>
    </Modal>
  );
}
export function ClientDetail({
  client,
  rows,
  edit,
  quote,
  open,
  close,
}: {
  client: Client;
  rows: Quote[];
  edit: () => void;
  quote: () => void;
  open: (q: Quote) => void;
  close: () => void;
}) {
  return (
    <Modal title={client.name} wide close={close}>
      <div className="form-body">
        <div className="detail-grid">
          <div>
            <small>Contacto</small>
            <strong>{client.contact || 'Sin asignar'}</strong>
          </div>
          <div>
            <small>Correo</small>
            <strong>{client.email || 'Sin registrar'}</strong>
          </div>
          <div>
            <small>Teléfono</small>
            <strong>{client.phone || 'Sin registrar'}</strong>
          </div>
        </div>
        <div className="form-actions">
          <button className="secondary" onClick={edit}>
            <Icon name="edit" size={15} />
            Editar cliente
          </button>
          <button className="primary" onClick={quote}>
            <Icon name="plus" size={15} />
            Cotizar para este cliente
          </button>
        </div>
        <h3>Cotizaciones del cliente</h3>
        <QuoteTable rows={rows} open={open} />
      </div>
    </Modal>
  );
}
export function QuoteForm({
  data,
  clientId,
  close,
  done,
  addClient,
}: {
  data: Dashboard;
  clientId?: string;
  close: () => void;
  done: Done<Quote>;
  addClient: () => void;
}) {
  const [client, setClient] = useState(clientId || ''),
    [origin, setOrigin] = useState(data.routeMode === 'google' ? '' : 'bue'),
    [destination, setDestination] = useState(data.routeMode === 'google' ? '' : 'ros');
  const [service, setService] = useState(data.tariffs[0]?.code || ''),
    [notes, setNotes] = useState('');
  const [estimate, setEstimate] = useState<Estimate | null>(null);
  const action = useAction();
  function change(set: (s: string) => void, value: string) {
    set(value);
    setEstimate(null);
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    await action.run(async () => {
      if (estimate) {
        done(await api<Quote>('quotes', 'POST', { estimateId: estimate.id, clientId: client, notes }));
      } else setEstimate(await api<Estimate>('estimates', 'POST', { origin, destination, service }));
    });
  }
  const locations = data.cities.map((c) => (
    <option key={c.id} value={c.id}>
      {c.name}
    </option>
  ));
  return (
    <Modal title="Nueva cotización" close={close}>
      <form onSubmit={submit} className="form-body">
        <label>
          Cliente
          <select
            aria-label="Cliente"
            required
            value={client}
            onChange={(e) => setClient(e.target.value)}
          >
            <option value="">Seleccioná un cliente</option>
            {data.clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        {!data.clients.length && (
          <button className="text-btn" type="button" onClick={addClient}>
            Crear el primer cliente
          </button>
        )}
        <fieldset disabled={action.busy} className="fields">
          <div className="form-grid">
            <label>
              Origen
              {data.routeMode === 'google' ? (
                <input
                  required
                  maxLength={180}
                  value={origin}
                  placeholder="Calle, número y localidad"
                  onChange={(e) => change(setOrigin, e.target.value)}
                />
              ) : (
                <select value={origin} onChange={(e) => change(setOrigin, e.target.value)}>
                  {locations}
                </select>
              )}
            </label>
            <label>
              Destino
              {data.routeMode === 'google' ? (
                <input
                  required
                  maxLength={180}
                  value={destination}
                  placeholder="Calle, número y localidad"
                  onChange={(e) => change(setDestination, e.target.value)}
                />
              ) : (
                <select value={destination} onChange={(e) => change(setDestination, e.target.value)}>
                  {locations}
                </select>
              )}
            </label>
          </div>
          <label>
            Tipo de servicio
            <select value={service} onChange={(e) => change(setService, e.target.value)}>
              {data.tariffs.map((t) => (
                <option key={t.code} value={t.code}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
        </fieldset>
        <label>
          Observaciones <small>Opcional</small>
          <textarea
            rows={2}
            maxLength={800}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Indicaciones para esta cotización"
          />
        </label>
        {estimate && (
          <div className="preview" aria-live="polite">
            <div className="preview-title">
              <Icon name="route" />
              <strong>{amount(estimate.route.km)} km</strong>
              <span>{duration(estimate.route.minutes)}</span>
            </div>
            <small>
              {estimate.route.source === 'reference'
                ? 'Distancia y tiempo de referencia'
                : 'Recorrido calculado por Google Routes'}
            </small>
            <div className="breakdown">
              <span>Cargo base</span>
              <b>{money(estimate.tariff.base)}</b>
              <span>
                {money(estimate.tariff.perKm)} × {amount(estimate.route.km)} km
              </span>
              <b>{money(estimate.distanceCharge)}</b>
            </div>
            <div className="total">
              <span>Total cotizado</span>
              <strong>{money(estimate.total)}</strong>
            </div>
          </div>
        )}
        <Notice text={action.error} />
        <div className="form-actions">
          <button type="button" className="secondary" onClick={close}>
            Cancelar
          </button>
          <button className="primary" disabled={action.busy || !data.clients.length}>
            {action.busy ? 'Procesando…' : estimate ? 'Guardar cotización' : 'Calcular cotización'}
            <Icon name="arrow" size={16} />
          </button>
        </div>
      </form>
    </Modal>
  );
}
export function QuoteDetail({
  q,
  paid,
  close,
  refresh,
  collect,
}: {
  q: Quote;
  paid: boolean;
  close: () => void;
  refresh: () => Promise<void>;
  collect: () => void;
}) {
  const action = useAction(),
    e = q.estimate;
  async function status(value: 'accepted' | 'declined') {
    await action.run(async () => {
      await api('quotes/' + q.number + '/status', 'PATCH', { status: value });
      await refresh();
    });
  }
  return (
    <Modal title={'Cotización ' + code(q.number)} close={close}>
      <div className="form-body quote-detail">
        <div className="spread">
          <div>
            <small>Cliente</small>
            <h3>{q.clientName}</h3>
          </div>
          <Pill value={q.status} />
        </div>
        <div className="quote-route">
          <strong>
            {e.route.origin.name} → {e.route.destination.name}
          </strong>
          <RouteMap route={e.route} />
          <div>
            <span>
              {amount(e.route.km)} km · {duration(e.route.minutes)}
            </span>
            <small>{e.route.source === 'reference' ? 'Ruta de referencia' : 'Google Routes'}</small>
          </div>
        </div>
        <div className="detail-grid">
          <div>
            <small>Emitida</small>
            <strong>{day(q.createdAt)}</strong>
          </div>
          <div>
            <small>Servicio</small>
            <strong>{e.tariff.name}</strong>
          </div>
        </div>
        <div className="breakdown">
          <span>Cargo base</span>
          <b>{money(e.tariff.base)}</b>
          <span>
            {amount(e.route.km)} km × {money(e.tariff.perKm)}
          </span>
          <b>{money(e.distanceCharge)}</b>
        </div>
        <div className="total">
          <span>Total en pesos argentinos</span>
          <strong>{money(e.total)}</strong>
        </div>
        {q.notes && (
          <div className="notes">
            <small>Observaciones</small>
            <p>{q.notes}</p>
          </div>
        )}
        <Notice text={action.error} />
        <div className="form-actions detail-actions">
          <button className="secondary" onClick={() => window.print()}>
            <Icon name="print" size={16} />
            Imprimir
          </button>
          {q.status === 'pending' && (
            <>
              <button className="secondary" disabled={action.busy} onClick={() => status('declined')}>
                Rechazar
              </button>
              <button className="primary" disabled={action.busy} onClick={() => status('accepted')}>
                Aceptar cotización
              </button>
            </>
          )}
          {q.status === 'accepted' &&
            (paid ? (
              <span className="paid">
                <Icon name="check" size={16} />
                Cobro registrado
              </span>
            ) : (
              <button className="primary" onClick={collect}>
                Registrar cobro
              </button>
            ))}
        </div>
      </div>
    </Modal>
  );
}
export function MovementForm({
  quote,
  close,
  done,
}: {
  quote?: Quote;
  close: () => void;
  done: Done<Movement>;
}) {
  const [id] = useState(() => crypto.randomUUID());
  const action = useAction();
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const values = Object.fromEntries(new FormData(e.currentTarget));
    await action.run(async () =>
      done(
        await api<Movement>('movements', 'POST', {
          ...values,
          id,
          kind: quote ? 'income' : values.kind,
          amount: Number(values.amount),
          quoteNumber: quote?.number ?? null,
        }),
      ),
    );
  }
  return (
    <Modal title={quote ? 'Registrar cobro' : 'Nuevo movimiento'} close={close}>
      <form className="form-body" onSubmit={submit}>
        {quote ? (
          <div className="preview">
            <small>
              {code(quote.number)} · {quote.clientName}
            </small>
            <div className="total">
              <span>Importe a cobrar</span>
              <strong>{money(quote.estimate.total)}</strong>
            </div>
          </div>
        ) : (
          <>
            <label>
              Tipo de movimiento
              <select name="kind">
                <option value="income">Ingreso</option>
                <option value="expense">Egreso</option>
              </select>
            </label>
            <label>
              Concepto
              <input required maxLength={140} name="concept" placeholder="Ej. Combustible del viaje" />
            </label>
            <label>
              Importe en pesos
              <input
                required
                name="amount"
                type="number"
                min={1}
                max={500000000}
                step={1}
                inputMode="numeric"
              />
            </label>
          </>
        )}
        <label>
          Fecha del movimiento
          <input name="date" type="date" required defaultValue={dateKey()} />
        </label>
        <Notice text={action.error} />
        <div className="form-actions">
          <button className="secondary" type="button" onClick={close}>
            Cancelar
          </button>
          <button className="primary" disabled={action.busy}>
            {quote ? 'Confirmar cobro' : 'Guardar movimiento'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
export function TariffForm({
  tariff,
  close,
  done,
}: {
  tariff: Tariff;
  close: () => void;
  done: Done<Tariff>;
}) {
  const action = useAction();
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const values = new FormData(e.currentTarget);
    await action.run(async () =>
      done(
        await api<Tariff>('tariffs/' + tariff.code, 'PUT', {
          base: Number(values.get('base')),
          perKm: Number(values.get('perKm')),
        }),
      ),
    );
  }
  return (
    <Modal title={'Tarifa · ' + tariff.name} close={close}>
      <form className="form-body" onSubmit={submit}>
        <div className="form-grid">
          <label>
            Cargo base (ARS)
            <input type="number" name="base" min="0" max="1000000" required defaultValue={tariff.base} />
          </label>
          <label>
            Precio por km (ARS)
            <input type="number" name="perKm" min="1" max="50000" required defaultValue={tariff.perKm} />
          </label>
        </div>
        <p className="muted">
          El cambio se aplica a los próximos cálculos. Cada cotización conserva su tarifa original.
        </p>
        <Notice text={action.error} />
        <div className="form-actions">
          <button className="secondary" type="button" onClick={close}>
            Cancelar
          </button>
          <button className="primary" disabled={action.busy}>
            Guardar tarifa
          </button>
        </div>
      </form>
    </Modal>
  );
}
