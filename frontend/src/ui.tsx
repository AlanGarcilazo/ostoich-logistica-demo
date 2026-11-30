import { useEffect, useRef, type ReactNode } from 'react';
import type { QuoteStatus } from '../../core/types';

const symbols = {
  panel: 'M3 3h7v7H3z M14 3h7v4h-7z M14 11h7v10h-7z M3 14h7v7H3z',
  quote: 'M6 3h9l4 4v14H6z M14 3v5h5 M9 12h7 M9 16h5',
  clients:
    'M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M14 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M16 4a4 4 0 0 1 0 7 M18 16a4 4 0 0 1 3 4',
  wallet: 'M20 7H5a2 2 0 0 1 0-4h12v4 M4 5v14a2 2 0 0 0 2 2h15V7 M21 11h-6v6h6 M17 14h1',
  sliders: 'M4 6h6 M14 6h6 M4 12h2 M10 12h10 M4 18h10 M18 18h2 M10 4v4 M6 10v4 M14 16v4',
  plus: 'M12 5v14 M5 12h14',
  down: 'm6 9 6 6 6-6',
  right: 'm9 5 7 7-7 7',
  arrow: 'M5 12h14 m-6-6 6 6-6 6',
  expand: 'M7 17 17 7 M8 7h9v9',
  cross: 'm6 6 12 12 M18 6 6 18',
  menu: 'M3 6h18 M3 12h18 M3 18h18',
  calendar: 'M4 5h16v16H4z M8 3v4 M16 3v4 M4 10h16',
  clock: 'M12 3a9 9 0 1 0 .01 0 M12 7v5l3 2',
  search: 'M18 18l4 4 M18 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0',
  pin: 'M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0z M14 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
  route:
    'M6 7a3 3 0 1 0 0-6 3 3 0 0 0 0 6 M18 23a3 3 0 1 0 0-6 3 3 0 0 0 0 6 M6 8v3a3 3 0 0 0 3 3h6a3 3 0 0 1 3 3',
  money: 'M3 6h18v12H3z M14.5 12a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0 M6 9h1 M17 15h1',
  check: 'm5 12 4 4L19 6',
  trend: 'm3 16 6-6 4 4 7-9 M15 5h5v5',
  box: 'm3 7 9-4 9 4v10l-9 4-9-4z M3 7l9 4 9-4 M12 11v10',
  list: 'M4 6h2 M9 6h11 M4 12h2 M9 12h11 M4 18h2 M9 18h11',
  print: 'M7 8V3h10v5 M7 17H4V9h16v8h-3 M7 14h10v7H7z M17 11h1',
  edit: 'm4 16 11-11 4 4L8 20l-5 1z M13 7l4 4',
  building: 'M5 21V5l10-2v18 M3 21h18 M15 9h5v12 M8 8h1 M11 7h1 M8 12h1 M11 11h1 M8 16h1',
  back: 'M19 12H5 m6 6-6-6 6-6',
  bars: 'M4 20h16 M7 16v-5 M12 16V5 M17 16V9',
  flag: 'M5 21V4c4-3 8 3 14 0v10c-6 3-10-3-14 0',
  swap: 'm4 8 3-3 3 3 M7 5v13 M20 16l-3 3-3-3 M17 19V6',
} as const;
export type IconName = keyof typeof symbols;
export function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={symbols[name]} />
    </svg>
  );
}
export function Brand() {
  return (
    <div className="brand">
      <span className="brand-mark">
        <i />
        <i />
      </span>
      <span>
        ostoich<span className="brand-sub">LOGÍSTICA</span>
      </span>
    </div>
  );
}
export const stateLabel: Record<QuoteStatus, string> = {
  pending: 'Pendiente',
  accepted: 'Aceptada',
  declined: 'Rechazada',
};
export function Pill({ value }: { value: QuoteStatus }) {
  return (
    <span className={'pill ' + value}>
      <i />
      {stateLabel[value]}
    </span>
  );
}
const ars = new Intl.NumberFormat('es-AR', {
  style: 'currency',
  currency: 'ARS',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});
export const money = (value: number) => ars.format(value);
export const amount = (value: number) => value.toLocaleString('es-AR');
export const code = (n: number) => 'CT-' + String(n).padStart(4, '0');
export const day = (s: string) =>
  new Intl.DateTimeFormat('es-AR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'America/Argentina/Buenos_Aires',
  }).format(new Date(s.length === 10 ? s + 'T15:00:00Z' : s));
export const dateKey = (s?: string) =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Argentina/Buenos_Aires' }).format(
    s ? new Date(s) : new Date(),
  );
export const duration = (n: number) =>
  Math.floor(n / 60) + ' h ' + String(n % 60).padStart(2, '0') + ' min';
export const initials = (s: string) =>
  s
    .split(' ')
    .slice(0, 2)
    .map((x) => x[0])
    .join('')
    .toUpperCase();
export const normalized = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
export const monthName = (s: string) =>
  new Intl.DateTimeFormat('es-AR', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(s + '-15T12:00:00Z'),
  );
export async function api<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const base = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '');
  const response = await fetch(base + '/' + path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error('La API no respondió. Revisá que el servidor esté encendido.');
  }
  if (!response.ok) throw new Error(data.message || 'No se pudo completar la operación.');
  return data as T;
}
export function MonthPicker({ value, change }: { value: string; change: (m: string) => void }) {
  return (
    <label className="period">
      <Icon name="calendar" size={16} />
      <span>{monthName(value)}</span>
      <Icon name="down" size={14} />
      <input
        aria-label="Mes del informe"
        type="month"
        value={value}
        onChange={(e) => {
          if (e.target.value) change(e.target.value);
        }}
      />
    </label>
  );
}
export function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="empty">
      <Icon name="list" size={25} />
      <p>{children}</p>
    </div>
  );
}
export function Notice({ text }: { text: string }) {
  return text ? (
    <div className="notice" role="alert">
      {text}
    </div>
  ) : null;
}
export function Modal({
  title,
  close,
  children,
  wide = false,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    const active = document.activeElement as HTMLElement | null;
    el.showModal();
    return () => {
      el.close();
      active?.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={wide ? 'dialog wide' : 'dialog'}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) {
          const r = ref.current!.getBoundingClientRect();
          if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
            close();
        }
      }}
    >
      <header className="dialog-head">
        <h2>{title}</h2>
        <button type="button" className="icon-btn" onClick={close} aria-label="Cerrar">
          <Icon name="cross" />
        </button>
      </header>
      {children}
    </dialog>
  );
}
export function SearchBox({
  value,
  onChange,
  label,
}: {
  value: string;
  onChange: (s: string) => void;
  label: string;
}) {
  return (
    <label className="search">
      <Icon name="search" size={17} />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={label}
        aria-label={label}
      />
    </label>
  );
}
