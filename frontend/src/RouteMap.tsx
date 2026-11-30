import { useEffect, useRef } from 'react';
import type { FreightRoute, Position } from '../../core/types';
import { cities, referenceRoute } from '../../core/routes';

const backdrop = [
  [0, 1],
  [1, 2],
  [1, 4],
  [0, 6],
  [0, 3],
  [2, 5],
  [4, 2],
  [0, 5],
].map(([a, b]) => referenceRoute(cities[a], cities[b]).path);

export function RouteMap({ route }: { route: FreightRoute }) {
  if (route.source === 'google') {
    const coordinates = ([lng, lat]: Position) => lat + ',' + lng;
    const query = new URLSearchParams({
      api: '1',
      origin: coordinates(route.origin.position),
      destination: coordinates(route.destination.position),
      travelmode: 'driving',
    });
    return (
      <a
        className="maps-link"
        href={'https://www.google.com/maps/dir/?' + query}
        target="_blank"
        rel="noreferrer"
      >
        Ver recorrido en Google Maps ↗
      </a>
    );
  }
  return <ReferenceDiagram route={route} />;
}
function ReferenceDiagram({ route }: { route: FreightRoute }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    function draw() {
      const width = canvas.clientWidth,
        height = canvas.clientHeight;
      if (!width || !height) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      const ctx = canvas.getContext('2d')!;
      ctx.scale(ratio, ratio);
      const path = route.path;
      const xs = path.map((p) => p[0]),
        ys = path.map((p) => p[1]);
      const west = Math.min(...xs),
        east = Math.max(...xs),
        south = Math.min(...ys),
        north = Math.max(...ys);
      const cx = (west + east) / 2,
        cy = (north + south) / 2;
      const lonScale = Math.cos((cy * Math.PI) / 180);
      const scale = Math.min(
        (width - 90) / Math.max(0.2, (east - west) * lonScale),
        (height - 48) / Math.max(0.2, north - south),
      );
      const project = ([x, y]: Position): Position => [
        width / 2 + (x - cx) * lonScale * scale,
        height / 2 - (y - cy) * scale,
      ];
      function line(points: Position[], color: string, thickness: number) {
        ctx.beginPath();
        points.forEach((p, i) => {
          const [x, y] = project(p);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.strokeStyle = color;
        ctx.lineWidth = thickness;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.stroke();
      }
      ctx.fillStyle = '#203e33';
      ctx.fillRect(0, 0, width, height);
      ctx.strokeStyle = '#2a493c';
      ctx.lineWidth = 0.8;
      for (let x = -height; x < width + height; x += 24) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + height * 0.4, height);
        ctx.stroke();
      }
      for (let y = -width; y < height + width; y += 25) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y - width * 0.3);
        ctx.stroke();
      }
      for (const road of backdrop) line(road, '#46634e', 2);
      line(path, '#153626', 7);
      line(path, '#c4ed82', 3);
      for (const [i, city] of [route.origin, route.destination].entries()) {
        const [x, y] = project(city.position);
        ctx.beginPath();
        ctx.arc(x, y, 10, 0, Math.PI * 2);
        ctx.fillStyle = '#c2ed8233';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(x, y, 5, 0, Math.PI * 2);
        ctx.fillStyle = i ? '#c4ed82' : '#f0f5e6';
        ctx.fill();
        ctx.strokeStyle = '#203e33';
        ctx.lineWidth = 2;
        ctx.stroke();
        const text = city.id.toUpperCase();
        ctx.font = 'bold 10px Roboto, Arial';
        const tx = Math.min(width - 36, Math.max(7, x + 9));
        ctx.fillStyle = '#17392d';
        ctx.fillRect(tx - 2, y - 13, 29, 14);
        ctx.fillStyle = '#e1eddc';
        ctx.fillText(text, tx, y - 3);
      }
    }
    const observer = new ResizeObserver(draw);
    observer.observe(canvas);
    draw();
    return () => observer.disconnect();
  }, [route]);
  return (
    <canvas
      className="route-map"
      ref={ref}
      role="img"
      aria-label={'Esquema del recorrido de ' + route.origin.name + ' a ' + route.destination.name}
    />
  );
}
