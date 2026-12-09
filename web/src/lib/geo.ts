// Punto aproximado de cada propiedad para el mapa. Nunca se publica la casa exacta:
// se parte de la ubicación del panel (si la hay), de la calle o zona del anuncio, o del municipio,
// y se desplaza de forma fija (según la referencia) unos 150–350 m, y se redondea a ~100 m.
import zonas from '../data/zonas.json';
import type { Propiedad } from './types';

type LL = [number, number];
const Z = zonas as { ref: Record<string, LL | null>; zona: Record<string, LL | null>; municipio: Record<string, LL | null> };
const SANXENXO: LL = [42.401, -8.806];

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function coordsAprox(p: Pick<Propiedad, 'ref' | 'lugar' | 'municipio' | 'ubicacion'>): LL {
  const base: LL =
    (p.ubicacion && Number.isFinite(p.ubicacion.lat) && Number.isFinite(p.ubicacion.lng) ? [p.ubicacion.lat, p.ubicacion.lng] : null) ??
    Z.ref[p.ref] ?? Z.zona[p.lugar] ?? Z.municipio[p.municipio] ?? SANXENXO;
  const h = hash(p.ref);
  const ang = ((h % 360) * Math.PI) / 180;
  const dist = 150 + ((h >>> 9) % 200); // metros
  const dLat = (dist * Math.cos(ang)) / 111_320;
  const dLng = (dist * Math.sin(ang)) / (111_320 * Math.cos((base[0] * Math.PI) / 180));
  return [Math.round((base[0] + dLat) * 1000) / 1000, Math.round((base[1] + dLng) * 1000) / 1000];
}
