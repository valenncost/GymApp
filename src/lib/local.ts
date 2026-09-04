/**
 * Guardado local en IndexedDB. Es la fuente de verdad mientras no hay
 * red: todo lo que se escribe entra primero acá y despues se sincroniza
 * (ver sync.ts). Sin dependencias, IndexedDB pelado.
 *
 * Stores:
 *  - `cache`  clave/valor. Copias de lectura (perfil, rutinas, catalogo,
 *             ultimos pesos, records, sesion activa).
 *  - `cola`   mutaciones pendientes de subir, en orden de llegada.
 */

const NOMBRE_DB = 'gymapp';
const VERSION = 1;

export interface Mutacion {
  tabla: string;
  /** upsert manda la fila entera; borrar solo necesita el id. */
  op: 'upsert' | 'borrar';
  fila?: Record<string, unknown>;
  id?: string;
  /** Columnas de conflicto para el upsert (ej: 'user_id,fecha'). */
  onConflict?: string;
}

export interface MutacionEnCola extends Mutacion {
  clave: number;
  ts: number;
  intentos: number;
  ultimoError?: string;
}

let promesaDB: Promise<IDBDatabase> | null = null;
let sinAlmacen = false;

/** Si IndexedDB no anda, la app sigue: pierde el modo offline, nada mas. */
export function hayAlmacenLocal(): boolean {
  return !sinAlmacen;
}

const ESPERA_MAX = 3000;

function abrir(): Promise<IDBDatabase> {
  if (sinAlmacen) return Promise.reject(new Error('IndexedDB no disponible'));
  if (promesaDB) return promesaDB;

  promesaDB = new Promise((resolver, rechazar) => {
    if (typeof indexedDB === 'undefined') {
      rechazar(new Error('Este navegador no soporta IndexedDB'));
      return;
    }
    // Safari en navegacion privada y algunos webviews dejan la apertura
    // colgada para siempre. Con un corte, la app arranca igual.
    const corte = setTimeout(
      () => rechazar(new Error('IndexedDB no respondió a tiempo')),
      ESPERA_MAX,
    );
    const listo = (fn: () => void) => {
      clearTimeout(corte);
      fn();
    };

    let pedido: IDBOpenDBRequest;
    try {
      pedido = indexedDB.open(NOMBRE_DB, VERSION);
    } catch (e) {
      listo(() => rechazar(e instanceof Error ? e : new Error(String(e))));
      return;
    }
    pedido.onupgradeneeded = () => {
      const db = pedido.result;
      if (!db.objectStoreNames.contains('cache')) db.createObjectStore('cache');
      if (!db.objectStoreNames.contains('cola')) {
        db.createObjectStore('cola', { keyPath: 'clave', autoIncrement: true });
      }
    };
    pedido.onsuccess = () => listo(() => resolver(pedido.result));
    pedido.onerror = () => listo(() => rechazar(pedido.error));
    pedido.onblocked = () => listo(() => rechazar(new Error('IndexedDB bloqueada')));
  });

  // Un solo intento: si no abrio, no la volvemos a esperar en cada lectura.
  promesaDB.catch((e) => {
    console.warn('[local] sin guardado local:', e);
    sinAlmacen = true;
    promesaDB = null;
  });

  return promesaDB;
}

function conStore<T>(
  store: 'cache' | 'cola',
  modo: IDBTransactionMode,
  fn: (s: IDBObjectStore) => IDBRequest,
): Promise<T> {
  return abrir().then(
    (db) =>
      new Promise<T>((resolver, rechazar) => {
        const tx = db.transaction(store, modo);
        const pedido = fn(tx.objectStore(store));
        pedido.onsuccess = () => resolver(pedido.result as T);
        pedido.onerror = () => rechazar(pedido.error);
      }),
  );
}

// --------------------------------------------------------------- cache

export async function leerCache<T>(clave: string): Promise<T | null> {
  try {
    const v = await conStore<T | undefined>('cache', 'readonly', (s) => s.get(clave));
    return v ?? null;
  } catch {
    return null;
  }
}

export async function guardarCache(clave: string, valor: unknown): Promise<void> {
  try {
    await conStore('cache', 'readwrite', (s) => s.put(valor, clave));
  } catch {
    // Sin cache la app sigue andando: solo pierde el modo offline.
  }
}

export async function borrarCache(clave: string): Promise<void> {
  try {
    await conStore('cache', 'readwrite', (s) => s.delete(clave));
  } catch {
    /* ignorado a proposito */
  }
}

// ----------------------------------------------------------------- cola

/** Tira error si no hay almacen local: el que llama decide el plan B. */
export async function encolar(m: Mutacion): Promise<void> {
  await conStore('cola', 'readwrite', (s) => s.add({ ...m, ts: Date.now(), intentos: 0 }));
}

export async function pendientes(): Promise<MutacionEnCola[]> {
  try {
    const todas = await conStore<MutacionEnCola[]>('cola', 'readonly', (s) => s.getAll());
    return todas.sort((a, b) => a.clave - b.clave);
  } catch {
    return [];
  }
}

export async function contarPendientes(): Promise<number> {
  try {
    return await conStore<number>('cola', 'readonly', (s) => s.count());
  } catch {
    return 0;
  }
}

export async function sacarDeCola(clave: number): Promise<void> {
  await conStore('cola', 'readwrite', (s) => s.delete(clave));
}

/** Saca de la cola todo lo que cumpla el predicado. */
export async function purgarCola(
  cumple: (m: MutacionEnCola) => boolean,
): Promise<number> {
  const todas = await pendientes();
  const aBorrar = todas.filter(cumple);
  for (const m of aBorrar) await sacarDeCola(m.clave);
  return aBorrar.length;
}

export async function marcarIntento(m: MutacionEnCola, error: string): Promise<void> {
  await conStore('cola', 'readwrite', (s) =>
    s.put({ ...m, intentos: m.intentos + 1, ultimoError: error }),
  );
}
