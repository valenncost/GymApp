/**
 * Sesion de entrenamiento en curso.
 *
 * Vive en IndexedDB, no en memoria: si se cierra la app, se corta la
 * pantalla o se muere la señal en el medio de la serie 4, al volver esta
 * todo. Cada cambio se guarda local y se encola para subir.
 */

import { useSyncExternalStore } from 'react';
import { guardarCache, leerCache, borrarCache, purgarCola } from './local';
import { mutar } from './sync';
import { uuid } from './formato';
import { hoy } from './fechas';
import type { EjercicioDeRutina, Ejercicio, Serie, Sesion } from './tipos';

const CLAVE = 'sesion_activa';

export interface EstadoSesion {
  sesion: Sesion;
  /** Copia de los ejercicios de la rutina: se puede reordenar o cambiar. */
  ejercicios: EjercicioDeRutina[];
  series: Serie[];
  indice: number;
}

let estado: EstadoSesion | null = null;
let listo = false;
const escuchas = new Set<() => void>();

function avisar() {
  for (const fn of escuchas) fn();
}

async function persistir() {
  if (estado) await guardarCache(CLAVE, estado);
  else await borrarCache(CLAVE);
}

function poner(nuevo: EstadoSesion | null) {
  estado = nuevo;
  avisar();
  void persistir();
}

/** Se llama una vez al arrancar la app. */
export async function restaurarSesion(): Promise<void> {
  if (listo) return;
  try {
    estado = await leerCache<EstadoSesion>(CLAVE);
  } finally {
    listo = true;
    avisar();
  }
}

function suscribir(fn: () => void) {
  escuchas.add(fn);
  return () => escuchas.delete(fn);
}

export function useSesionActiva(): EstadoSesion | null {
  return useSyncExternalStore(suscribir, () => estado, () => null);
}

/** false mientras todavia se esta leyendo IndexedDB al arrancar. */
export function useSesionRestaurada(): boolean {
  return useSyncExternalStore(suscribir, () => listo, () => true);
}

export function sesionActiva(): EstadoSesion | null {
  return estado;
}

// ------------------------------------------------------------- acciones

export async function iniciarSesion(
  userId: string,
  rutinaId: string | null,
  ejercicios: EjercicioDeRutina[],
): Promise<EstadoSesion> {
  const sesion: Sesion = {
    id: uuid(),
    user_id: userId,
    rutina_id: rutinaId,
    fecha: hoy(),
    inicio: new Date().toISOString(),
    fin: null,
    notas: null,
  };
  // La sesion se sube primero: las series dependen de ella.
  await mutar({ tabla: 'sesiones', op: 'upsert', fila: { ...sesion } });
  const nuevo: EstadoSesion = { sesion, ejercicios, series: [], indice: 0 };
  poner(nuevo);
  return nuevo;
}

export async function agregarSerie(datos: {
  ejercicio_id: string;
  peso_kg: number;
  reps: number;
  rir: number | null;
}): Promise<Serie> {
  if (!estado) throw new Error('No hay ninguna sesión abierta');
  const numero =
    estado.series.filter((s) => s.ejercicio_id === datos.ejercicio_id).length + 1;
  const nota = notaDe(datos.ejercicio_id);
  const serie: Serie = {
    id: uuid(),
    sesion_id: estado.sesion.id,
    ejercicio_id: datos.ejercicio_id,
    numero,
    peso_kg: datos.peso_kg,
    reps: datos.reps,
    rir: datos.rir,
    nota,
    created_at: new Date().toISOString(),
  };
  poner({ ...estado, series: [...estado.series, serie] });
  await mutar({ tabla: 'series', op: 'upsert', fila: { ...serie } });
  return serie;
}

export async function editarSerie(id: string, cambios: Partial<Serie>): Promise<void> {
  if (!estado) return;
  const serie = estado.series.find((s) => s.id === id);
  if (!serie) return;
  const actualizada = { ...serie, ...cambios };
  poner({
    ...estado,
    series: estado.series.map((s) => (s.id === id ? actualizada : s)),
  });
  await mutar({ tabla: 'series', op: 'upsert', fila: { ...actualizada } });
}

export async function borrarSerie(id: string): Promise<void> {
  if (!estado) return;
  const previas = estado.series;
  const contador = new Map<string, number>();
  // Renumerar para que no queden huecos: la serie 3 pasa a ser la 2.
  const quedan = previas
    .filter((s) => s.id !== id)
    .map((s) => {
      const n = (contador.get(s.ejercicio_id) ?? 0) + 1;
      contador.set(s.ejercicio_id, n);
      return s.numero === n ? s : { ...s, numero: n };
    });

  poner({ ...estado, series: quedan });
  await mutar({ tabla: 'series', op: 'borrar', id });
  for (const s of quedan) {
    if (previas.some((p) => p.id === s.id && p.numero !== s.numero)) {
      await mutar({ tabla: 'series', op: 'upsert', fila: { ...s } });
    }
  }
}

/** La nota es del ejercicio dentro de la sesion: va en todas sus series. */
export function notaDe(ejercicioId: string): string | null {
  const delEjercicio = estado?.series.filter((s) => s.ejercicio_id === ejercicioId) ?? [];
  return delEjercicio[delEjercicio.length - 1]?.nota ?? null;
}

export async function ponerNota(ejercicioId: string, texto: string): Promise<void> {
  if (!estado) return;
  const nota = texto.trim() === '' ? null : texto;
  const series = estado.series.map((s) =>
    s.ejercicio_id === ejercicioId ? { ...s, nota } : s,
  );
  poner({ ...estado, series });
  for (const s of series.filter((x) => x.ejercicio_id === ejercicioId)) {
    await mutar({ tabla: 'series', op: 'upsert', fila: { ...s } });
  }
}

export function irA(indice: number): void {
  if (!estado) return;
  const i = Math.min(Math.max(0, indice), estado.ejercicios.length - 1);
  poner({ ...estado, indice: i });
}

/**
 * Cambia el ejercicio de la posicion por otro. Las series ya cargadas
 * conservan su ejercicio_id original, asi que el historial queda intacto.
 */
export function reemplazarEjercicio(indice: number, ejercicio: Ejercicio): void {
  if (!estado) return;
  const actual = estado.ejercicios[indice];
  if (!actual) return;
  const ejercicios = [...estado.ejercicios];
  ejercicios[indice] = { ...actual, ejercicio_id: ejercicio.id, ejercicio };
  poner({ ...estado, ejercicios });
}

/** Suma un ejercicio suelto a la sesion, sin tocar la rutina. */
export function agregarEjercicioSuelto(ejercicio: Ejercicio): void {
  if (!estado) return;
  const suelto: EjercicioDeRutina = {
    id: uuid(),
    rutina_id: estado.sesion.rutina_id ?? '',
    ejercicio_id: ejercicio.id,
    orden: estado.ejercicios.length,
    series_objetivo: 3,
    reps_min: 8,
    reps_max: 12,
    descanso_seg: null,
    ejercicio,
  };
  poner({
    ...estado,
    ejercicios: [...estado.ejercicios, suelto],
    indice: estado.ejercicios.length,
  });
}

export async function terminarSesion(notas?: string): Promise<Sesion | null> {
  if (!estado) return null;
  const cerrada: Sesion = {
    ...estado.sesion,
    fin: new Date().toISOString(),
    notas: notas?.trim() || null,
  };
  await mutar({ tabla: 'sesiones', op: 'upsert', fila: { ...cerrada } });
  poner(null);
  return cerrada;
}

/** Tira la sesion sin guardarla (tambien borra las series ya subidas). */
export async function descartarSesion(): Promise<void> {
  if (!estado) return;
  const id = estado.sesion.id;
  const series = new Set(estado.series.map((s) => s.id));
  poner(null);

  // Lo que todavia no se subio de esta sesion ya no tiene sentido: si se
  // subiera despues del borrado, fallaria por la clave foranea.
  await purgarCola((m) => {
    if (m.tabla === 'sesiones') return m.id === id || m.fila?.id === id;
    if (m.tabla === 'series') {
      return m.fila?.sesion_id === id || (m.id !== undefined && series.has(m.id));
    }
    return false;
  });

  await mutar({ tabla: 'sesiones', op: 'borrar', id });
}
