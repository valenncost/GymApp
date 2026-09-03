import type { Ejercicio } from './tipos';

// `imagen_url` guarda la ruta relativa dentro del bucket (por ejemplo
// "Barbell_Curl/0.jpg"). Se resuelve contra Supabase Storage y, si el
// bucket todavia no se cargo, contra el CDN de Free Exercise DB.
const BASE = (import.meta.env.VITE_IMAGENES_BASE ?? '').replace(/\/$/, '');
const RESPALDO = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises';

export function urlImagen(ejercicio: Pick<Ejercicio, 'imagen_url'>): string | null {
  const ruta = ejercicio.imagen_url;
  if (!ruta) return null;
  if (/^https?:\/\//.test(ruta)) return ruta;
  return `${BASE || RESPALDO}/${ruta.replace(/^\//, '')}`;
}

/** Busqueda en YouTube para los ejercicios que no tienen imagen. */
export function urlYoutube(nombre: string): string {
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(
    `${nombre} técnica gimnasio`,
  )}`;
}
