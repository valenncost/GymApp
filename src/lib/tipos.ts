// Tipos de las filas de la base. Espejo de supabase/migrations/0001_schema.sql

export type Momento =
  | 'desayuno'
  | 'media_manana'
  | 'almuerzo'
  | 'merienda'
  | 'cena'
  | 'colacion';

export const MOMENTOS: { valor: Momento; etiqueta: string }[] = [
  { valor: 'desayuno', etiqueta: 'Desayuno' },
  { valor: 'media_manana', etiqueta: 'Media mañana' },
  { valor: 'almuerzo', etiqueta: 'Almuerzo' },
  { valor: 'merienda', etiqueta: 'Merienda' },
  { valor: 'cena', etiqueta: 'Cena' },
  { valor: 'colacion', etiqueta: 'Colación' },
];

export interface Perfil {
  id: string;
  nombre: string | null;
  altura_cm: number | null;
  meta_kcal: number;
  meta_proteina_g: number;
  meta_agua_ml: number;
  meta_creatina_g: number;
  descanso_seg: number;
  created_at?: string;
}

export interface Ejercicio {
  id: string;
  nombre: string;
  grupo_muscular: string | null;
  equipamiento: string | null;
  imagen_url: string | null;
  video_url?: string | null;
  user_id: string | null;
}

export interface Rutina {
  id: string;
  user_id: string;
  nombre: string;
  orden: number;
}

export interface RutinaEjercicio {
  id: string;
  rutina_id: string;
  ejercicio_id: string;
  orden: number;
  series_objetivo: number;
  reps_min: number;
  reps_max: number;
  descanso_seg: number | null;
}

/** Ejercicio de una rutina ya resuelto contra el catalogo. */
export interface EjercicioDeRutina extends RutinaEjercicio {
  ejercicio: Ejercicio;
}

export interface Sesion {
  id: string;
  user_id: string;
  rutina_id: string | null;
  fecha: string;
  inicio: string;
  fin: string | null;
  notas: string | null;
}

export interface Serie {
  id: string;
  sesion_id: string;
  ejercicio_id: string;
  numero: number;
  peso_kg: number;
  reps: number;
  rir: number | null;
  nota: string | null;
  created_at: string;
}

export interface Alimento {
  id: string;
  nombre: string;
  porcion_desc: string;
  kcal: number;
  proteina_g: number;
  carbos_g: number;
  grasa_g: number;
  user_id: string | null;
}

export interface RegistroComida {
  id: string;
  user_id: string;
  fecha: string;
  momento: Momento;
  alimento_id: string;
  cantidad: number;
}

export interface RegistroDiario {
  id?: string;
  user_id: string;
  fecha: string;
  agua_ml: number;
  creatina_g: number;
  creatina_hora: string | null;
  proteina_scoops: number;
  peso_corporal_kg: number | null;
}

export interface UltimoPeso {
  ejercicio_id: string;
  peso_kg: number;
  reps: number;
  fecha: string;
}

export interface RecordEjercicio {
  ejercicio_id: string;
  peso_max: number;
  e1rm_max: number;
}

/** Macros sumados de un dia o de un momento. */
export interface Macros {
  kcal: number;
  proteina_g: number;
  carbos_g: number;
  grasa_g: number;
}
