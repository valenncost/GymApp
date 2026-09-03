#!/usr/bin/env node
// Genera supabase/migrations/0005_seed_ejercicios.sql a partir de
// Free Exercise DB (https://github.com/yuhonas/free-exercise-db).
//
//   node scripts/generar-seed-ejercicios.mjs
//
// Se queda con los ejercicios de gimnasio (maquina, polea, barra,
// mancuernas, barra Z) de categoria "strength" y traduce los nombres con
// el diccionario curado de scripts/traducciones-ejercicios.mjs.
// Si el dataset trae un nombre sin traducir, corta con error.
//
// Los uuid son deterministas (uuid v5 sobre el id de Free Exercise DB):
// re-generar el seed no cambia ningun id, asi que las series historicas
// nunca quedan huerfanas.

import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { NOMBRES, GRUPOS, EQUIPAMIENTO, DESCARTADOS } from './traducciones-ejercicios.mjs';

const FUENTE = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/dist/exercises.json';
const SALIDA = new URL('../supabase/migrations/0005_seed_ejercicios.sql', import.meta.url);
const NAMESPACE = 'gymapp.ejercicios.free-exercise-db';

function uuidv5(nombre) {
  const h = createHash('sha1').update(NAMESPACE).update(nombre).digest();
  h[6] = (h[6] & 0x0f) | 0x50; // version 5
  h[8] = (h[8] & 0x3f) | 0x80; // variante RFC 4122
  const hex = h.subarray(0, 16).toString('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

const q = (v) => (v === null || v === undefined ? 'null' : `'${String(v).replace(/'/g, "''")}'`);

const res = await fetch(FUENTE);
if (!res.ok) throw new Error(`no pude bajar el dataset: HTTP ${res.status}`);
const todos = await res.json();

const elegidos = todos
  .filter((e) => EQUIPAMIENTO[e.equipment] && e.category === 'strength')
  .filter((e) => !DESCARTADOS.has(e.name));

const sinTraducir = elegidos.filter((e) => !NOMBRES[e.name]).map((e) => e.name);
if (sinTraducir.length) {
  console.error('Faltan traducciones en scripts/traducciones-ejercicios.mjs:');
  for (const n of sinTraducir) console.error(`  '${n}': '',`);
  process.exit(1);
}

const filas = elegidos
  .map((e) => ({
    id: uuidv5(e.id),
    nombre: NOMBRES[e.name],
    grupo: GRUPOS[e.primaryMuscles[0]] ?? 'Otros',
    equipo: EQUIPAMIENTO[e.equipment],
    // Ruta relativa dentro del bucket `ejercicios`. La app la resuelve
    // contra VITE_IMAGENES_BASE (Supabase Storage) y si no, contra el
    // CDN de GitHub. Ver src/lib/imagenes.ts
    imagen: e.images?.[0] ?? null,
    original: e.name,
  }))
  .sort((a, b) => a.grupo.localeCompare(b.grupo, 'es') || a.nombre.localeCompare(b.nombre, 'es'));

const repetidos = filas
  .map((f) => f.nombre.toLowerCase())
  .filter((n, i, arr) => arr.indexOf(n) !== i);
if (repetidos.length) {
  console.error('Nombres traducidos repetidos (el catalogo tiene indice unico):');
  for (const n of new Set(repetidos)) console.error(`  ${n}`);
  process.exit(1);
}

const porGrupo = filas.reduce((acc, f) => ((acc[f.grupo] = (acc[f.grupo] ?? 0) + 1), acc), {});

let sql = `-- =====================================================================
-- GymApp · 0005 · Catalogo de ejercicios (user_id null = publico)
-- =====================================================================
-- ARCHIVO GENERADO. No editar a mano.
--   fuente: ${FUENTE}
--   licencia: Unlicense (dominio publico)
--   generar con: node scripts/generar-seed-ejercicios.mjs
--   nombres traducidos a mano en scripts/traducciones-ejercicios.mjs
--
-- ${filas.length} ejercicios de gimnasio (maquinas, poleas, barra, mancuernas).
-- imagen_url guarda la ruta relativa dentro del bucket \`ejercicios\`.
-- Los uuid son deterministas: re-sembrar no rompe el historial.
-- =====================================================================

insert into public.ejercicios (id, nombre, grupo_muscular, equipamiento, imagen_url, user_id) values
`;

sql += filas
  .map(
    (f) =>
      `  -- ${f.original}\n` +
      `  (${q(f.id)}, ${q(f.nombre)}, ${q(f.grupo)}, ${q(f.equipo)}, ${q(f.imagen)}, null)`,
  )
  .join(',\n');

sql += `\non conflict (id) do update set
  nombre         = excluded.nombre,
  grupo_muscular = excluded.grupo_muscular,
  equipamiento   = excluded.equipamiento,
  imagen_url     = excluded.imagen_url;
`;

writeFileSync(SALIDA, sql, 'utf8');
console.log(`0005_seed_ejercicios.sql · ${filas.length} ejercicios`);
console.log(
  Object.entries(porGrupo)
    .sort((a, b) => b[1] - a[1])
    .map(([g, n]) => `  ${g}: ${n}`)
    .join('\n'),
);
