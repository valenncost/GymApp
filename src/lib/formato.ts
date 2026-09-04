/** Formateo de numeros para la interfaz. Todo con coma decimal. */

export function num(n: number, decimales = 0): string {
  return n.toLocaleString('es-AR', {
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
  });
}

/** 3250 ml -> "3,25" (litros con dos decimales). */
export function litros(ml: number): string {
  return num(ml / 1000, 2);
}

/** Quita ceros al final: 62,50 -> "62,5"; 60,00 -> "60". */
export function kg(n: number): string {
  const r = Math.round(n * 100) / 100;
  const decimales = Number.isInteger(r) ? 0 : Number.isInteger(r * 10) ? 1 : 2;
  return num(r, decimales);
}

export function porcentaje(actual: number, meta: number): number {
  if (meta <= 0) return 0;
  return Math.min(1, Math.max(0, actual / meta));
}

/** uuid v4 generado en el cliente: permite escribir offline sin esperar id. */
export function uuid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  // Respaldo para webviews viejas.
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

/** Normaliza para buscar: sin acentos, en minusculas. */
export function normalizar(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}
