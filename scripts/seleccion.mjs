// Que ejercicios de Free Exercise DB entran al catalogo. Lo usan tanto
// el generador del seed como el que sube las imagenes, para que ambos
// trabajen exactamente sobre el mismo conjunto.

import { DESCARTADOS, EQUIPAMIENTO, NOMBRES } from './traducciones-ejercicios.mjs';

export const FUENTE_DATOS =
  'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/dist/exercises.json';
export const FUENTE_IMAGENES =
  'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises';

export async function bajarCatalogo() {
  const res = await fetch(FUENTE_DATOS);
  if (!res.ok) throw new Error(`no pude bajar el dataset: HTTP ${res.status}`);
  return res.json();
}

/** Solo gimnasio: maquinas, poleas, barra, mancuernas y barra Z. */
export function seleccionar(todos) {
  return todos
    .filter((e) => EQUIPAMIENTO[e.equipment] && e.category === 'strength')
    .filter((e) => !DESCARTADOS.has(e.name));
}

export function faltanTraducciones(elegidos) {
  return elegidos.filter((e) => !NOMBRES[e.name]).map((e) => e.name);
}
