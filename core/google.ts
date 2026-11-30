import { DomainError } from './errors.ts';
import { referenceRoute } from './routes.ts';
import type { RouteProvider, RouteStop } from './routes.ts';
import type { City, Position } from './types.ts';

function waypoint(stop: RouteStop) {
  if (typeof stop === 'string') return { address: stop };
  return { location: { latLng: { longitude: stop.position[0], latitude: stop.position[1] } } };
}
function resolvedStop(stop: RouteStop, position: Position): City {
  return typeof stop === 'string' ? { id: 'address', name: stop, province: '', position } : stop;
}

export function routing(key?: string): RouteProvider {
  if (!key)
    return async (a, b) => {
      if (typeof a === 'string' || typeof b === 'string')
        throw new DomainError(400, 'Elegí localidades del catálogo.');
      return referenceRoute(a, b);
    };
  return async (origin, destination) => {
    try {
      const response = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
        method: 'POST',
        signal: AbortSignal.timeout(10000),
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': key,
          'X-Goog-FieldMask': 'routes.distanceMeters,routes.duration,routes.polyline.geoJsonLinestring',
        },
        body: JSON.stringify({
          origin: waypoint(origin),
          destination: waypoint(destination),
          regionCode: 'AR',
          travelMode: 'DRIVE',
          routingPreference: 'TRAFFIC_UNAWARE',
          polylineEncoding: 'GEO_JSON_LINESTRING',
          polylineQuality: 'OVERVIEW',
        }),
      });
      if (!response.ok) throw new Error('upstream');
      const first = (await response.json()).routes?.[0];
      const seconds = Number(String(first?.duration).replace(/s$/, ''));
      const path = first?.polyline?.geoJsonLinestring?.coordinates;
      if (!first?.distanceMeters || !Number.isFinite(seconds) || !Array.isArray(path) || path.length < 2)
        throw new Error('incomplete');
      if (
        path.some(
          (point: unknown) =>
            !Array.isArray(point) ||
            point.length < 2 ||
            !Number.isFinite(point[0]) ||
            !Number.isFinite(point[1]),
        )
      )
        throw new Error('invalid coordinates');
      return {
        origin: resolvedStop(origin, path[0]),
        destination: resolvedStop(destination, path[path.length - 1]),
        source: 'google',
        km: Math.round(first.distanceMeters / 100) / 10,
        minutes: Math.ceil(seconds / 60),
        path: [path[0], path[path.length - 1]],
      };
    } catch {
      throw new DomainError(
        503,
        'Google Routes no pudo calcular el recorrido. Revisá la conexión o la configuración de la API.',
      );
    }
  };
}
