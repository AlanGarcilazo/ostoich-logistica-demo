export type QuoteStatus = 'pending' | 'accepted' | 'declined';
export type CashKind = 'income' | 'expense';
export type Position = [number, number];

export interface City {
  id: string;
  name: string;
  province: string;
  position: Position; // Longitude, latitude.
}
export interface Tariff {
  code: string;
  name: string;
  base: number;
  perKm: number;
}
export interface Client {
  id: string;
  name: string;
  contact: string;
  email: string;
  phone: string;
  createdAt: string;
}
export interface FreightRoute {
  origin: City;
  destination: City;
  km: number;
  minutes: number;
  source: 'reference' | 'google';
  path: Position[];
}
export interface Estimate {
  id: string;
  createdAt: string;
  route: FreightRoute;
  tariff: Tariff;
  distanceCharge: number;
  total: number;
}
export interface Quote {
  number: number;
  clientId: string;
  clientName: string;
  status: QuoteStatus;
  notes: string;
  createdAt: string;
  estimate: Estimate;
}
export interface Movement {
  id: string;
  kind: CashKind;
  concept: string;
  amount: number;
  date: string;
  quoteNumber: number | null;
  createdAt: string;
}
export interface Dashboard {
  clients: Client[];
  quotes: Quote[];
  movements: Movement[];
  tariffs: Tariff[];
  cities: City[];
  routeMode: 'reference' | 'google';
}
export interface Repository {
  clients(): Promise<Client[]>;
  saveClient(client: Client): Promise<void>;
  tariffs(): Promise<Tariff[]>;
  saveTariff(tariff: Tariff): Promise<void>;
  saveEstimate(estimate: Estimate): Promise<void>;
  estimate(id: string): Promise<Estimate | null>;
  quotes(): Promise<Quote[]>;
  quote(number: number): Promise<Quote | null>;
  quoteForEstimate(id: string): Promise<Quote | null>;
  insertQuote(data: Omit<Quote, 'number'>): Promise<Quote>;
  transition(number: number, status: QuoteStatus): Promise<boolean>;
  movements(): Promise<Movement[]>;
  insertMovement(movement: Movement): Promise<Movement>;
}
