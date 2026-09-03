/**
 * Sincronizacion con Supabase.
 *
 * Regla de oro: la interfaz nunca espera al servidor. Todo lo que se
 * escribe va a la cola de IndexedDB y se sube despues, en orden. Los ids
 * los genera el cliente (uuid v4), asi que reintentar un upsert es
 * idempotente: si ya llego, se pisa con lo mismo.
 *
 * El orden importa: una sesion tiene que existir antes que sus series
 * (clave foranea). Por eso la cola se procesa en orden estricto y se
 * frena en el primer error de red.
 */

import { supabase } from './supabase';
import {
  encolar,
  pendientes,
  sacarDeCola,
  marcarIntento,
  contarPendientes,
  type Mutacion,
} from './local';

const MAX_INTENTOS = 5;

type Escucha = (pendientes: number) => void;
const escuchas = new Set<Escucha>();
let sincronizando = false;
let reintentoProgramado: ReturnType<typeof setTimeout> | null = null;

export function alCambiarPendientes(fn: Escucha): () => void {
  escuchas.add(fn);
  void contarPendientes().then(fn);
  return () => escuchas.delete(fn);
}

async function avisar() {
  const n = await contarPendientes();
  for (const fn of escuchas) fn(n);
}

/**
 * Encola la mutacion y dispara un intento de subida sin bloquear.
 * Si el telefono no tiene IndexedDB, va derecho al servidor: es peor
 * experiencia, pero nunca se pierde una serie en silencio.
 */
export async function mutar(m: Mutacion): Promise<void> {
  try {
    await encolar(m);
  } catch (e) {
    console.warn('[sync] no pude encolar, mando directo', e);
    const error = await aplicar(m);
    if (error) throw new Error(error.message);
    return;
  }
  await avisar();
  void sincronizar();
}

/**
 * Sube todo lo pendiente. Devuelve true si la cola quedo vacia.
 * Se puede llamar de más: si ya hay una corrida en curso, no hace nada.
 */
export async function sincronizar(): Promise<boolean> {
  if (sincronizando) return false;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return false;

  sincronizando = true;
  try {
    const cola = await pendientes();
    for (const m of cola) {
      const error = await aplicar(m);
      if (!error) {
        await sacarDeCola(m.clave);
        continue;
      }
      if (esDeRed(error)) {
        // Sin red: frenamos y conservamos el orden para el proximo intento.
        programarReintento();
        return false;
      }
      // Error del servidor (validacion, permisos). Reintentamos unas
      // cuantas veces por si es transitorio y despues lo descartamos
      // para no trabar la cola entera.
      if (m.intentos + 1 >= MAX_INTENTOS) {
        console.error('[sync] descarto una mutacion despues de varios intentos', m, error);
        await sacarDeCola(m.clave);
      } else {
        await marcarIntento(m, error.message);
        programarReintento();
        return false;
      }
    }
    return true;
  } finally {
    sincronizando = false;
    await avisar();
  }
}

async function aplicar(m: Mutacion): Promise<{ message: string } | null> {
  try {
    if (m.op === 'borrar') {
      const { error } = await supabase.from(m.tabla).delete().eq('id', m.id!);
      return error ?? null;
    }
    const { error } = await supabase
      .from(m.tabla)
      .upsert(m.fila!, m.onConflict ? { onConflict: m.onConflict } : undefined);
    return error ?? null;
  } catch (e) {
    return { message: e instanceof Error ? e.message : String(e) };
  }
}

/** Distingue "no hay señal" de "el servidor rechazo el dato". */
function esDeRed(error: { message: string; code?: string }): boolean {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return true;
  const m = error.message.toLowerCase();
  return (
    m.includes('failed to fetch') ||
    m.includes('networkerror') ||
    m.includes('network request failed') ||
    m.includes('load failed') ||
    m.includes('timeout') ||
    m.includes('fetch failed')
  );
}

function programarReintento(demora = 15_000) {
  if (reintentoProgramado) return;
  reintentoProgramado = setTimeout(() => {
    reintentoProgramado = null;
    void sincronizar();
  }, demora);
}

/** Se engancha una sola vez, al arrancar la app. */
export function engancharSincronizacion(): () => void {
  const alVolver = () => void sincronizar();
  const alVerse = () => {
    if (document.visibilityState === 'visible') void sincronizar();
  };
  window.addEventListener('online', alVolver);
  document.addEventListener('visibilitychange', alVerse);
  void sincronizar();
  return () => {
    window.removeEventListener('online', alVolver);
    document.removeEventListener('visibilitychange', alVerse);
  };
}
