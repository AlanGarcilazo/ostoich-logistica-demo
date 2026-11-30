import type { City, FreightRoute, Position, Tariff } from './types.ts';

export const cities: City[] = [
  { id: 'bue', name: 'Buenos Aires', province: 'CABA', position: [-58.3816, -34.6037] },
  { id: 'ros', name: 'Rosario', province: 'Santa Fe', position: [-60.6393, -32.9468] },
  { id: 'cor', name: 'Córdoba', province: 'Córdoba', position: [-64.1811, -31.4135] },
  { id: 'mdp', name: 'Mar del Plata', province: 'Buenos Aires', position: [-57.5426, -38.0055] },
  { id: 'sfe', name: 'Santa Fe', province: 'Santa Fe', position: [-60.7009, -31.6333] },
  { id: 'men', name: 'Mendoza', province: 'Mendoza', position: [-68.8458, -32.8895] },
  { id: 'lpl', name: 'La Plata', province: 'Buenos Aires', position: [-57.9545, -34.9214] },
];
export const startingTariffs: Tariff[] = [
  { code: 'standard', name: 'Carga general', base: 32000, perKm: 560 },
  { code: 'express', name: 'Servicio expreso', base: 48000, perKm: 730 },
  { code: 'cold', name: 'Carga refrigerada', base: 65000, perKm: 880 },
];

type Road = [string, string, number, number, Position[]];
// Corridors used in the offline demo. Distances and travel times are estimates.
const roads: Road[] = [
  [
    'bue',
    'ros',
    300,
    230,
    [
      [-58.71, -34.45],
      [-59.03, -34.17],
      [-59.33, -33.91],
      [-59.88, -33.68],
      [-60.18, -33.49],
    ],
  ],
  [
    'ros',
    'cor',
    404,
    265,
    [
      [-60.89, -32.98],
      [-61.48, -32.81],
      [-62.08, -32.7],
      [-62.69, -32.47],
      [-63.24, -32.37],
      [-63.91, -31.72],
    ],
  ],
  [
    'ros',
    'sfe',
    171,
    125,
    [
      [-60.77, -32.72],
      [-60.94, -32.32],
      [-61.02, -31.96],
    ],
  ],
  [
    'bue',
    'lpl',
    58,
    65,
    [
      [-58.3, -34.68],
      [-58.18, -34.76],
      [-58.05, -34.81],
    ],
  ],
  [
    'bue',
    'mdp',
    415,
    295,
    [
      [-58.2, -34.77],
      [-58.06, -35.17],
      [-58.0, -35.58],
      [-57.67, -36.32],
      [-57.58, -37.1],
    ],
  ],
  [
    'lpl',
    'mdp',
    371,
    260,
    [
      [-58.05, -35.18],
      [-58.0, -35.58],
      [-57.67, -36.32],
      [-57.58, -37.1],
    ],
  ],
  [
    'sfe',
    'cor',
    360,
    255,
    [
      [-61.5, -31.45],
      [-62.1, -31.47],
      [-62.93, -31.41],
    ],
  ],
  [
    'cor',
    'men',
    655,
    490,
    [
      [-64.45, -31.72],
      [-65.0, -32.03],
      [-65.62, -32.42],
      [-66.34, -33.3],
      [-67.55, -33.47],
      [-68.39, -33.09],
    ],
  ],
  [
    'bue',
    'men',
    1050,
    730,
    [
      [-59.42, -34.65],
      [-60.95, -34.59],
      [-62.72, -34.28],
      [-65.04, -33.67],
      [-66.34, -33.3],
      [-68.39, -33.09],
    ],
  ],
];

export function referenceRoute(origin: City, destination: City): FreightRoute {
  const candidates = [{ id: origin.id, km: 0, minutes: 0, path: [origin.position] }];
  const visited = new Set<string>();
  while (candidates.length) {
    candidates.sort((a, b) => a.km - b.km);
    const next = candidates.shift()!;
    if (next.id === destination.id)
      return {
        origin,
        destination,
        source: 'reference',
        km: next.km,
        minutes: next.minutes,
        path: next.path,
      };
    if (visited.has(next.id)) continue;
    visited.add(next.id);
    for (const [a, b, km, minutes, points] of roads) {
      if (next.id !== a && next.id !== b) continue;
      const to = next.id === a ? b : a;
      if (visited.has(to)) continue;
      const city = cities.find((item) => item.id === to)!;
      const geometry = next.id === a ? points : [...points].reverse();
      candidates.push({
        id: to,
        km: next.km + km,
        minutes: next.minutes + minutes,
        path: [...next.path, ...geometry, city.position],
      });
    }
  }
  throw new Error('El corredor de referencia está incompleto.');
}

export type RouteStop = City | string;
export type RouteProvider = (origin: RouteStop, destination: RouteStop) => Promise<FreightRoute>;
