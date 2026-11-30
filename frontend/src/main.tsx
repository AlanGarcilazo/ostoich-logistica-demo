import { createRoot } from 'react-dom/client';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Client, Dashboard as Data, Quote, Tariff } from '../../core/types';
import { Brand, Icon, Notice, api, dateKey, type IconName } from './ui';
import { Dashboard } from './Dashboard';
import { CashPage, ClientsPage, QuotesPage, TariffsPage } from './Records';
import { ClientDetail, ClientForm, MovementForm, QuoteDetail, QuoteForm, TariffForm } from './Forms';
import './styles.css';

const nav = [
  { id: 'resumen', name: 'Panel general', icon: 'panel' },
  { id: 'cotizaciones', name: 'Cotizaciones', icon: 'quote' },
  { id: 'clientes', name: 'Clientes', icon: 'clients' },
  { id: 'caja', name: 'Caja y balances', icon: 'wallet' },
  { id: 'tarifas', name: 'Tarifas', icon: 'sliders' },
] as const;
type Page = (typeof nav)[number]['id'];
type Dialog =
  | { kind: 'newQuote'; clientId?: string }
  | { kind: 'quote'; number: number }
  | { kind: 'clientForm'; client?: Client; returnToQuote?: boolean }
  | { kind: 'client'; id: string }
  | { kind: 'movement'; quote?: Quote }
  | { kind: 'tariff'; tariff: Tariff }
  | null;
function currentPage(): Page {
  return nav.find((n) => '#' + n.id === location.hash)?.id || 'resumen';
}
function App() {
  const [page, setPage] = useState<Page>(currentPage),
    [mobile, setMobile] = useState(false);
  const [data, setData] = useState<Data | null>(null),
    [error, setError] = useState(''),
    [dialog, setDialog] = useState<Dialog>(null);
  const [month, setMonth] = useState(dateKey().slice(0, 7)),
    [toast, setToast] = useState('');
  const request = useRef(0);
  const refresh = useCallback(async () => {
    const order = ++request.current;
    try {
      const next = await api<Data>('dashboard');
      if (order === request.current) {
        setData(next);
        setError('');
      }
    } catch (e) {
      if (order === request.current)
        setError(e instanceof Error ? e.message : 'No se pudo cargar la información.');
    }
  }, []);
  useEffect(() => {
    void refresh();
  }, [refresh]);
  useEffect(() => {
    const handler = () => {
      setPage(currentPage());
      setMobile(false);
      setDialog(null);
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', handler);
    return () => window.removeEventListener('hashchange', handler);
  }, []);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 3500);
    return () => clearTimeout(timer);
  }, [toast]);
  useEffect(() => {
    if (!mobile) return;
    const close = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobile(false);
    };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [mobile]);
  const go = (to: Page) => {
    location.hash = to;
    setMobile(false);
  };
  const close = () => setDialog(null);
  const after = (message: string, next: Dialog = null) => {
    setDialog(next);
    setToast(message);
    void refresh();
  };
  const openQuote = (q: Quote) => setDialog({ kind: 'quote', number: q.number });
  const newQuote = () => setDialog({ kind: 'newQuote' });
  const active = nav.find((n) => n.id === page)!;
  const q = dialog?.kind === 'quote' ? data?.quotes.find((q) => q.number === dialog.number) : undefined;
  const c = dialog?.kind === 'client' ? data?.clients.find((c) => c.id === dialog.id) : undefined;
  const navLink = (item: { id: Page; name: string; icon: IconName }) => (
    <a
      key={item.id}
      className={'nav-link ' + (page === item.id ? 'active' : '')}
      aria-current={page === item.id ? 'page' : undefined}
      href={'#' + item.id}
      onClick={() => setMobile(false)}
    >
      <Icon name={item.icon} size={19} />
      <span>{item.name}</span>
    </a>
  );
  return (
    <div className="shell">
      <a
        className="skip"
        href="#contenido"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById('contenido')?.focus();
        }}
      >
        Saltar al contenido
      </a>
      {mobile && (
        <button className="scrim" aria-label="Cerrar navegación" onClick={() => setMobile(false)} />
      )}
      <aside className={'sidebar ' + (mobile ? 'shown' : '')}>
        <a href="#resumen" className="brand-link" aria-label="Ostoich, panel general">
          <Brand />
        </a>
        <nav aria-label="Principal">
          <div className="nav-caption">Operaciones</div>
          {nav.slice(0, 4).map(navLink)}
          <div className="nav-caption config">Configuración</div>
          {nav.slice(4).map(navLink)}
        </nav>
        <div className="side-bottom">
          <div className="sidebar-rule" />
          <span className="profile-avatar">OP</span>
          <div>
            <strong>{import.meta.env.VITE_PUBLIC_DEMO === 'true' ? 'Espacio de prueba' : 'Operador local'}</strong>
            <small>{import.meta.env.VITE_PUBLIC_DEMO === 'true' ? 'Datos de esta visita' : 'Administración'}</small>
          </div>
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <div className="crumb">
            <button
              className="icon-btn mobile-toggle"
              aria-label="Abrir navegación"
              aria-expanded={mobile}
              onClick={() => setMobile(true)}
            >
              <Icon name="menu" />
            </button>
            <span>Operaciones</span>
            <Icon name="right" size={13} />
            <b>{active.name}</b>
          </div>
          <div className="network">
            <i className={error ? 'offline' : ''} />
            {error ? 'Sin conexión' : data ? 'Sistema en línea' : 'Conectando'}
          </div>
        </header>
        <main id="contenido" tabIndex={-1}>
          <Notice text={error} />
          {error && (
            <button className="secondary retry" onClick={() => void refresh()}>
              Volver a intentar
            </button>
          )}
          {!data && !error && <p className="loading">Cargando operaciones…</p>}
          {data && (
            <>
              {page === 'resumen' && (
                <Dashboard
                  data={data}
                  month={month}
                  changeMonth={setMonth}
                  open={openQuote}
                  create={newQuote}
                  all={() => go('cotizaciones')}
                />
              )}
              {page === 'cotizaciones' && (
                <QuotesPage rows={data.quotes} open={openQuote} create={newQuote} />
              )}
              {page === 'clientes' && (
                <ClientsPage
                  data={data}
                  open={(client) => setDialog({ kind: 'client', id: client.id })}
                  create={() => setDialog({ kind: 'clientForm' })}
                />
              )}
              {page === 'caja' && (
                <CashPage
                  entries={data.movements}
                  month={month}
                  changeMonth={setMonth}
                  create={() => setDialog({ kind: 'movement' })}
                />
              )}
              {page === 'tarifas' && (
                <TariffsPage
                  rows={data.tariffs}
                  edit={(tariff) => setDialog({ kind: 'tariff', tariff })}
                />
              )}
            </>
          )}
        </main>
      </div>
      {data && dialog?.kind === 'newQuote' && (
        <QuoteForm
          data={data}
          clientId={dialog.clientId}
          close={close}
          done={(quote) => {
            setData((old) =>
              old
                ? {
                    ...old,
                    quotes: [quote, ...old.quotes.filter((item) => item.number !== quote.number)],
                  }
                : old,
            );
            after('Cotización guardada', { kind: 'quote', number: quote.number });
          }}
          addClient={() => setDialog({ kind: 'clientForm', returnToQuote: true })}
        />
      )}
      {dialog?.kind === 'quote' && q && data && (
        <QuoteDetail
          q={q}
          paid={data.movements.some((m) => m.quoteNumber === q.number)}
          close={close}
          refresh={refresh}
          collect={() => setDialog({ kind: 'movement', quote: q })}
        />
      )}
      {dialog?.kind === 'clientForm' && (
        <ClientForm
          client={dialog.client}
          close={close}
          done={(client) => {
            setData((old) =>
              old
                ? { ...old, clients: [...old.clients.filter((item) => item.id !== client.id), client] }
                : old,
            );
            after(
              'Cliente guardado',
              dialog.returnToQuote
                ? { kind: 'newQuote', clientId: client.id }
                : { kind: 'client', id: client.id },
            );
          }}
        />
      )}
      {dialog?.kind === 'client' && c && data && (
        <ClientDetail
          client={c}
          rows={data.quotes.filter((q) => q.clientId === c.id)}
          close={close}
          edit={() => setDialog({ kind: 'clientForm', client: c })}
          quote={() => setDialog({ kind: 'newQuote', clientId: c.id })}
          open={openQuote}
        />
      )}
      {dialog?.kind === 'movement' && (
        <MovementForm
          quote={dialog.quote}
          close={close}
          done={() =>
            after(
              'Movimiento registrado',
              dialog.quote ? { kind: 'quote', number: dialog.quote.number } : null,
            )
          }
        />
      )}
      {dialog?.kind === 'tariff' && (
        <TariffForm tariff={dialog.tariff} close={close} done={() => after('Tarifa actualizada')} />
      )}
      {toast && (
        <div className="toast" role="status">
          <Icon name="check" size={17} />
          {toast}
        </div>
      )}
    </div>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
