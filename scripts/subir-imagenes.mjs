#!/usr/bin/env node
/**
 * Baja las imagenes de Free Exercise DB y las sube al bucket
 * `gymapp-ejercicios` de Supabase Storage, respetando la misma ruta
 * relativa que quedo guardada en `gymapp.ejercicios.imagen_url`.
 *
 *   SUPABASE_URL=https://xxxx.supabase.co \
 *   SUPABASE_SERVICE_ROLE_KEY=eyJ... \
 *   node scripts/subir-imagenes.mjs
 *
 * La service role key se usa solo acá, desde tu maquina. Nunca va al
 * navegador. Se puede cortar y volver a correr: saltea lo ya subido.
 */

import { bajarCatalogo, seleccionar, FUENTE_IMAGENES } from './seleccion.mjs';

const URL_BASE = process.env.SUPABASE_URL?.replace(/\/$/, '');
const CLAVE = process.env.SUPABASE_SERVICE_ROLE_KEY;
const BUCKET = process.env.SUPABASE_BUCKET ?? 'gymapp-ejercicios';
const PISAR = process.env.PISAR === '1';

if (!URL_BASE || !CLAVE) {
  console.error('Faltan SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY.');
  process.exit(1);
}

const cabeceras = { apikey: CLAVE, Authorization: `Bearer ${CLAVE}` };

async function yaEsta(ruta) {
  if (PISAR) return false;
  const res = await fetch(`${URL_BASE}/storage/v1/object/info/public/${BUCKET}/${ruta}`);
  return res.ok;
}

async function subir(ruta) {
  const origen = await fetch(`${FUENTE_IMAGENES}/${ruta}`);
  if (!origen.ok) return { estado: 'sin-origen', ruta };

  const cuerpo = Buffer.from(await origen.arrayBuffer());
  const res = await fetch(`${URL_BASE}/storage/v1/object/${BUCKET}/${ruta}`, {
    method: 'POST',
    headers: {
      ...cabeceras,
      'Content-Type': origen.headers.get('content-type') ?? 'image/jpeg',
      'Cache-Control': 'public, max-age=31536000, immutable',
      'x-upsert': 'true',
    },
    body: cuerpo,
  });
  if (!res.ok) return { estado: 'error', ruta, detalle: `HTTP ${res.status} ${await res.text()}` };
  return { estado: 'subida', ruta };
}

const elegidos = seleccionar(await bajarCatalogo());
const rutas = [...new Set(elegidos.flatMap((e) => e.images ?? []))];
console.log(`${rutas.length} imágenes de ${elegidos.length} ejercicios`);

const cuenta = { subida: 0, salteada: 0, error: 0, 'sin-origen': 0 };
const TANDA = 8; // de a poco, para no volar el rate limit

for (let i = 0; i < rutas.length; i += TANDA) {
  const tanda = rutas.slice(i, i + TANDA);
  const resultados = await Promise.all(
    tanda.map(async (ruta) => ((await yaEsta(ruta)) ? { estado: 'salteada', ruta } : subir(ruta))),
  );
  for (const r of resultados) {
    cuenta[r.estado] = (cuenta[r.estado] ?? 0) + 1;
    if (r.estado === 'error') console.error(`  ✗ ${r.ruta}: ${r.detalle}`);
  }
  process.stdout.write(`\r  ${Math.min(i + TANDA, rutas.length)}/${rutas.length}`);
}

console.log(
  `\nsubidas: ${cuenta.subida} · ya estaban: ${cuenta.salteada} · ` +
    `sin origen: ${cuenta['sin-origen']} · errores: ${cuenta.error}`,
);
console.log(
  `\nPoné esto en tu .env:\n` +
    `VITE_IMAGENES_BASE=${URL_BASE}/storage/v1/object/public/${BUCKET}`,
);
if (cuenta.error > 0) process.exit(1);
