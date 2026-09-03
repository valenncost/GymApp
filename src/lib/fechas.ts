/**
 * Fechas siempre en hora local del telefono: el dia de entrenamiento es
 * el dia del usuario, no UTC. `hoy()` devuelve "YYYY-MM-DD".
 */

export function aISO(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${dd}`;
}

export function hoy(): string {
  return aISO(new Date());
}

export function haceDias(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return aISO(d);
}

/** Lunes de la semana en curso, en formato ISO. */
export function lunesDeEstaSemana(): string {
  const d = new Date();
  const diaSemana = (d.getDay() + 6) % 7; // 0 = lunes
  d.setDate(d.getDate() - diaSemana);
  return aISO(d);
}

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES = [
  'ene', 'feb', 'mar', 'abr', 'may', 'jun',
  'jul', 'ago', 'sep', 'oct', 'nov', 'dic',
];

/** Convierte "YYYY-MM-DD" a Date local (sin corrimiento por zona horaria). */
export function desdeISO(iso: string): Date {
  const [a, m, d] = iso.split('-').map(Number);
  return new Date(a ?? 1970, (m ?? 1) - 1, d ?? 1);
}

/** "mié 3 sep" */
export function fechaCorta(iso: string): string {
  const d = desdeISO(iso);
  return `${DIAS[d.getDay()]?.slice(0, 3)} ${d.getDate()} ${MESES[d.getMonth()]}`;
}

/** "hoy", "ayer" o la fecha corta. */
export function fechaRelativa(iso: string): string {
  if (iso === hoy()) return 'hoy';
  if (iso === haceDias(1)) return 'ayer';
  return fechaCorta(iso);
}

/** Segundos a "m:ss". */
export function mmss(segundos: number): string {
  const s = Math.max(0, Math.round(segundos));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Milisegundos a "1h 12m" o "45m". */
export function duracion(ms: number): string {
  const min = Math.max(0, Math.round(ms / 60000));
  if (min < 60) return `${min}m`;
  return `${Math.floor(min / 60)}h ${String(min % 60).padStart(2, '0')}m`;
}

/** Hora local "HH:MM" para guardar en columnas `time`. */
export function horaAhora(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
