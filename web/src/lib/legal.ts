// Aviso legal y privacidad (24/12/2026). El texto vive en el panel (Ajustes › Aviso legal) y los datos del titular en
// Ajustes › Empresa: aquí solo se pintan. Marcas del texto: {TITULAR}, {NIF}, {DOMICILIO}. Mientras falte un dato,
// sale un único hueco naranja en su sitio (en la práctica, el NIF, que lo pone el titular).
// Compatibilidad con la plantilla antigua (NOMBRE EMPRESA, CIF, DIRECCION) por si el panel aún la tiene.
import type { Ajustes } from './types';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const hueco = (s: string) => `<mark>[${s}]</mark>`;

export function pintaLegal(p: string, aj: Ajustes): string {
  const e = aj.empresa || ({} as Ajustes['empresa']);
  // El aviso de cookies guarda una cookie técnica: la frase del panel se corrige aquí hasta que se cambie allí.
  p = p.replace('Esta web no usa cookies propias ni cookies de análisis o publicidad, y no guarda nada en tu navegador.',
    'Esta web no usa cookies de análisis ni de publicidad. Guarda una cookie técnica propia, «zenit_aviso», cuando cierras el aviso de cookies: sirve para no volver a enseñártelo y dura 6 meses. Si marcas propiedades como favoritas, otra cookie propia, «zenit_fav», guarda sus referencias durante 6 meses para que las encuentres al volver; se borra al quitarlas.');
  let s = esc(p).replace(/\[PENDIENTE:[^\]]*\]/g, (m) => `<mark>${m}</mark>`); // huecos escritos en el panel
  s = s.replace(/\{TITULAR\}/g, e.nombreFiscal ? esc(e.nombreFiscal) : hueco('PENDIENTE: titular'));
  s = s.replace(/\{NIF\}/g, e.cif ? esc(e.cif) : hueco('PENDIENTE: NIF'));
  s = s.replace(/\{DOMICILIO\}/g, e.direccionFiscal ? esc(e.direccionFiscal) : hueco('PENDIENTE: domicilio'));
  s = s.replace(/NOMBRE EMPRESA\.?/g, e.nombreFiscal ? esc(e.nombreFiscal) : hueco('nombre de la empresa'));
  s = s.replace(/CIF número CIF/g, 'CIF número ' + (e.cif ? esc(e.cif) : hueco('CIF')));
  s = s.replace(/DIRECCION/g, e.direccionFiscal ? esc(e.direccionFiscal) : hueco('dirección'));
  s = s.replace(/\bEMPRESA\b\.?/g, e.nombreFiscal ? esc(e.nombreFiscal) : hueco('empresa'));
  return s;
}
export const esTitulo = (p: string) => /^\d+\.-/.test(p);
/** Secciones de privacidad y cookies: de «3.-» hasta antes de «5.-». */
export function tramoPrivacidad(lineas: string[]): string[] {
  const i = lineas.findIndex((p) => /^3\.-/.test(p)), j = lineas.findIndex((p) => /^5\.-/.test(p));
  return i < 0 ? [] : lineas.slice(i, j > i ? j : undefined);
}
export const legalCompleto = (aj: Ajustes) => !!(aj.empresa?.nombreFiscal && aj.empresa?.cif && aj.empresa?.direccionFiscal);
