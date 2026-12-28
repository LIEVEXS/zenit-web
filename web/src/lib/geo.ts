// Círculo de zona de cada propiedad para el mapa. La dirección exacta nunca llega aquí: el panel la guarda aparte,
// cerrada, y solo escribe en la ficha el centro del círculo, ya movido al azar (studio/components/Direccion.tsx).
// Con dirección puesta: círculo de 250 m que contiene la casa. Sin ella, solo se sabe la calle, la zona o el municipio,
// y el círculo solo señala la zona (tamaños de Rafa, 28/12/2026): el texto de la ficha dice que es aproximada.
import zonas from '../data/zonas.json';
import type { Propiedad } from './types';

type LL = [number, number];
const Z = zonas as unknown as { ref: Record<string, LL | null>; zona: Record<string, LL | null>; municipio: Record<string, LL | null> };
export const RADIO = 250;

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
/** Las que comparten zona se separan un poco para que no caigan una encima de otra. */
function separa(b: LL, ref: string): LL {
  const h = hash(ref), ang = ((h % 360) * Math.PI) / 180, d = 60 + ((h >>> 9) % 140);
  return [+(b[0] + (d * Math.cos(ang)) / 111_320).toFixed(4), +(b[1] + (d * Math.sin(ang)) / (111_320 * Math.cos((b[0] * Math.PI) / 180))).toFixed(4)];
}
export function zonaMapa(p: Pick<Propiedad, 'ref' | 'lugar' | 'municipio' | 'ubicacion'>): { coords: LL | null; radio: number } {
  const u = p.ubicacion;
  if (u && Number.isFinite(u.lat) && Number.isFinite(u.lng)) return { coords: [u.lat, u.lng], radio: RADIO };
  const lugar = p.lugar?.trim(), municipio = p.municipio?.trim();
  const [base, radio] = Z.ref[p.ref] ? [Z.ref[p.ref], 167] : lugar !== municipio && Z.zona[lugar] ? [Z.zona[lugar], 267] : [Z.municipio[municipio] ?? null, 500];
  return { coords: base ? separa(base, p.ref) : null, radio };
}
