/**
 * Consultas a Supabase. Todo lo que se lee pasa por acá para que quede
 * una copia en IndexedDB: en el gimnasio no hay señal y la app tiene que
 * abrir igual.
 */

import { supabase } from './supabase';
import { contarPendientes, guardarCache, leerCache } from './local';
import { mutar } from './sync';
import { uuid } from './formato';
import type {
  Alimento,
  Ejercicio,
  EjercicioDeRutina,
  Macros,
  Momento,
  RecordEjercicio,
  RegistroComida,
  RegistroDiario,
  Rutina,
  RutinaEjercicio,
  Serie,
  Sesion,
  UltimoPeso,
} from './tipos';

/** Corre la consulta y, si anda, deja copia local. Si falla, usa la copia. */
async function conCopia<T>(clave: string, consulta: () => Promise<T>): Promise<T> {
  try {
    const datos = await consulta();
    void guardarCache(clave, datos);
    return datos;
  } catch (e) {
    const copia = await leerCache<T>(clave);
    if (copia !== null) return copia;
    throw e;
  }
}

/**
 * Corta si Supabase devolvio error y castea la fila al tipo nuestro.
 * Los tipos generados por PostgREST no distinguen bien las relaciones
 * uno-a-muchos, asi que mandamos los nuestros (src/lib/tipos.ts).
 */
function revisar<T>(res: { data: unknown; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

// ------------------------------------------------------------- catalogo

export function traerEjercicios(): Promise<Ejercicio[]> {
  return conCopia('ejercicios', async () =>
    revisar(
      await supabase
        .from('ejercicios')
        .select('id, nombre, grupo_muscular, equipamiento, imagen_url, user_id')
        .order('nombre'),
    ),
  );
}

export function traerAlimentos(): Promise<Alimento[]> {
  return conCopia('alimentos', async () =>
    revisar(await supabase.from('alimentos').select('*').order('nombre')),
  );
}

export async function crearAlimento(
  userId: string,
  datos: Omit<Alimento, 'id' | 'user_id'>,
): Promise<Alimento> {
  const fila: Alimento = { ...datos, id: uuid(), user_id: userId };
  await mutar({ tabla: 'alimentos', op: 'upsert', fila: { ...fila } });
  const copia = (await leerCache<Alimento[]>('alimentos')) ?? [];
  await guardarCache('alimentos', [...copia, fila].sort((a, b) => a.nombre.localeCompare(b.nombre)));
  return fila;
}

export async function crearEjercicio(
  userId: string,
  datos: Pick<Ejercicio, 'nombre' | 'grupo_muscular' | 'equipamiento'>,
): Promise<Ejercicio> {
  const fila: Ejercicio = { ...datos, id: uuid(), imagen_url: null, user_id: userId };
  await mutar({ tabla: 'ejercicios', op: 'upsert', fila: { ...fila } });
  const copia = (await leerCache<Ejercicio[]>('ejercicios')) ?? [];
  await guardarCache(
    'ejercicios',
    [...copia, fila].sort((a, b) => a.nombre.localeCompare(b.nombre)),
  );
  return fila;
}

// -------------------------------------------------------------- rutinas

export interface RutinaCompleta extends Rutina {
  ejercicios: EjercicioDeRutina[];
}

export function traerRutinas(): Promise<RutinaCompleta[]> {
  return conCopia('rutinas', async () => {
    const rutinas = revisar<Rutina[]>(
      await supabase.from('rutinas').select('*').order('orden'),
    );
    if (rutinas.length === 0) return [];

    const filas = revisar<(RutinaEjercicio & { ejercicio: Ejercicio })[]>(
      await supabase
        .from('rutina_ejercicios')
        .select('*, ejercicio:ejercicios(*)')
        .in(
          'rutina_id',
          rutinas.map((r) => r.id),
        )
        .order('orden'),
    );

    return rutinas.map((r) => ({
      ...r,
      ejercicios: filas.filter((f) => f.rutina_id === r.id),
    }));
  });
}

export async function crearRutina(userId: string, nombre: string, orden: number) {
  const fila: Rutina = { id: uuid(), user_id: userId, nombre, orden };
  await mutar({ tabla: 'rutinas', op: 'upsert', fila: { ...fila } });
  return fila;
}

export async function renombrarRutina(id: string, nombre: string) {
  await mutar({ tabla: 'rutinas', op: 'upsert', fila: { id, nombre } });
}

export async function borrarRutina(id: string) {
  await mutar({ tabla: 'rutinas', op: 'borrar', id });
}

export async function guardarEjercicioDeRutina(fila: RutinaEjercicio) {
  await mutar({ tabla: 'rutina_ejercicios', op: 'upsert', fila: { ...fila } });
}

export async function quitarEjercicioDeRutina(id: string) {
  await mutar({ tabla: 'rutina_ejercicios', op: 'borrar', id });
}

// ------------------------------------------------- pesos previos y records

export function traerUltimosPesos(): Promise<Record<string, UltimoPeso>> {
  return conCopia('ultimos_pesos', async () => {
    const filas = revisar<UltimoPeso[]>(
      await supabase.from('ultimos_pesos').select('ejercicio_id, peso_kg, reps, fecha'),
    );
    return Object.fromEntries(filas.map((f) => [f.ejercicio_id, f]));
  });
}

export function traerRecords(): Promise<Record<string, RecordEjercicio>> {
  return conCopia('records', async () => {
    const filas = revisar<RecordEjercicio[]>(
      await supabase.from('records_ejercicio').select('ejercicio_id, peso_max, e1rm_max'),
    );
    return Object.fromEntries(filas.map((f) => [f.ejercicio_id, f]));
  });
}

// ------------------------------------------------------------- sesiones

export interface SesionConSeries extends Sesion {
  series: Serie[];
}

export function traerSesiones(desde: string): Promise<SesionConSeries[]> {
  return conCopia(`sesiones:${desde}`, async () =>
    revisar<SesionConSeries[]>(
      await supabase
        .from('sesiones')
        .select('*, series(*)')
        .gte('fecha', desde)
        .order('fecha', { ascending: false }),
    ),
  );
}

/** Historial de un ejercicio: una entrada por sesion, con la mejor serie. */
export interface PuntoProgresion {
  fecha: string;
  peso_max: number;
  reps: number;
  volumen: number;
}

export async function traerProgresion(ejercicioId: string): Promise<PuntoProgresion[]> {
  return conCopia(`progresion:${ejercicioId}`, async () => {
    type Fila = {
      peso_kg: number;
      reps: number;
      // PostgREST devuelve objeto en las relaciones uno-a-muchos, pero
      // segun la version puede venir como array de uno.
      sesion: { fecha: string } | { fecha: string }[] | null;
    };
    const filas = revisar<Fila[]>(
      await supabase
        .from('series')
        .select('peso_kg, reps, sesion:sesiones(fecha)')
        .eq('ejercicio_id', ejercicioId)
        .order('created_at'),
    );

    const porFecha = new Map<string, PuntoProgresion>();
    for (const f of filas) {
      const sesion = Array.isArray(f.sesion) ? f.sesion[0] : f.sesion;
      const fecha = sesion?.fecha;
      if (!fecha) continue;
      const punto = porFecha.get(fecha) ?? { fecha, peso_max: 0, reps: 0, volumen: 0 };
      punto.volumen += Number(f.peso_kg) * f.reps;
      if (Number(f.peso_kg) > punto.peso_max) {
        punto.peso_max = Number(f.peso_kg);
        punto.reps = f.reps;
      }
      porFecha.set(fecha, punto);
    }
    return [...porFecha.values()].sort((a, b) => a.fecha.localeCompare(b.fecha));
  });
}

// ------------------------------------------------------- registro diario

export function claveRegistro(fecha: string) {
  return `registro:${fecha}`;
}

export function registroVacio(userId: string, fecha: string): RegistroDiario {
  return {
    user_id: userId,
    fecha,
    agua_ml: 0,
    creatina_g: 0,
    creatina_hora: null,
    proteina_scoops: 0,
    peso_corporal_kg: null,
  };
}

export async function traerRegistroDiario(
  userId: string,
  fecha: string,
): Promise<RegistroDiario> {
  const clave = claveRegistro(fecha);
  try {
    const fila = revisar<RegistroDiario | null>(
      await supabase
        .from('registros_diarios')
        .select('*')
        .eq('fecha', fecha)
        .maybeSingle(),
    );
    // Si quedan cosas sin subir, lo local manda: el servidor todavia no
    // las vio y traer su version borraria los vasos de agua de recien.
    const local = await leerCache<RegistroDiario>(clave);
    const hayPendientes = (await contarPendientes()) > 0;
    const valor =
      (hayPendientes ? local : null) ?? fila ?? local ?? registroVacio(userId, fecha);
    void guardarCache(clave, valor);
    return valor;
  } catch {
    return (await leerCache<RegistroDiario>(clave)) ?? registroVacio(userId, fecha);
  }
}

/** Guarda el registro del dia. Es un upsert por (user_id, fecha). */
export async function guardarRegistroDiario(registro: RegistroDiario): Promise<void> {
  await guardarCache(claveRegistro(registro.fecha), registro);
  // Sin `id`: la unicidad es (user_id, fecha) y la resuelve la base.
  const { id: _id, ...fila } = registro;
  await mutar({
    tabla: 'registros_diarios',
    op: 'upsert',
    fila,
    onConflict: 'user_id,fecha',
  });
}

export function traerRegistrosDiarios(desde: string): Promise<RegistroDiario[]> {
  return conCopia(`registros_diarios:${desde}`, async () =>
    revisar<RegistroDiario[]>(
      await supabase
        .from('registros_diarios')
        .select('*')
        .gte('fecha', desde)
        .order('fecha'),
    ),
  );
}

// -------------------------------------------------------------- comidas

export interface ComidaDelDia extends RegistroComida {
  alimento: Alimento;
}

export function traerComidas(fecha: string): Promise<ComidaDelDia[]> {
  return conCopia(`comidas:${fecha}`, async () =>
    revisar<ComidaDelDia[]>(
      await supabase
        .from('registros_comida')
        .select('*, alimento:alimentos(*)')
        .eq('fecha', fecha)
        .order('created_at'),
    ),
  );
}

export async function agregarComida(
  userId: string,
  fecha: string,
  momento: Momento,
  alimento: Alimento,
  cantidad: number,
): Promise<ComidaDelDia> {
  const fila: RegistroComida = {
    id: uuid(),
    user_id: userId,
    fecha,
    momento,
    alimento_id: alimento.id,
    cantidad,
  };
  await mutar({ tabla: 'registros_comida', op: 'upsert', fila: { ...fila } });
  const item: ComidaDelDia = { ...fila, alimento };
  const copia = (await leerCache<ComidaDelDia[]>(`comidas:${fecha}`)) ?? [];
  await guardarCache(`comidas:${fecha}`, [...copia, item]);
  return item;
}

export async function borrarComida(fecha: string, id: string): Promise<void> {
  await mutar({ tabla: 'registros_comida', op: 'borrar', id });
  const copia = (await leerCache<ComidaDelDia[]>(`comidas:${fecha}`)) ?? [];
  await guardarCache(
    `comidas:${fecha}`,
    copia.filter((c) => c.id !== id),
  );
}

export function sumarMacros(comidas: ComidaDelDia[]): Macros {
  return comidas.reduce<Macros>(
    (acc, c) => {
      const n = Number(c.cantidad);
      acc.kcal += c.alimento.kcal * n;
      acc.proteina_g += Number(c.alimento.proteina_g) * n;
      acc.carbos_g += Number(c.alimento.carbos_g) * n;
      acc.grasa_g += Number(c.alimento.grasa_g) * n;
      return acc;
    },
    { kcal: 0, proteina_g: 0, carbos_g: 0, grasa_g: 0 },
  );
}


/** Pisa la copia local de rutinas (para que editar ande sin señal). */
export async function actualizarCacheRutinas(rutinas: RutinaCompleta[]): Promise<void> {
  await guardarCache('rutinas', rutinas);
}
